<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Project;
use App\Models\ProjectInvitation;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\User;
use App\Services\InvitationService;
use App\Services\NotificationService;
use App\Services\PermissionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProjectMemberController extends Controller
{
    public function __construct(
        protected PermissionService $permissionService,
        protected NotificationService $notificationService,
        protected InvitationService $invitationService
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

        $members = ProjectMember::with(['user:id,name,email,avatar', 'projectRole'])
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
                    'avatar' => $member->user->avatar ?? null,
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
            return User::normalizeEmail((string) $em);
        }, $rawEmails), function ($em) {
            return (bool) filter_var($em, FILTER_VALIDATE_EMAIL);
        })));

        if (empty($cleanedEmails)) {
            return response()->json([
                'success' => false,
                'message' => 'Please enter at least one valid email address.',
            ], 422);
        }

        if (count($cleanedEmails) > 20) {
            return response()->json([
                'success' => false,
                'message' => 'You can invite a maximum of 20 email addresses per request.',
            ], 422);
        }

        $roleObj = $this->invitationService->resolveRole(
            $project,
            $user,
            $validated['role_id'] ?? null,
            $validated['role'] ?? 'member'
        );

        $result = $this->invitationService->inviteByEmail(
            $project,
            $user,
            $cleanedEmails,
            $roleObj,
            $validated['message'] ?? null
        );

        $createdInvitations = $result['invitations'];
        $skippedEmails = $result['skipped_emails'];
        $sentCount = count($createdInvitations);
        $skippedCount = count($skippedEmails);

        if ($sentCount === 0 && $skippedCount > 0) {
            return response()->json([
                'success' => false,
                'message' => 'All entered email addresses are already project members.',
                'skipped_emails' => $skippedEmails,
            ], 422);
        }

        $msg = "{$sentCount} email invitation(s) sent successfully.";
        if ($skippedCount > 0) {
            $msg .= " ({$skippedCount} skipped because they are already members).";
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
        return $this->createTypedInvitation($request, $project, 'link');
    }

    /**
     * Generate / configure Invitation Code (Method 3).
     */
    public function createCodeInvitation(Request $request, Project $project)
    {
        return $this->createTypedInvitation($request, $project, 'code');
    }

    private function createTypedInvitation(Request $request, Project $project, string $type)
    {
        $user = $request->user();

        if (!$this->permissionService->canManageMember($user, $project, null, 'invite')) {
            abort(403, $type === 'link' ? 'Unauthorized to create invitation links.' : 'Unauthorized to create invitation codes.');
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

        $roleObj = $this->invitationService->resolveRole(
            $project,
            $user,
            $validated['role_id'] ?? null,
            $validated['role'] ?? 'member'
        );

        $days = isset($validated['expires_in_days']) ? (int) $validated['expires_in_days'] : 7;
        $maxUses = isset($validated['max_uses']) ? (int) $validated['max_uses'] : 10;

        $data = $type === 'link'
            ? $this->invitationService->createLinkInvitation($project, $user, $roleObj, $days, $maxUses)
            : $this->invitationService->createCodeInvitation($project, $user, $roleObj, $days, $maxUses);

        return response()->json([
            'success' => true,
            'message' => $type === 'link' ? 'Invitation link created successfully.' : 'Invitation code generated successfully.',
            'data' => $data,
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
            abort(404, 'Invitation not found in this project.');
        }

        $this->invitationService->revokeInvitation($project, $user, $invitation);

        return response()->json([
            'success' => true,
            'message' => 'Invitation revoked successfully.',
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
            abort(404, 'Invitation not found in this project.');
        }

        $updated = $this->invitationService->regenerateInvitation($project, $user, $invitation);

        return response()->json([
            'success' => true,
            'message' => 'Invitation regenerated with a new token/code.',
            'data' => $updated,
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
            abort(404, 'Invitation not found in this project.');
        }

        $result = $this->invitationService->resendEmailInvitation($project, $user, $invitation);

        return response()->json([
            'success' => $result['success'],
            'message' => $result['message'],
        ], $result['status_code']);
    }

    /**
     * Preview invitation details safely before accepting (Public endpoint).
     */
    public function previewInvitation(Request $request, string $token)
    {
        return $this->invitationResultResponse($this->invitationService->previewByToken($token));
    }

    /**
     * Validate Invitation Code before joining (Public/Rate-Limited).
     */
    public function validateCode(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:32',
        ]);

        return $this->invitationResultResponse($this->invitationService->validateByCode($validated['code']));
    }

    /**
     * Join Workspace / Project using an Invitation Code.
     */
    public function joinByCode(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:32',
        ]);

        return $this->invitationResultResponse($this->invitationService->acceptByCode($request->user(), $validated['code']));
    }

    /**
     * Accept invitation via token (Email or Link Method).
     * Enforces atomic row locking, multi-use quota tracking, and strict email verification for email invites.
     */
    public function acceptInvitation(Request $request, string $token)
    {
        return $this->invitationResultResponse($this->invitationService->acceptByToken($request->user(), $token));
    }

    private function invitationResultResponse(array $result)
    {
        return response()->json(
            array_filter([
                'success' => $result['success'],
                'message' => $result['message'] ?? null,
                'data' => $result['data'] ?? null,
            ], fn ($val) => $val !== null),
            $result['status_code']
        );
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
                'message' => 'The project owner role is protected and cannot be changed.',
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
                'message' => 'The selected role is invalid or does not exist in this project.',
            ], 422);
        }

        $roleId = $roleObj->id;
        $roleSlug = $roleObj->slug;

        // Non-owners cannot promote someone to Owner
        if ($roleSlug === ProjectRole::ROLE_OWNER && $currentUser->id !== $project->user_id) {
            return response()->json([
                'success' => false,
                'message' => 'Only the project owner can assign the Owner role.',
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
            'message' => 'Member role updated successfully.',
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
                'message' => 'The project owner cannot be removed from the project.',
            ], 403);
        }

        $member = ProjectMember::where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first();

        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => 'Member not found in this project.',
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
            'message' => 'Member removed from the project.',
        ]);
    }

    /**
     * Ensure project owner is present in project_members table.
     */
    private function ensureOwnerMember(Project $project): void
    {
        $roles = ProjectRole::ensureBuiltinRolesForProject($project);
        $ownerRole = $roles[ProjectRole::ROLE_OWNER];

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
