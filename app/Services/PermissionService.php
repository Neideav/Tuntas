<?php

namespace App\Services;

use App\Models\Note;
use App\Models\WorkReport;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\Task;
use App\Models\User;

class PermissionService
{
    /**
     * Check if a user has a specific permission on a project.
     */
    public function userHasProjectPermission(User $user, Project $project, string $permission): bool
    {
        // 1. Direct project creator/owner always has full wildcard access
        if ($project->user_id === $user->id) {
            return true;
        }

        // 2. Check project membership
        $member = ProjectMember::with('projectRole')
            ->where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first();

        if (!$member) {
            return false;
        }

        return $member->hasPermission($permission);
    }

    /**
     * Check if a user has a specific permission on a task.
     * Differentiates tasks.view, tasks.update, tasks.complete, tasks.delete.
     * Enforces that project tasks strictly follow project role permissions.
     * Restricts personal task assignees from performing destructive actions.
     */
    public function userHasTaskPermission(User $user, Task $task, string $permission): bool
    {
        $normalizedPerm = match ($permission) {
            'task:view', 'tasks:view' => 'tasks.view',
            'task:update', 'tasks:update' => 'tasks.update',
            'task:complete', 'tasks:complete' => 'tasks.complete',
            'task:delete', 'tasks:delete' => 'tasks.delete',
            'task:assign', 'tasks:assign' => 'tasks.assign',
            default => str_replace(':', '.', $permission),
        };

        // 1. If task belongs to a project, evaluate strictly against project membership and roles
        if ($task->project_id) {
            $project = $task->project ?? Project::find($task->project_id);
            if (!$project) {
                return false;
            }

            // Project creator/primary owner always has full wildcard access
            if ($project->user_id === $user->id) {
                return true;
            }

            // User must be an active project member
            $member = ProjectMember::with('projectRole')
                ->where('project_id', $project->id)
                ->where('user_id', $user->id)
                ->first();

            if (!$member) {
                // Removed or non-member has NO access to project tasks
                return false;
            }

            // Check member's role permissions for the requested action
            return $member->hasPermission($normalizedPerm);
        }

        // 2. Personal task (no project attached)
        // Valid task-level permissions that can be exercised on personal tasks
        $validPersonalTaskPerms = [
            'tasks.view',
            'tasks.update',
            'tasks.complete',
            'tasks.delete',
            'tasks.assign',
            'tasks.create',
            'notes.view',
            'notes.create',
        ];

        // Do not allow personal task context to grant arbitrary unrelated permissions
        if (!in_array($normalizedPerm, $validPersonalTaskPerms, true)) {
            return false;
        }

        // 2a. Task Creator / Owner: has full legitimate task control over their own personal task
        if ($task->user_id === $user->id) {
            return true;
        }

        // 2b. Task Assignee: strictly restricted to viewing and completing the task
        if ($task->assigned_to === $user->id) {
            return in_array($normalizedPerm, ['tasks.view', 'tasks.complete', 'notes.view'], true);
        }

        return false;
    }

    /**
     * Get all project IDs where user has a specific permission.
     */
    public function getUserProjectsWithPermission(User $user, string $permission): array
    {
        $ownedProjectIds = Project::where('user_id', $user->id)->pluck('id')->toArray();

        $members = ProjectMember::with('projectRole')
            ->where('user_id', $user->id)
            ->get();

        $memberProjectIds = [];
        foreach ($members as $member) {
            if ($member->hasPermission($permission)) {
                $memberProjectIds[] = (int) $member->project_id;
            }
        }

        return array_values(array_unique(array_merge($ownedProjectIds, $memberProjectIds)));
    }

    /**
     * Check if a user has a specific permission on a note.
     * Enforces that project notes require active project membership/ownership.
     */
    public function userHasNotePermission(User $user, Note $note, string $permission): bool
    {
        $normalizedPerm = str_replace(':', '.', $permission);

        // Rule A0: Drafts are strictly author-only until published
        if ($note->status === Note::STATUS_DRAFT && $note->user_id !== $user->id) {
            return false;
        }

        // Rule A: Strict Private Visibility Guard
        // If note visibility is 'private', only the author can access it (and still requires active project membership if scoped to a project).
        if ($note->visibility === Note::VISIBILITY_PRIVATE && $note->user_id !== $user->id) {
            return false;
        }

        // Rule B: Project Context Note
        if ($note->project_id) {
            $project = $note->project ?? Project::find($note->project_id);
            if (!$project) {
                return false;
            }

            // Project owner has full rights unless note is private to another member
            if ($project->user_id === $user->id) {
                return $note->visibility !== Note::VISIBILITY_PRIVATE || $note->user_id === $user->id;
            }

            // User must be an active project member
            $member = ProjectMember::with('projectRole')
                ->where('project_id', $project->id)
                ->where('user_id', $user->id)
                ->first();

            if (!$member) {
                // Removed member has NO access to project notes, even if authored by them
                return false;
            }

            if ($note->visibility === Note::VISIBILITY_PRIVATE && $note->user_id === $user->id) {
                return true;
            }

            return $member->hasPermission($normalizedPerm);
        }

        if ($note->visibility === Note::VISIBILITY_PRIVATE) {
            return $note->user_id === $user->id;
        }

        // Rule C: Task Context Note
        if ($note->task_id) {
            $task = $note->task ?? Task::find($note->task_id);
            if ($task) {
                return $this->userHasTaskPermission($user, $task, $normalizedPerm);
            }
            return false;
        }

        // Rule D: Workspace Context Note (project_id is null, task_id is null)
        // D1. Author always has full rights on their own workspace note
        if ($note->user_id === $user->id) {
            return true;
        }

        // D2. Non-authors can only view workspace notes (no update, delete, or management permissions)
        if (!in_array($normalizedPerm, ['notes.view'], true)) {
            return false;
        }

        // D3. If visibility is public, all authenticated users can view
        if ($note->visibility === Note::VISIBILITY_PUBLIC) {
            return true;
        }

        // D4. If visibility is team, user must share at least one active project with the author
        if ($note->visibility === Note::VISIBILITY_TEAM) {
            return $this->userSharesActiveProjectWith($user, $note->user_id);
        }

        return false;
    }

    /**
     * Check if user shares an active project with another user (as member or owner).
     */
    public function userSharesActiveProjectWith(User $user, int $otherUserId): bool
    {
        if ($user->id === $otherUserId) {
            return true;
        }

        $sharesProject = ProjectMember::where('user_id', $user->id)
            ->whereIn('project_id', function ($query) use ($otherUserId) {
                $query->select('project_id')
                    ->from('project_members')
                    ->where('user_id', $otherUserId);
            })
            ->exists();

        if ($sharesProject) {
            return true;
        }

        // Check if otherUser owns a project where user is member
        $authorProjectMember = Project::where('user_id', $otherUserId)
            ->whereHas('members', fn ($mq) => $mq->where('user_id', $user->id))
            ->exists();

        if ($authorProjectMember) {
            return true;
        }

        // Check if user owns a project where otherUser is member
        $userProjectAuthor = Project::where('user_id', $user->id)
            ->whereHas('members', fn ($mq) => $mq->where('user_id', $otherUserId))
            ->exists();

        return $userProjectAuthor;
    }

    /**
     * Validate whether a designated reviewer is authorized to review a report.
     * Returns null if valid, or an error message string if invalid.
     */
    public function validateReviewerEligibility(User $author, ?int $reviewerId, ?int $projectId, string $contextType): ?string
    {
        if ($reviewerId === null) {
            return null;
        }

        if ((int) $reviewerId === (int) $author->id) {
            return 'The author cannot be assigned as the reviewer for their own report.';
        }

        $reviewer = User::find($reviewerId);
        if (!$reviewer) {
            return 'Reviewer not found.';
        }

        if ($projectId) {
            $project = Project::find($projectId);
            if (!$project) {
                return 'Project not found.';
            }

            // Project owner has all review permissions
            if ($project->user_id === $reviewer->id) {
                return null;
            }

            // Must be an active member with reports.review or reports.approve
            $hasPerm = $this->userHasProjectPermission($reviewer, $project, 'reports.review') ||
                       $this->userHasProjectPermission($reviewer, $project, 'reports.approve');

            if (!$hasPerm) {
                return 'The selected user is not an active project member or lacks report review permission.';
            }

            return null;
        }

        // Workspace context: reviewer must share an active project with author
        if (!$this->userSharesActiveProjectWith($reviewer, $author->id)) {
            return 'A workspace report reviewer must be an active team member in a shared project.';
        }

        return null;
    }

    /**
     * Check if a user has a specific permission on a work report.
     * Enforces strict separation: Author cannot approve or review their own report.
     * Enforces that project reports require active project membership.
     */
    public function userHasReportPermission(User $user, WorkReport $report, string $permission): bool
    {
        $normalizedPerm = str_replace(':', '.', $permission);

        // STRICT RULE: Author CANNOT approve, review, request revision, or reject their own report
        if ($report->user_id === $user->id && in_array($normalizedPerm, ['reports.approve', 'reports.review', 'reports.request_revision', 'reports.reject'], true)) {
            return false;
        }

        // 1. Project context report
        if ($report->project_id) {
            $project = $report->project ?? Project::find($report->project_id);
            if (!$project) {
                return false;
            }

            // Project owner has all permissions on project reports EXCEPT approving their own (handled above)
            if ($project->user_id === $user->id) {
                return true;
            }

            // Must be an active member
            $member = ProjectMember::with('projectRole')
                ->where('project_id', $project->id)
                ->where('user_id', $user->id)
                ->first();

            if (!$member) {
                // Removed member has NO access to project reports
                return false;
            }

            return $member->hasPermission($normalizedPerm);
        }

        // 2. Task context report
        if ($report->task_id) {
            $task = $report->task ?? Task::find($report->task_id);
            if ($task) {
                if ($task->project_id) {
                    $project = $task->project ?? Project::find($task->project_id);
                    if ($project) {
                        if ($project->user_id === $user->id) {
                            return true;
                        }
                        return $this->userHasProjectPermission($user, $project, $normalizedPerm);
                    }
                }

                // Personal task: task owner can view or review if assigned
                if ($task->user_id === $user->id && $report->user_id !== $user->id) {
                    return true;
                }
            }
        }

        // 3. Workspace report author permissions on their own report (view, submit, update, delete)
        if ($report->user_id === $user->id) {
            return in_array($normalizedPerm, ['reports.view', 'reports.submit', 'reports.update', 'reports.delete'], true);
        }

        // 4. Workspace context report: explicitly assigned reviewer has review/approval rights
        if ($report->reviewer_id === $user->id) {
            return in_array($normalizedPerm, ['reports.view', 'reports.review', 'reports.approve', 'reports.request_revision', 'reports.reject'], true);
        }

        return false;
    }

    /**
     * Get the active role of a user in a project.
     */
    public function getUserProjectRole(User $user, Project $project): ?ProjectRole
    {
        if ($project->user_id === $user->id) {
            return ProjectRole::where('project_id', $project->id)
                ->where('slug', ProjectRole::ROLE_OWNER)
                ->first();
        }

        $member = ProjectMember::with('projectRole')
            ->where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first();

        return $member?->projectRole;
    }

    /**
     * Get array of all effective permissions for a user on a project.
     */
    public function getUserEffectivePermissions(User $user, Project $project): array
    {
        if ($project->user_id === $user->id) {
            return ['*'];
        }

        $member = ProjectMember::with('projectRole')
            ->where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first();

        if (!$member) {
            return [];
        }

        if ($member->role === ProjectRole::ROLE_OWNER) {
            return ['*'];
        }

        if ($member->projectRole) {
            return $member->projectRole->permissions ?? [];
        }

        return ProjectRole::getDefaultPermissions($member->role);
    }

    /**
     * Check if user is allowed to manage (create, edit, delete) roles in project.
     */
    public function canManageRole(User $user, Project $project, ?ProjectRole $targetRole = null, string $action = 'update'): bool
    {
        // Must have roles permission
        $requiredPerm = match ($action) {
            'create' => 'roles.create',
            'delete' => 'roles.delete',
            default => 'roles.update',
        };

        if (!$this->userHasProjectPermission($user, $project, $requiredPerm) &&
            !$this->userHasProjectPermission($user, $project, 'roles.manage')) {
            return false;
        }

        if ($targetRole) {
            // Built-in Owner role cannot be modified or deleted by anyone
            if ($targetRole->slug === ProjectRole::ROLE_OWNER) {
                return false;
            }
        }

        return true;
    }

    /**
     * Check if user is allowed to manage (invite, change role, remove) a member in project.
     */
    public function canManageMember(User $user, Project $project, ?User $targetUser = null, string $action = 'manage'): bool
    {
        $requiredPerm = match ($action) {
            'invite' => 'members.invite',
            'remove' => 'members.remove',
            default => 'members.manage',
        };

        if (!$this->userHasProjectPermission($user, $project, $requiredPerm)) {
            return false;
        }

        if ($targetUser) {
            // Cannot remove or demote project creator/owner
            if ($targetUser->id === $project->user_id) {
                return false;
            }

            // Cannot remove yourself through member remove endpoint (should use leave instead if permitted)
            if ($targetUser->id === $user->id && $action === 'remove' && $project->user_id === $user->id) {
                return false;
            }
        }

        return true;
    }
}
