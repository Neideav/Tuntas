<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Project;
use App\Models\ProjectInvitation;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\User;
use App\Services\NotificationService;
use App\Services\PermissionService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProjectMemberController extends Controller
{
    public function __construct(
        protected PermissionService $permissionService,
        protected NotificationService $notificationService
    ) {}

    /**
     * List members and current user's effective permissions for the project.
     */
    public function index(Request $request, Project $project)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasProjectPermission($user, $project, 'members.view') &&
            !$this->permissionService->userHasProjectPermission($user, $project, 'project.view')) {
            abort(403, 'Unauthorized to view project members.');
        }

        // Ensure project owner is in project_members
        $this->ensureOwnerMember($project);

        $members = ProjectMember::with(['user:id,name,email', 'projectRole'])
            ->where('project_id', $project->id)
            ->get()
            ->map(function ($member) use ($project) {
                $isOwner = $member->user_id === $project->user_id;
                $roleName = $member->projectRole?->name ?? ucfirst($member->role);
                $roleColor = $member->projectRole?->color ?? '#6366F1';
                $roleSlug = $member->projectRole?->slug ?? $member->role;

                return [
                    'id' => $member->id,
                    'user_id' => $member->user_id,
                    'name' => $member->user->name ?? 'Unknown User',
                    'email' => $member->user->email ?? '',
                    'role_id' => $member->role_id,
                    'role' => $roleSlug,
                    'role_name' => $roleName,
                    'role_color' => $roleColor,
                    'is_owner' => $isOwner,
                    'is_builtin' => $member->projectRole?->is_builtin ?? true,
                    'joined_at' => $member->joined_at ? $member->joined_at->toIso8601String() : $member->created_at->toIso8601String(),
                ];
            });

        $effectivePermissions = $this->permissionService->getUserEffectivePermissions($user, $project);
        $userRole = $this->permissionService->getUserProjectRole($user, $project);

        return response()->json([
            'success' => true,
            'data' => [
                'members' => $members,
                'current_user' => [
                    'is_owner' => $project->user_id === $user->id,
                    'role' => $userRole?->slug ?? ($project->user_id === $user->id ? 'owner' : 'viewer'),
                    'permissions' => $effectivePermissions,
                ],
            ],
        ]);
    }

    /**
     * Invite members by Email (Method 1). Supports single or bulk recipients.
     */
    public function invite(Request $request, Project $project)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, 'Unauthorized to invite project members.');
        }

        $validated = $request->validate([
            'email' => 'nullable|string|max:255',
            'emails' => 'nullable',
            'role_id' => [
                'nullable',
                Rule::exists('project_roles', 'id')->where('project_id', $project->id),
            ],
            'role' => 'nullable|string',
            'message' => 'nullable|string|max:1000',
        ]);

        // Parse list of emails (supports single string, array, or comma/newline delimited)
        $rawEmails = [];
        if (!empty($validated['emails'])) {
            if (is_array($validated['emails'])) {
                $rawEmails = $validated['emails'];
            } elseif (is_string($validated['emails'])) {
                $rawEmails = preg_split('/[\r\n,]+/', $validated['emails'], -1, PREG_SPLIT_NO_EMPTY);
            }
        } elseif (!empty($validated['email'])) {
            $rawEmails = preg_split('/[\r\n,]+/', $validated['email'], -1, PREG_SPLIT_NO_EMPTY);
        }

        $cleanedEmails = array_values(array_unique(array_filter(array_map(function ($em) {
            return strtolower(trim($em));
        }, $rawEmails), function ($em) {
            return filter_var($em, FILTER_VALIDATE_EMAIL);
        })));

        if (empty($cleanedEmails)) {
            return response()->json([
                'success' => false,
                'message' => 'Mohon masukkan minimal satu alamat email yang valid.',
            ], 422);
        }

        if (count($cleanedEmails) > 20) {
            return response()->json([
                'success' => false,
                'message' => 'Maksimal 20 email dapat diundang dalam satu permintaan.',
            ], 422);
        }

        // Resolve role strictly within this project
        $roleId = $validated['role_id'] ?? null;
        $roleSlug = $validated['role'] ?? 'member';

        $roleObj = null;
        if ($roleId) {
            $roleObj = ProjectRole::where('id', $roleId)->where('project_id', $project->id)->first();
        } else {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
            if (!$roleObj) {
                ProjectRole::ensureBuiltinRolesForProject($project);
                $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
            }
        }

        if (!$roleObj) {
            ProjectRole::ensureBuiltinRolesForProject($project);
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
        }

        if (!$roleObj) {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', 'member')->first();
        }

        $roleId = $roleObj->id;
        $roleSlug = $roleObj->slug;

        // Privilege escalation check: Non-owners cannot invite someone as Owner
        if ($roleSlug === ProjectRole::ROLE_OWNER && $project->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya pemilik proyek yang dapat menugaskan peran Pemilik.',
            ], 403);
        }

        $customMessage = !empty($validated['message']) ? trim($validated['message']) : null;
        $createdInvitations = [];
        $skippedEmails = [];

        foreach ($cleanedEmails as $email) {
            // Check if user is already an active member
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

            // Check for existing pending invitation for same email
            $invitation = ProjectInvitation::where('project_id', $project->id)
                ->where('email', $email)
                ->where('status', 'pending')
                ->where(function ($q) {
                    $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->first();

            if ($invitation) {
                $invitation->role_id = $roleId;
                $invitation->role = $roleSlug;
                $invitation->message = $customMessage;
                $invitation->expires_at = now()->addDays(7);
                $invitation->save();
            } else {
                $invitation = ProjectInvitation::create([
                    'project_id' => $project->id,
                    'inviter_id' => $user->id,
                    'invitation_method' => 'email',
                    'email' => $email,
                    'role_id' => $roleId,
                    'role' => $roleSlug,
                    'token' => Str::random(64),
                    'message' => $customMessage,
                    'status' => 'pending',
                    'max_uses' => 1,
                    'current_uses' => 0,
                    'expires_at' => now()->addDays(7),
                ]);
            }

            // Notify invited user if an account exists with this email
            if ($existingUser) {
                $this->notificationService->notifyProjectInvitation($existingUser, $user, $project, $invitation->token);
            }

            AuditLog::create([
                'user_id' => $user->id,
                'project_id' => $project->id,
                'action' => 'members.invited_email',
                'auditable_type' => ProjectInvitation::class,
                'auditable_id' => (string) $invitation->id,
                'payload' => [
                    'email' => $email,
                    'role' => $roleSlug,
                ],
                'created_at' => now(),
            ]);

            $createdInvitations[] = $invitation->load(['projectRole', 'inviter:id,name,email']);
        }

        $sentCount = count($createdInvitations);
        $skippedCount = count($skippedEmails);

        if ($sentCount === 0 && $skippedCount > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Semua email yang dimasukkan sudah menjadi anggota proyek.',
                'skipped_emails' => $skippedEmails,
            ], 422);
        }

        $msg = "{$sentCount} undangan berhasil dikirim via email.";
        if ($skippedCount > 0) {
            $msg .= " ({$skippedCount} email dilewati karena sudah bergabung).";
        }

        $firstInvitation = $createdInvitations[0] ?? null;

        return response()->json([
            'success' => true,
            'message' => $msg,
            'data' => [
                'invite_token' => $firstInvitation ? $firstInvitation->token : null,
                'invitation' => $firstInvitation,
                'invitations' => $createdInvitations,
                'skipped_emails' => $skippedEmails,
            ],
        ], 201);
    }

    /**
     * Generate / configure Invitation Link (Method 2).
     */
    public function createLinkInvitation(Request $request, Project $project)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, 'Unauthorized to create invitation links.');
        }

        $validated = $request->validate([
            'role_id' => [
                'nullable',
                Rule::exists('project_roles', 'id')->where('project_id', $project->id),
            ],
            'role' => 'nullable|string',
            'expires_in_days' => 'nullable|integer|min:0|max:365', // 0 = no expiration
            'max_uses' => 'nullable|integer|min:0|max:1000', // 0 = unlimited
        ]);

        $roleId = $validated['role_id'] ?? null;
        $roleSlug = $validated['role'] ?? 'member';

        $roleObj = null;
        if ($roleId) {
            $roleObj = ProjectRole::where('id', $roleId)->where('project_id', $project->id)->first();
        } else {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
        }

        if (!$roleObj) {
            ProjectRole::ensureBuiltinRolesForProject($project);
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
        }

        if (!$roleObj) {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', 'member')->first();
        }

        $roleSlug = $roleObj ? $roleObj->slug : 'member';
        $roleId = $roleObj ? $roleObj->id : null;

        // Privilege escalation check
        if ($roleSlug === ProjectRole::ROLE_OWNER && $project->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya pemilik proyek yang dapat menugaskan peran Pemilik.',
            ], 403);
        }

        $days = isset($validated['expires_in_days']) ? (int) $validated['expires_in_days'] : 7;
        $expiresAt = $days > 0 ? now()->addDays($days) : null;
        $maxUses = isset($validated['max_uses']) ? (int) $validated['max_uses'] : 10;

        $token = Str::random(64);

        $invitation = ProjectInvitation::create([
            'project_id' => $project->id,
            'inviter_id' => $user->id,
            'invitation_method' => 'link',
            'email' => null,
            'role_id' => $roleId,
            'role' => $roleSlug,
            'token' => $token,
            'status' => 'pending',
            'max_uses' => $maxUses,
            'current_uses' => 0,
            'expires_at' => $expiresAt,
        ]);

        AuditLog::create([
            'user_id' => $user->id,
            'project_id' => $project->id,
            'action' => 'members.created_link',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => [
                'role' => $roleSlug,
                'max_uses' => $maxUses,
                'expires_at' => $expiresAt ? $expiresAt->toIso8601String() : null,
            ],
            'created_at' => now(),
        ]);

        $baseUrl = config('app.frontend_url', url('/'));
        $inviteUrl = rtrim($baseUrl, '/') . "/invite/{$token}";

        return response()->json([
            'success' => true,
            'message' => 'Tautan undangan berhasil dibuat.',
            'data' => [
                'id' => $invitation->id,
                'invitation' => $invitation->load(['projectRole', 'inviter:id,name,email']),
                'token' => $token,
                'invite_url' => $inviteUrl,
            ],
        ], 201);
    }

    /**
     * Generate / configure Invitation Code (Method 3).
     */
    public function createCodeInvitation(Request $request, Project $project)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, 'Unauthorized to create invitation codes.');
        }

        $validated = $request->validate([
            'role_id' => [
                'nullable',
                Rule::exists('project_roles', 'id')->where('project_id', $project->id),
            ],
            'role' => 'nullable|string',
            'expires_in_days' => 'nullable|integer|min:0|max:365',
            'max_uses' => 'nullable|integer|min:0|max:1000',
        ]);

        $roleId = $validated['role_id'] ?? null;
        $roleSlug = $validated['role'] ?? 'member';

        $roleObj = null;
        if ($roleId) {
            $roleObj = ProjectRole::where('id', $roleId)->where('project_id', $project->id)->first();
        } else {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
        }

        if (!$roleObj) {
            ProjectRole::ensureBuiltinRolesForProject($project);
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
        }

        if (!$roleObj) {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', 'member')->first();
        }

        $roleSlug = $roleObj ? $roleObj->slug : 'member';
        $roleId = $roleObj ? $roleObj->id : null;

        // Privilege escalation check
        if ($roleSlug === ProjectRole::ROLE_OWNER && $project->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya pemilik proyek yang dapat menugaskan peran Pemilik.',
            ], 403);
        }

        $days = isset($validated['expires_in_days']) ? (int) $validated['expires_in_days'] : 7;
        $expiresAt = $days > 0 ? now()->addDays($days) : null;
        $maxUses = isset($validated['max_uses']) ? (int) $validated['max_uses'] : 10;

        $code = ProjectInvitation::generateUniqueCode();
        $token = Str::random(64);

        $invitation = ProjectInvitation::create([
            'project_id' => $project->id,
            'inviter_id' => $user->id,
            'invitation_method' => 'code',
            'email' => null,
            'code' => $code,
            'token' => $token,
            'role_id' => $roleId,
            'role' => $roleSlug,
            'status' => 'pending',
            'max_uses' => $maxUses,
            'current_uses' => 0,
            'expires_at' => $expiresAt,
        ]);

        AuditLog::create([
            'user_id' => $user->id,
            'project_id' => $project->id,
            'action' => 'members.created_code',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => [
                'code' => $code,
                'role' => $roleSlug,
                'max_uses' => $maxUses,
                'expires_at' => $expiresAt ? $expiresAt->toIso8601String() : null,
            ],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Kode undangan berhasil dibuat.',
            'data' => [
                'id' => $invitation->id,
                'invitation' => $invitation->load(['projectRole', 'inviter:id,name,email']),
                'code' => $code,
            ],
        ], 201);
    }

    /**
     * List all invitations for the project with filter and search options.
     */
    public function invitations(Request $request, Project $project)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasProjectPermission($user, $project, 'members.view') &&
            !$this->permissionService->userHasProjectPermission($user, $project, 'members.invite')) {
            abort(403, 'Unauthorized.');
        }

        // Auto-update expired invitations
        ProjectInvitation::where('project_id', $project->id)
            ->where('status', 'pending')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->update(['status' => 'expired']);

        $query = ProjectInvitation::with(['projectRole', 'inviter:id,name,email'])
            ->where('project_id', $project->id);

        // Filter by method: email, link, code
        if ($request->filled('method') && $request->input('method') !== 'all') {
            $query->where('invitation_method', $request->input('method'));
        }

        // Filter by status: pending, accepted, expired, revoked, exhausted
        if ($request->filled('status') && $request->input('status') !== 'all') {
            $status = $request->input('status');
            if ($status === 'revoked') {
                $query->where(function ($q) {
                    $q->where('status', 'revoked')->orWhere('status', 'declined')->orWhereNotNull('revoked_at');
                });
            } else {
                $query->where('status', $status);
            }
        }

        // Search by email, code, or token
        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('email', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%")
                  ->orWhere('token', 'like', "%{$search}%");
            });
        }

        $invitations = $query->latest()->get();

        return response()->json([
            'success' => true,
            'data' => $invitations,
        ]);
    }

    /**
     * Cancel / revoke an invitation (Email, Link, or Code).
     */
    public function cancelInvitation(Request $request, Project $project, ProjectInvitation $invitation)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, 'Unauthorized to manage invitations.');
        }

        if ($invitation->project_id !== $project->id) {
            abort(404, 'Undangan tidak ditemukan di proyek ini.');
        }

        $invitation->status = 'revoked';
        $invitation->revoked_at = now();
        $invitation->save();

        AuditLog::create([
            'user_id' => $user->id,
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

        return response()->json([
            'success' => true,
            'message' => 'Undangan berhasil dicabut.',
        ]);
    }

    /**
     * Regenerate an invitation link or code.
     */
    public function regenerateInvitation(Request $request, Project $project, ProjectInvitation $invitation)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, 'Unauthorized to manage invitations.');
        }

        if ($invitation->project_id !== $project->id) {
            abort(404, 'Undangan tidak ditemukan di proyek ini.');
        }

        if ($invitation->invitation_method === 'code') {
            $invitation->code = ProjectInvitation::generateUniqueCode();
        }
        $invitation->token = Str::random(64);
        $invitation->status = 'pending';
        $invitation->current_uses = 0;
        $invitation->revoked_at = null;
        $invitation->expires_at = now()->addDays(7);
        $invitation->save();

        AuditLog::create([
            'user_id' => $user->id,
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

        return response()->json([
            'success' => true,
            'message' => 'Undangan berhasil diperbarui dengan token/kode baru.',
            'data' => $invitation->load(['projectRole', 'inviter:id,name,email']),
        ]);
    }

    /**
     * Resend pending email invitation.
     */
    public function resendInvitation(Request $request, Project $project, ProjectInvitation $invitation)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, 'Unauthorized to manage invitations.');
        }

        if ($invitation->project_id !== $project->id) {
            abort(404, 'Undangan tidak ditemukan di proyek ini.');
        }

        if ($invitation->invitation_method !== 'email' || empty($invitation->email)) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya undangan email yang dapat dikirim ulang.',
            ], 422);
        }

        $invitation->expires_at = now()->addDays(7);
        $invitation->status = 'pending';
        $invitation->revoked_at = null;
        $invitation->save();

        $existingUser = User::where('email', $invitation->email)->first();
        if ($existingUser) {
            $this->notificationService->notifyProjectInvitation($existingUser, $user, $project, $invitation->token);
        }

        AuditLog::create([
            'user_id' => $user->id,
            'project_id' => $project->id,
            'action' => 'members.invitation_resent',
            'auditable_type' => ProjectInvitation::class,
            'auditable_id' => (string) $invitation->id,
            'payload' => ['email' => $invitation->email],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => "Undangan berhasil dikirim ulang ke {$invitation->email}.",
        ]);
    }

    /**
     * Preview invitation details safely before accepting (Public endpoint).
     */
    public function previewInvitation(Request $request, string $token)
    {
        $invitation = ProjectInvitation::with(['project:id,title,description,color', 'inviter:id,name,avatar', 'projectRole:id,name,slug'])
            ->where('token', $token)
            ->first();

        if (!$invitation) {
            return response()->json([
                'success' => false,
                'message' => 'Token undangan tidak valid atau tidak ditemukan.',
            ], 404);
        }

        $isExpired = $invitation->isExpired();
        $isRevoked = $invitation->isRevoked();
        $isExhausted = $invitation->isExhausted();
        $canJoin = !$isExpired && !$isRevoked && !$isExhausted;

        $statusLabel = 'valid';
        if ($isRevoked) {
            $statusLabel = 'revoked';
        } elseif ($isExpired) {
            $statusLabel = 'expired';
        } elseif ($isExhausted) {
            $statusLabel = 'exhausted';
        }

        return response()->json([
            'success' => true,
            'data' => [
                'token' => $invitation->token,
                'method' => $invitation->invitation_method,
                'recipient_email' => $invitation->email,
                'project_id' => $invitation->project_id,
                'project_title' => $invitation->project->title ?? 'Workspace',
                'project_description' => $invitation->project->description ?? '',
                'project_color' => $invitation->project->color ?? '#2563EB',
                'inviter_name' => $invitation->inviter->name ?? 'Kolaborator',
                'role' => $invitation->role ?? 'member',
                'role_name' => $invitation->projectRole->name ?? ucfirst($invitation->role ?? 'Member'),
                'expires_at' => $invitation->expires_at ? $invitation->expires_at->toIso8601String() : null,
                'max_uses' => $invitation->max_uses,
                'current_uses' => $invitation->current_uses,
                'status' => $statusLabel,
                'can_join' => $canJoin,
            ],
        ]);
    }

    /**
     * Validate Invitation Code before joining (Public/Rate-Limited).
     */
    public function validateCode(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:32',
        ]);

        $code = strtoupper(trim($validated['code']));

        $invitation = ProjectInvitation::with(['project:id,title,description,color', 'inviter:id,name,avatar', 'projectRole:id,name,slug'])
            ->where('code', $code)
            ->first();

        if (!$invitation) {
            return response()->json([
                'success' => false,
                'message' => 'Kode undangan tidak valid atau tidak ditemukan.',
            ], 404);
        }

        $isExpired = $invitation->isExpired();
        $isRevoked = $invitation->isRevoked();
        $isExhausted = $invitation->isExhausted();
        $canJoin = !$isExpired && !$isRevoked && !$isExhausted;

        $statusLabel = 'valid';
        if ($isRevoked) {
            $statusLabel = 'revoked';
        } elseif ($isExpired) {
            $statusLabel = 'expired';
        } elseif ($isExhausted) {
            $statusLabel = 'exhausted';
        }

        return response()->json([
            'success' => true,
            'data' => [
                'code' => $invitation->code,
                'token' => $invitation->token,
                'project_id' => $invitation->project_id,
                'project_title' => $invitation->project->title ?? 'Workspace',
                'project_description' => $invitation->project->description ?? '',
                'project_color' => $invitation->project->color ?? '#2563EB',
                'inviter_name' => $invitation->inviter->name ?? 'Kolaborator',
                'role' => $invitation->role ?? 'member',
                'role_name' => $invitation->projectRole->name ?? ucfirst($invitation->role ?? 'Member'),
                'expires_at' => $invitation->expires_at ? $invitation->expires_at->toIso8601String() : null,
                'max_uses' => $invitation->max_uses,
                'current_uses' => $invitation->current_uses,
                'status' => $statusLabel,
                'can_join' => $canJoin,
            ],
        ]);
    }

    /**
     * Join Workspace / Project using an Invitation Code.
     */
    public function joinByCode(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:32',
        ]);

        $code = strtoupper(trim($validated['code']));

        return DB::transaction(function () use ($request, $code) {
            $user = $request->user();

            $invitation = ProjectInvitation::where('code', $code)
                ->lockForUpdate()
                ->first();

            if (!$invitation) {
                return response()->json([
                    'success' => false,
                    'message' => 'Kode undangan tidak valid atau tidak ditemukan.',
                ], 404);
            }

            if ($invitation->isRevoked()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Kode undangan ini telah dicabut atau dinonaktifkan.',
                ], 422);
            }

            if ($invitation->isExpired()) {
                $invitation->update(['status' => 'expired']);
                return response()->json([
                    'success' => false,
                    'message' => 'Masa berlaku kode undangan ini telah kedaluwarsa.',
                ], 422);
            }

            if ($invitation->isExhausted()) {
                $invitation->update(['status' => 'exhausted']);
                return response()->json([
                    'success' => false,
                    'message' => 'Batas maksimal penggunaan kode undangan ini telah tercapai.',
                ], 422);
            }

            $project = Project::find($invitation->project_id);
            if (!$project) {
                return response()->json([
                    'success' => false,
                    'message' => 'Proyek tujuan undangan sudah tidak ada.',
                ], 404);
            }

            // Check if already an active member
            $existingMember = ProjectMember::where('project_id', $project->id)
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if ($existingMember) {
                return response()->json([
                    'success' => true,
                    'message' => "Anda sudah menjadi anggota proyek '{$project->title}'.",
                    'data' => [
                        'project_id' => $project->id,
                        'project_title' => $project->title,
                        'role' => $existingMember->role,
                    ],
                ]);
            }

            $member = ProjectMember::create([
                'project_id' => $project->id,
                'user_id' => $user->id,
                'role_id' => $invitation->role_id,
                'role' => $invitation->role ?? 'member',
                'joined_at' => now(),
            ]);

            $invitation->increment('current_uses');
            $newUses = $invitation->current_uses;

            if ($invitation->max_uses > 0 && $newUses >= $invitation->max_uses) {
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
                'action' => 'members.joined_by_code',
                'auditable_type' => ProjectMember::class,
                'auditable_id' => (string) $member->id,
                'payload' => [
                    'code' => $code,
                    'email' => $user->email,
                    'role' => $member->role,
                ],
                'created_at' => now(),
            ]);

            $this->notificationService->notifyMemberJoined($user, $project);

            return response()->json([
                'success' => true,
                'message' => "Anda telah berhasil bergabung dengan proyek '{$project->title}'.",
                'data' => [
                    'project_id' => $project->id,
                    'project_title' => $project->title,
                    'role' => $member->role,
                ],
            ]);
        });
    }

    /**
     * Accept invitation via token (Email or Link Method).
     * Enforces atomic row locking, multi-use quota tracking, and strict email verification for email invites.
     */
    public function acceptInvitation(Request $request, string $token)
    {
        return DB::transaction(function () use ($request, $token) {
            $user = $request->user();

            $invitation = ProjectInvitation::where('token', $token)
                ->lockForUpdate()
                ->first();

            if (!$invitation) {
                return response()->json([
                    'success' => false,
                    'message' => 'Token undangan tidak valid atau tidak ditemukan.',
                ], 404);
            }

            if ($invitation->status === 'accepted') {
                return response()->json([
                    'success' => false,
                    'message' => 'Undangan ini sudah pernah diterima.',
                ], 422);
            }

            if ($invitation->isRevoked()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Undangan ini telah dicabut atau dinonaktifkan.',
                ], 422);
            }

            if ($invitation->isExpired()) {
                $invitation->update(['status' => 'expired']);
                return response()->json([
                    'success' => false,
                    'message' => 'Masa berlaku undangan ini telah kedaluwarsa.',
                ], 422);
            }

            if ($invitation->isExhausted()) {
                $invitation->update(['status' => 'exhausted']);
                return response()->json([
                    'success' => false,
                    'message' => 'Batas maksimal penggunaan undangan ini telah tercapai.',
                ], 422);
            }

            // For Email invitations: recipient email MUST strictly match logged in user
            if ($invitation->invitation_method === 'email' && !empty($invitation->email)) {
                if (strtolower(trim($user->email)) !== strtolower(trim($invitation->email))) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Undangan ini ditujukan untuk alamat email yang berbeda (' . $invitation->email . '). Silakan masuk dengan akun yang sesuai.',
                    ], 403);
                }
            }

            $project = Project::find($invitation->project_id);
            if (!$project) {
                return response()->json([
                    'success' => false,
                    'message' => 'Proyek tujuan undangan sudah tidak ada.',
                ], 404);
            }

            // Check if already an active member
            $existingMember = ProjectMember::where('project_id', $project->id)
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if ($existingMember) {
                return response()->json([
                    'success' => true,
                    'message' => "Anda sudah menjadi anggota proyek '{$project->title}'.",
                    'data' => [
                        'project_id' => $project->id,
                        'project_title' => $project->title,
                        'role' => $existingMember->role,
                    ],
                ]);
            }

            $member = ProjectMember::create([
                'project_id' => $project->id,
                'user_id' => $user->id,
                'role_id' => $invitation->role_id,
                'role' => $invitation->role ?? 'member',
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
                'action' => 'members.joined',
                'auditable_type' => ProjectMember::class,
                'auditable_id' => (string) $member->id,
                'payload' => [
                    'method' => $invitation->invitation_method,
                    'email' => $user->email,
                    'role' => $member->role,
                ],
                'created_at' => now(),
            ]);

            $this->notificationService->notifyMemberJoined($user, $project);

            return response()->json([
                'success' => true,
                'message' => "Anda telah berhasil bergabung dengan proyek '{$project->title}'.",
                'data' => [
                    'project_id' => $project->id,
                    'project_title' => $project->title,
                    'role' => $member->role,
                ],
            ]);
        });
    }

    /**
     * Update an existing member's role.
     */
    public function updateRole(Request $request, Project $project, User $user)
    {
        $currentUser = $request->user();

        if (!$this->permissionService->canManageMember($currentUser, $project, $user, 'manage')) {
            abort(403, 'Unauthorized to update member role.');
        }

        // Cannot modify project creator / owner role
        if ($user->id === $project->user_id) {
            return response()->json([
                'success' => false,
                'message' => 'Peran Pemilik proyek dilindungi dan tidak dapat diubah.',
            ], 403);
        }

        $validated = $request->validate([
            'role_id' => [
                'nullable',
                Rule::exists('project_roles', 'id')->where('project_id', $project->id),
            ],
            'role' => 'nullable|string',
        ]);

        $roleId = $validated['role_id'] ?? null;
        $roleSlug = $validated['role'] ?? 'member';

        $roleObj = null;
        if ($roleId) {
            $roleObj = ProjectRole::where('id', $roleId)->where('project_id', $project->id)->first();
        } else {
            $roleObj = ProjectRole::where('project_id', $project->id)->where('slug', $roleSlug)->first();
        }

        if (!$roleObj) {
            return response()->json([
                'success' => false,
                'message' => 'Peran yang dipilih tidak valid atau tidak ditemukan dalam proyek ini.',
            ], 422);
        }

        $roleId = $roleObj->id;
        $roleSlug = $roleObj->slug;

        // Non-owners cannot promote someone to Owner
        if ($roleSlug === ProjectRole::ROLE_OWNER && $currentUser->id !== $project->user_id) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya pemilik proyek yang dapat menetapkan peran Pemilik.',
            ], 403);
        }

        $member = ProjectMember::where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $oldRole = $member->role;

        $member->update([
            'role_id' => $roleId,
            'role' => $roleSlug,
        ]);

        // Notify member of role change
        if ($oldRole !== $roleSlug) {
            $this->notificationService->notifyRoleChanged($user, $project, $oldRole, $roleSlug, $currentUser);
        }

        AuditLog::create([
            'user_id' => $currentUser->id,
            'project_id' => $project->id,
            'action' => 'members.role_updated',
            'auditable_type' => ProjectMember::class,
            'auditable_id' => (string) $member->id,
            'payload' => [
                'target_user_id' => $user->id,
                'new_role' => $roleSlug,
            ],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Peran anggota berhasil diperbarui.',
            'data' => $member->load(['user:id,name,email', 'projectRole']),
        ]);
    }

    /**
     * Remove a member from the project.
     */
    public function destroy(Request $request, Project $project, User $user)
    {
        $currentUser = $request->user();

        if (!$this->permissionService->canManageMember($currentUser, $project, $user, 'remove')) {
            abort(403, 'Unauthorized to remove members.');
        }

        // Cannot remove project owner
        if ($user->id === $project->user_id) {
            return response()->json([
                'success' => false,
                'message' => 'Pemilik proyek tidak dapat dikeluarkan dari proyek.',
            ], 403);
        }

        $member = ProjectMember::where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first();

        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => 'Anggota tidak ditemukan di proyek ini.',
            ], 404);
        }

        $member->delete();

        // Unassign user from any tasks in this project
        $project->tasks()->where('assigned_to', $user->id)->update(['assigned_to' => null]);

        AuditLog::create([
            'user_id' => $currentUser->id,
            'project_id' => $project->id,
            'action' => 'members.removed',
            'auditable_type' => User::class,
            'auditable_id' => (string) $user->id,
            'payload' => [
                'removed_user_id' => $user->id,
                'removed_user_name' => $user->name,
            ],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Anggota berhasil dikeluarkan dari proyek.',
        ]);
    }

    /**
     * Ensure project owner is present in project_members table.
     */
    private function ensureOwnerMember(Project $project): void
    {
        $ownerRole = ProjectRole::firstOrCreate(
            [
                'project_id' => $project->id,
                'slug' => ProjectRole::ROLE_OWNER,
            ],
            [
                'name' => 'Owner',
                'description' => 'Full administrative control over project, members, roles, and settings.',
                'color' => '#6366F1',
                'is_builtin' => true,
                'permissions' => ['*'],
            ]
        );

        ProjectMember::firstOrCreate(
            [
                'project_id' => $project->id,
                'user_id' => $project->user_id,
            ],
            [
                'role_id' => $ownerRole->id,
                'role' => ProjectRole::ROLE_OWNER,
                'joined_at' => $project->created_at ?? now(),
            ]
        );
    }
}
