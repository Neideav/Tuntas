<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Project;
use App\Models\ProjectInvitation;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InvitationService
{
    public function __construct(
        protected NotificationService $notificationService
    ) {}

    /**
     * Resolve a valid project role strictly scoped to the given project.
     * Prevents privilege escalation (only project owner may assign owner role).
     */
    public function resolveRole(Project $project, User $actor, ?int $roleId = null, ?string $roleSlug = 'member'): ProjectRole
    {
        $slug = trim((string) ($roleSlug ?: 'member'));
        $roleObj = null;

        if ($roleId) {
            $roleObj = ProjectRole::where('id', $roleId)
                ->where('project_id', $project->id)
                ->first();
        }

        if (!$roleObj) {
            $roleObj = ProjectRole::where('project_id', $project->id)
                ->where('slug', $slug)
                ->first();
        }

        if (!$roleObj) {
            ProjectRole::ensureBuiltinRolesForProject($project);
            $roleObj = ProjectRole::where('project_id', $project->id)
                ->where('slug', $slug)
                ->first();
        }

        if (!$roleObj) {
            $roleObj = ProjectRole::where('project_id', $project->id)
                ->where('slug', ProjectRole::ROLE_MEMBER)
                ->first();
        }

        if (!$roleObj) {
            throw ValidationException::withMessages([
                'role' => ['Peran proyek yang dipilih tidak valid.'],
            ]);
        }

        if ($roleObj->slug === ProjectRole::ROLE_OWNER && $project->user_id !== $actor->id) {
            abort(403, 'Hanya pemilik proyek yang dapat menugaskan peran Pemilik.');
        }

        return $roleObj;
    }

    /**
     * Invite one or multiple recipients via email.
     */
    public function inviteByEmail(
        Project $project,
        User $inviter,
        array $emails,
        ProjectRole $role,
        ?string $customMessage = null
    ): array {
        $createdInvitations = [];
        $skippedEmails = [];
        $message = $customMessage ? trim($customMessage) : null;

        DB::transaction(function () use ($project, $inviter, $emails, $role, $message, &$createdInvitations, &$skippedEmails) {
            foreach ($emails as $rawEmail) {
                $email = User::normalizeEmail($rawEmail);
                $existingUser = User::where('email', $email)->first();

                if ($existingUser) {
                    $isAlreadyMember = ProjectMember::where('project_id', $project->id)
                        ->where('user_id', $existingUser->id)
                        ->exists();

                    if ($isAlreadyMember || $project->user_id === $existingUser->id) {
                        $skippedEmails[] = $email;
                        continue;
                    }
                }

                $invitation = ProjectInvitation::where('project_id', $project->id)
                    ->where('email', $email)
                    ->where('status', 'pending')
                    ->where(function ($q) {
                        $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                    })
                    ->lockForUpdate()
                    ->first();

                if ($invitation) {
                    $invitation->role_id = $role->id;
                    $invitation->role = $role->slug;
                    $invitation->message = $message;
                    $invitation->expires_at = now()->addDays(7);
                    $invitation->save();
                } else {
                    $invitation = ProjectInvitation::create([
                        'project_id' => $project->id,
                        'inviter_id' => $inviter->id,
                        'invitation_method' => 'email',
                        'email' => $email,
                        'role_id' => $role->id,
                        'role' => $role->slug,
                        'token' => Str::random(64),
                        'message' => $message,
                        'status' => 'pending',
                        'max_uses' => 1,
                        'current_uses' => 0,
                        'expires_at' => now()->addDays(7),
                    ]);
                }

                if ($existingUser) {
                    $this->notificationService->notifyProjectInvitation($existingUser, $inviter, $project, $invitation->token);
                }

                AuditLog::create([
                    'user_id' => $inviter->id,
                    'project_id' => $project->id,
                    'action' => 'members.invited_email',
                    'auditable_type' => ProjectInvitation::class,
                    'auditable_id' => (string) $invitation->id,
                    'payload' => [
                        'email' => $email,
                        'role' => $role->slug,
                    ],
                    'created_at' => now(),
                ]);

                $createdInvitations[] = $invitation->load(['projectRole', 'inviter:id,name,email']);
            }
        });

        return [
            'invitations' => $createdInvitations,
            'skipped_emails' => $skippedEmails,
        ];
    }

    /**
     * Generate a shareable invitation link.
     */
    public function createLinkInvitation(
        Project $project,
        User $inviter,
        ProjectRole $role,
        int $expiresInDays = 7,
        int $maxUses = 10
    ): array {
        $expiresAt = $expiresInDays > 0 ? now()->addDays($expiresInDays) : null;
        $token = Str::random(64);

        $invitation = ProjectInvitation::create([
            'project_id' => $project->id,
            'inviter_id' => $inviter->id,
            'invitation_method' => 'link',
            'email' => null,
            'role_id' => $role->id,
            'role' => $role->slug,
            'token' => $token,
            'status' => 'pending',
            'max_uses' => $maxUses,
            'current_uses' => 0,
            'expires_at' => $expiresAt,
        ]);

        AuditLog::create([
            'user_id' => $inviter->id,
            'project_id' => $project->id,
            'action' => 'members.created_link',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => [
                'role' => $role->slug,
                'max_uses' => $maxUses,
                'expires_at' => $expiresAt ? $expiresAt->toIso8601String() : null,
            ],
            'created_at' => now(),
        ]);

        return [
            'id' => $invitation->id,
            'invitation' => $invitation->load(['projectRole', 'inviter:id,name,email']),
            'token' => $token,
            'invite_url' => $this->buildInviteUrl($token),
        ];
    }

    /**
     * Generate a joinable invitation code.
     */
    public function createCodeInvitation(
        Project $project,
        User $inviter,
        ProjectRole $role,
        int $expiresInDays = 7,
        int $maxUses = 10
    ): array {
        $expiresAt = $expiresInDays > 0 ? now()->addDays($expiresInDays) : null;
        $code = ProjectInvitation::generateUniqueCode();
        $token = Str::random(64);

        $invitation = ProjectInvitation::create([
            'project_id' => $project->id,
            'inviter_id' => $inviter->id,
            'invitation_method' => 'code',
            'email' => null,
            'code' => $code,
            'token' => $token,
            'role_id' => $role->id,
            'role' => $role->slug,
            'status' => 'pending',
            'max_uses' => $maxUses,
            'current_uses' => 0,
            'expires_at' => $expiresAt,
        ]);

        AuditLog::create([
            'user_id' => $inviter->id,
            'project_id' => $project->id,
            'action' => 'members.created_code',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => [
                'code' => $code,
                'role' => $role->slug,
                'max_uses' => $maxUses,
                'expires_at' => $expiresAt ? $expiresAt->toIso8601String() : null,
            ],
            'created_at' => now(),
        ]);

        return [
            'id' => $invitation->id,
            'invitation' => $invitation->load(['projectRole', 'inviter:id,name,email']),
            'code' => $code,
        ];
    }

    /**
     * Evaluate unified validity status and human-readable reason for any invitation.
     */
    public function evaluateStatus(ProjectInvitation $invitation): array
    {
        if ($invitation->isRevoked()) {
            return [
                'status' => 'revoked',
                'can_join' => false,
                'is_valid' => false,
                'error_reason' => 'Undangan ini telah dicabut atau dinonaktifkan.',
            ];
        }

        if ($invitation->status === 'accepted') {
            return [
                'status' => 'accepted',
                'can_join' => false,
                'is_valid' => false,
                'error_reason' => 'Undangan ini sudah pernah diterima.',
            ];
        }

        if ($invitation->isExpired()) {
            return [
                'status' => 'expired',
                'can_join' => false,
                'is_valid' => false,
                'error_reason' => 'Masa berlaku undangan ini telah kedaluwarsa.',
            ];
        }

        if ($invitation->isExhausted()) {
            return [
                'status' => 'exhausted',
                'can_join' => false,
                'is_valid' => false,
                'error_reason' => 'Batas maksimal penggunaan undangan ini telah tercapai.',
            ];
        }

        if (!$invitation->project) {
            return [
                'status' => 'invalid',
                'can_join' => false,
                'is_valid' => false,
                'error_reason' => 'Proyek tujuan undangan sudah tidak tersedia.',
            ];
        }

        return [
            'status' => 'valid',
            'can_join' => true,
            'is_valid' => true,
            'error_reason' => null,
        ];
    }

    /**
     * Preview an invitation safely using its link/email token.
     */
    public function previewByToken(string $token): array
    {
        $cleanToken = trim($token);
        if ($cleanToken === '') {
            return [
                'success' => false,
                'status_code' => 404,
                'message' => 'Token undangan tidak valid atau tidak ditemukan.',
            ];
        }

        $invitation = ProjectInvitation::with([
            'project:id,title,description',
            'inviter:id,name,avatar',
            'projectRole:id,project_id,name,slug',
        ])->where('token', $cleanToken)->first();

        if (!$invitation) {
            return [
                'success' => false,
                'status_code' => 404,
                'message' => 'Token undangan tidak valid atau tidak ditemukan.',
            ];
        }

        return [
            'success' => true,
            'status_code' => 200,
            'data' => $this->formatPreviewPayload($invitation, 'token'),
        ];
    }

    /**
     * Validate an invitation code safely before joining.
     */
    public function validateByCode(string $rawCode): array
    {
        $code = strtoupper(trim($rawCode));
        if ($code === '') {
            return [
                'success' => false,
                'status_code' => 422,
                'message' => 'Kode undangan wajib diisi.',
            ];
        }

        $invitation = ProjectInvitation::with([
            'project:id,title,description',
            'inviter:id,name,avatar',
            'projectRole:id,project_id,name,slug',
        ])->where('code', $code)->first();

        if (!$invitation) {
            return [
                'success' => false,
                'status_code' => 404,
                'message' => 'Kode undangan tidak valid atau tidak ditemukan.',
            ];
        }

        return [
            'success' => true,
            'status_code' => 200,
            'data' => $this->formatPreviewPayload($invitation, 'code'),
        ];
    }

    /**
     * Accept an invitation via token (Email or Link).
     */
    public function acceptByToken(User $user, string $token): array
    {
        $cleanToken = trim($token);

        return DB::transaction(function () use ($user, $cleanToken) {
            $invitation = ProjectInvitation::where('token', $cleanToken)
                ->lockForUpdate()
                ->first();

            return $this->acceptLockedInvitation($user, $invitation, 'token');
        });
    }

    /**
     * Join a workspace/project via Invitation Code.
     */
    public function acceptByCode(User $user, string $rawCode): array
    {
        $code = strtoupper(trim($rawCode));

        return DB::transaction(function () use ($user, $code) {
            $invitation = ProjectInvitation::where('code', $code)
                ->lockForUpdate()
                ->first();

            return $this->acceptLockedInvitation($user, $invitation, 'code');
        });
    }

    /**
     * Revoke an invitation and record audit trail.
     */
    public function revokeInvitation(Project $project, User $actor, ProjectInvitation $invitation): void
    {
        $invitation->status = 'revoked';
        $invitation->revoked_at = now();
        $invitation->save();

        AuditLog::create([
            'user_id' => $actor->id,
            'project_id' => $project->id,
            'action' => 'members.invitation_revoked',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => [
                'method' => $invitation->invitation_method,
                'email' => $invitation->email,
                'code' => $invitation->code,
            ],
            'created_at' => now(),
        ]);
    }

    /**
     * Regenerate token (and code for code invitations), resetting uses and TTL.
     */
    public function regenerateInvitation(Project $project, User $actor, ProjectInvitation $invitation): ProjectInvitation
    {
        if ($invitation->invitation_method === 'code') {
            $invitation->code = ProjectInvitation::generateUniqueCode();
        }
        $invitation->token = Str::random(64);
        $invitation->status = 'pending';
        $invitation->current_uses = 0;
        $invitation->revoked_at = null;
        $invitation->accepted_at = null;
        $invitation->expires_at = now()->addDays(7);
        $invitation->save();

        AuditLog::create([
            'user_id' => $actor->id,
            'project_id' => $project->id,
            'action' => 'members.invitation_regenerated',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => [
                'method' => $invitation->invitation_method,
                'code' => $invitation->code,
            ],
            'created_at' => now(),
        ]);

        return $invitation->load(['projectRole', 'inviter:id,name,email']);
    }

    /**
     * Resend a pending/expired email invitation.
     */
    public function resendEmailInvitation(Project $project, User $actor, ProjectInvitation $invitation): array
    {
        if ($invitation->invitation_method !== 'email' || empty($invitation->email)) {
            return [
                'success' => false,
                'status_code' => 422,
                'message' => 'Hanya undangan email yang dapat dikirim ulang.',
            ];
        }

        if ($invitation->status === 'accepted') {
            return [
                'success' => false,
                'status_code' => 422,
                'message' => 'Undangan email ini sudah diterima oleh penerima.',
            ];
        }

        $invitation->expires_at = now()->addDays(7);
        $invitation->status = 'pending';
        $invitation->revoked_at = null;
        $invitation->save();

        $existingUser = User::where('email', User::normalizeEmail($invitation->email))->first();
        if ($existingUser) {
            $this->notificationService->notifyProjectInvitation($existingUser, $actor, $project, $invitation->token);
        }

        AuditLog::create([
            'user_id' => $actor->id,
            'project_id' => $project->id,
            'action' => 'members.invitation_resent',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => ['email' => $invitation->email],
            'created_at' => now(),
        ]);

        return [
            'success' => true,
            'status_code' => 200,
            'message' => "Undangan berhasil dikirim ulang ke {$invitation->email}.",
        ];
    }

    /**
     * Build public preview response shared by both link and code endpoints.
     */
    private function formatPreviewPayload(ProjectInvitation $invitation, string $mode): array
    {
        $eval = $this->evaluateStatus($invitation);

        $roleSlug = $invitation->role ?? 'member';
        $roleName = ($invitation->projectRole && $invitation->projectRole->project_id === $invitation->project_id)
            ? $invitation->projectRole->name
            : ucfirst($roleSlug);

        $payload = [
            'id' => $invitation->id,
            'method' => $invitation->invitation_method,
            'invitation_method' => $invitation->invitation_method,
            'recipient_email' => $this->maskEmail($invitation->email),
            'project_id' => $invitation->project_id,
            'project_title' => $invitation->project->title ?? 'Workspace',
            'project_description' => $invitation->project->description ?? '',
            'project_color' => $invitation->project?->getAttribute('color') ?? '#2563EB',
            'inviter_name' => $invitation->inviter->name ?? 'Kolaborator',
            'role_id' => $invitation->role_id,
            'role' => $roleSlug,
            'role_name' => $roleName,
            'expires_at' => $invitation->expires_at ? $invitation->expires_at->toIso8601String() : null,
            'max_uses' => $invitation->max_uses,
            'current_uses' => $invitation->current_uses,
            'status' => $eval['status'],
            'can_join' => $eval['can_join'],
            'is_valid' => $eval['is_valid'],
            'error_reason' => $eval['error_reason'],
        ];

        if ($mode === 'code') {
            $payload['code'] = $invitation->code;
        } else {
            $payload['token'] = $invitation->token;
        }

        return $payload;
    }

    /**
     * Core atomic invitation acceptance logic (single source of truth for token & code).
     */
    private function acceptLockedInvitation(User $user, ?ProjectInvitation $invitation, string $mode): array
    {
        $notFoundMsg = $mode === 'code'
            ? 'Kode undangan tidak valid atau tidak ditemukan.'
            : 'Token undangan tidak valid atau tidak ditemukan.';

        if (!$invitation) {
            return [
                'success' => false,
                'status_code' => 404,
                'message' => $notFoundMsg,
            ];
        }

        $eval = $this->evaluateStatus($invitation);

        if (!$eval['can_join']) {
            if ($eval['status'] === 'expired' && $invitation->status !== 'expired') {
                $invitation->update(['status' => 'expired']);
            } elseif ($eval['status'] === 'exhausted' && $invitation->status !== 'exhausted') {
                $invitation->update(['status' => 'exhausted']);
            }

            $statusCode = $eval['status'] === 'invalid' ? 404 : 422;

            return [
                'success' => false,
                'status_code' => $statusCode,
                'message' => $eval['error_reason'],
            ];
        }

        // Strict email verification when invitation targets a specific email
        if ($invitation->invitation_method === 'email' && !empty($invitation->email)) {
            if (User::normalizeEmail($user->email) !== User::normalizeEmail($invitation->email)) {
                return [
                    'success' => false,
                    'status_code' => 403,
                    'message' => 'Undangan email ini ditujukan untuk akun email lain. Silakan masuk dengan alamat email yang diundang.',
                ];
            }
        }

        $project = Project::find($invitation->project_id);
        if (!$project) {
            return [
                'success' => false,
                'status_code' => 404,
                'message' => 'Proyek tujuan undangan sudah tidak ada.',
            ];
        }

        // Check existing membership or project ownership
        $existingMember = ProjectMember::where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->lockForUpdate()
            ->first();

        if ($existingMember || $project->user_id === $user->id) {
            $currentRole = $existingMember?->role ?? ProjectRole::ROLE_OWNER;
            return [
                'success' => true,
                'status_code' => 200,
                'message' => "Anda sudah menjadi anggota proyek '{$project->title}'.",
                'data' => [
                    'project_id' => $project->id,
                    'project_title' => $project->title,
                    'role' => $currentRole,
                    'is_already_member' => true,
                ],
            ];
        }

        // Strictly derive role from stored invitation & verify role belongs to this project
        $assignedRole = null;
        if ($invitation->role_id) {
            $assignedRole = ProjectRole::where('id', $invitation->role_id)
                ->where('project_id', $project->id)
                ->first();
        }
        if (!$assignedRole && $invitation->role) {
            $assignedRole = ProjectRole::where('project_id', $project->id)
                ->where('slug', $invitation->role)
                ->first();
        }
        if (!$assignedRole) {
            ProjectRole::ensureBuiltinRolesForProject($project);
            $assignedRole = ProjectRole::where('project_id', $project->id)
                ->where('slug', ProjectRole::ROLE_MEMBER)
                ->first();
        }

        $memberRoleSlug = $assignedRole?->slug ?? ($invitation->role ?: ProjectRole::ROLE_MEMBER);
        $memberRoleId = $assignedRole?->id;

        $member = ProjectMember::create([
            'project_id' => $project->id,
            'user_id' => $user->id,
            'role_id' => $memberRoleId,
            'role' => $memberRoleSlug,
            'joined_at' => now(),
        ]);

        $invitation->increment('current_uses');
        $newUses = $invitation->current_uses;

        if ($invitation->invitation_method === 'email') {
            $invitation->update([
                'status' => 'accepted',
                'accepted_at' => now(),
            ]);
        } elseif ($invitation->max_uses > 0 && $newUses >= $invitation->max_uses) {
            $invitation->update([
                'status' => 'exhausted',
                'accepted_at' => now(),
            ]);
        } else {
            $invitation->update(['accepted_at' => now()]);
        }

        AuditLog::create([
            'user_id' => $user->id,
            'project_id' => $project->id,
            'action' => $mode === 'code' ? 'members.joined_by_code' : 'members.joined',
            'auditable_type' => ProjectMember::class,
            'auditable_id' => (string) $member->id,
            'payload' => [
                'method' => $invitation->invitation_method,
                'code' => $mode === 'code' ? $invitation->code : null,
                'email' => $user->email,
                'role' => $member->role,
            ],
            'created_at' => now(),
        ]);

        $this->notificationService->notifyMemberJoined($user, $project);

        return [
            'success' => true,
            'status_code' => 200,
            'message' => "Anda telah berhasil bergabung dengan proyek '{$project->title}'.",
            'data' => [
                'project_id' => $project->id,
                'project_title' => $project->title,
                'role' => $member->role,
                'is_already_member' => false,
            ],
        ];
    }

    private function buildInviteUrl(string $token): string
    {
        $baseUrl = config('app.frontend_url', url('/'));
        return rtrim((string) $baseUrl, '/') . "/invite/{$token}";
    }

    private function maskEmail(?string $email): ?string
    {
        if (!$email || !str_contains($email, '@')) {
            return null;
        }

        [$local, $domain] = explode('@', $email, 2);
        $len = strlen($local);
        if ($len <= 2) {
            return substr($local, 0, 1) . '***@' . $domain;
        }

        return substr($local, 0, 2) . str_repeat('*', min(5, max(2, $len - 2))) . '@' . $domain;
    }
}
