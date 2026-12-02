<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Note;
use App\Models\NoteAttachment;
use App\Models\NoteComment;
use App\Models\NoteVersion;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\ContentSanitizerService;
use App\Services\MentionService;
use App\Services\NotificationService;
use App\Services\PermissionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class NoteController extends Controller
{
    public function __construct(
        protected PermissionService $permissionService,
        protected ContentSanitizerService $sanitizerService,
        protected MentionService $mentionService,
        protected NotificationService $notificationService
    ) {}

    /**
     * List notes across workspace, project, and task contexts with filtering and search.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $userId = $user->id;
        $baseQuery = $this->getBaseAccessibleNotesQuery($user);

        $query = (clone $baseQuery)->with(['user:id,name,email', 'project:id,title', 'task:id,title']);

        // Context filtering: 'workspace', 'project', 'task'
        if ($request->filled('context') && $request->context !== 'all') {
            $ctx = $request->context;
            if ($ctx === 'workspace') {
                $query->workspace();
            } elseif ($ctx === 'project') {
                $query->whereNotNull('project_id')->whereNull('task_id');
            } elseif ($ctx === 'task') {
                $query->whereNotNull('task_id');
            }
        }

        // Project filtering
        if ($request->filled('project_id')) {
            $pId = (int) $request->project_id;
            $project = Project::find($pId);
            if ($project && !$this->permissionService->userHasProjectPermission($request->user(), $project, 'notes.view')) {
                abort(403, 'Unauthorized to view notes in this project.');
            }
            $query->where('project_id', $pId);
        }

        // Task filtering
        if ($request->filled('task_id')) {
            $query->where('task_id', $request->task_id);
        }

        // Status filtering: default active unless requested
        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        } else {
            $query->active();
        }

        // Pinned only filter
        if ($request->boolean('pinned_only')) {
            $query->where('is_pinned', true);
        }

        // Tag filter
        if ($request->filled('tag')) {
            $tag = $request->tag;
            $query->whereJsonContains('tags', $tag);
        }

        // Search query in title, content, or tags
        if ($request->filled('q') || $request->filled('search')) {
            $q = $request->filled('q') ? $request->q : $request->search;
            $query->where(function ($sub) use ($q) {
                $sub->where('title', 'like', "%{$q}%")
                    ->orWhere('content', 'like', "%{$q}%")
                    ->orWhereJsonContains('tags', $q);
            });
        }

        // Summary statistics calculation strictly based on accessible active dataset
        $accessibleActive = (clone $baseQuery)->active();

        $summary = [
            'total' => (clone $accessibleActive)->count(),
            'workspace_count' => (clone $accessibleActive)->workspace()->count(),
            'project_count' => (clone $accessibleActive)->whereNotNull('project_id')->whereNull('task_id')->count(),
            'task_count' => (clone $accessibleActive)->whereNotNull('task_id')->count(),
            'pinned_count' => (clone $accessibleActive)->where('is_pinned', true)->count(),
            'drafts_count' => (clone $baseQuery)->where('user_id', $userId)->where('status', Note::STATUS_DRAFT)->count(),
        ];

        // Sorting: pinned notes surface first unless browsing Recent Drafts (sort strictly by updated_at)
        $sortBy = $request->get('sort_by', 'updated_at');
        $sortOrder = $request->get('sort_order', 'desc') === 'asc' ? 'asc' : 'desc';

        if ($request->get('status') !== Note::STATUS_DRAFT) {
            $query->orderBy('is_pinned', 'desc');
        }
        if (in_array($sortBy, ['title', 'created_at', 'updated_at', 'version'])) {
            $query->orderBy($sortBy, $sortOrder);
        } else {
            $query->orderBy('updated_at', 'desc');
        }

        $perPage = min(100, max(1, (int) $request->get('per_page', 20)));
        $notes = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $notes->items(),
            'summary' => $summary,
            'meta' => [
                'current_page' => $notes->currentPage(),
                'last_page' => $notes->lastPage(),
                'per_page' => $notes->perPage(),
                'total' => $notes->total(),
            ],
        ]);
    }

    /**
     * Get summary statistics for notes accessible to current user.
     */
    public function summary(Request $request)
    {
        $user = $request->user();
        $baseQuery = $this->getBaseAccessibleNotesQuery($user);

        return response()->json([
            'success' => true,
            'data' => [
                'total_notes' => (clone $baseQuery)->count(),
                'workspace_notes' => (clone $baseQuery)->where('context_type', Note::CONTEXT_WORKSPACE)->count(),
                'project_notes' => (clone $baseQuery)->where('context_type', Note::CONTEXT_PROJECT)->count(),
                'task_notes' => (clone $baseQuery)->where('context_type', Note::CONTEXT_TASK)->count(),
                'pinned_notes' => (clone $baseQuery)->where('is_pinned', true)->count(),
                'draft_notes' => (clone $baseQuery)->where('user_id', $user->id)->where('status', Note::STATUS_DRAFT)->count(),
            ],
        ]);
    }

    /**
     * Store a newly created note.
     */
    public function store(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'title' => 'nullable|string|max:255',
            'content' => 'required|string',
            'context_type' => ['nullable', Rule::in([Note::CONTEXT_WORKSPACE, Note::CONTEXT_PROJECT, Note::CONTEXT_TASK])],
            'project_id' => 'nullable|exists:projects,id',
            'task_id' => 'nullable|exists:tasks,id',
            'status' => ['nullable', Rule::in([Note::STATUS_DRAFT, Note::STATUS_PUBLISHED, Note::STATUS_ARCHIVED])],
            'visibility' => ['nullable', Rule::in([Note::VISIBILITY_PRIVATE, Note::VISIBILITY_TEAM, Note::VISIBILITY_PUBLIC])],
            'color' => ['nullable', 'string', 'max:30', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:50',
            'is_pinned' => 'nullable|boolean',
        ]);

        $contextType = $validated['context_type'] ?? (
            !empty($validated['task_id']) ? Note::CONTEXT_TASK : (
                !empty($validated['project_id']) ? Note::CONTEXT_PROJECT : Note::CONTEXT_WORKSPACE
            )
        );
        $projectId = $validated['project_id'] ?? null;
        $taskId = $validated['task_id'] ?? null;
        $contextId = null;

        // Context validation and authorization checks
        if ($contextType === Note::CONTEXT_WORKSPACE) {
            if ($projectId !== null || $taskId !== null) {
                return response()->json([
                    'success' => false,
                    'message' => 'Workspace notes cannot be linked to a project_id or task_id.',
                ], 422);
            }
            $contextId = null;
        } elseif ($contextType === Note::CONTEXT_PROJECT) {
            if (!$projectId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Project notes require a project_id.',
                ], 422);
            }
            if ($taskId !== null) {
                return response()->json([
                    'success' => false,
                    'message' => 'Project notes cannot specify a separate task_id.',
                ], 422);
            }
            $project = Project::find($projectId);
            if (!$project) {
                return response()->json([
                    'success' => false,
                    'message' => 'Project not found.',
                ], 404);
            }
            if (!$this->permissionService->userHasProjectPermission($user, $project, 'notes.create')) {
                abort(403, 'Unauthorized to create notes in this project.');
            }
            $contextId = $projectId;
        } elseif ($contextType === Note::CONTEXT_TASK) {
            if (!$taskId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task notes require a task_id.',
                ], 422);
            }
            $task = Task::find($taskId);
            if (!$task) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found.',
                ], 404);
            }
            if (!$this->permissionService->userHasTaskPermission($user, $task, 'notes.create')) {
                abort(403, 'Unauthorized to attach notes to this task.');
            }
            if ($task->project_id) {
                if ($projectId !== null && (int) $projectId !== (int) $task->project_id) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Project and task context mismatch: this task belongs to another project.',
                    ], 422);
                }
                $projectId = $task->project_id;
            } else {
                if ($projectId !== null) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Personal tasks cannot be linked to a project.',
                    ], 422);
                }
                $projectId = null;
            }
            $contextId = $taskId;
        }

        // Sanitize content against XSS attacks
        $sanitizedContent = $this->sanitizerService->sanitize($validated['content']);
        $title = !empty($validated['title']) ? trim($validated['title']) : 'Untitled Note';

        $note = DB::transaction(function () use ($user, $validated, $contextType, $projectId, $taskId, $contextId, $sanitizedContent, $title) {
            $noteStatus = $validated['status'] ?? Note::STATUS_PUBLISHED;
            $note = Note::create([
                'user_id' => $user->id,
                'context_type' => $contextType,
                'context_id' => $contextId,
                'project_id' => $projectId,
                'task_id' => $taskId,
                'title' => $title,
                'content' => $sanitizedContent,
                'status' => $noteStatus,
                'is_archived' => $noteStatus === Note::STATUS_ARCHIVED,
                'visibility' => $validated['visibility'] ?? Note::VISIBILITY_TEAM,
                'version' => 1,
                'color' => !empty($validated['color']) ? strtolower($validated['color']) : '#ffffff',
                'tags' => !empty($validated['tags']) ? array_values(array_unique($validated['tags'])) : [],
                'is_pinned' => $validated['is_pinned'] ?? false,
            ]);

            // Create initial version snapshot
            NoteVersion::create([
                'note_id' => $note->id,
                'user_id' => $user->id,
                'version' => 1,
                'title' => $note->title,
                'content' => $note->content,
                'summary' => 'Initial version created',
            ]);

            // Extract and log mentions
            $this->processMentions($note, $sanitizedContent, $user->id, $projectId);

            AuditLog::create([
                'user_id' => $user->id,
                'project_id' => $projectId,
                'action' => 'notes.created',
                'auditable_type' => Note::class,
                'auditable_id' => (string) $note->id,
                'payload' => [
                    'title' => $note->title,
                    'context_type' => $contextType,
                ],
                'created_at' => now(),
            ]);

            return $note;
        });

        return response()->json([
            'success' => true,
            'message' => 'Note created successfully.',
            'data' => $note->load(['user:id,name,email', 'project:id,title', 'task:id,title']),
        ], 201);
    }

    /**
     * Show note details with version history, comments, and attachments.
     */
    public function show(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.view')) {
            abort(403, 'Unauthorized to view this note.');
        }

        return response()->json([
            'success' => true,
            'data' => $note->load([
                'user:id,name,email',
                'project:id,title',
                'task:id,title',
                'versions.user:id,name',
                'comments',
                'attachments',
            ]),
        ]);
    }

    /**
     * Update an existing note with debounced autosave and optimistic concurrency check.
     */
    public function update(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.update')) {
            abort(403, 'Unauthorized to edit this note.');
        }

        $validated = $request->validate([
            'title' => 'sometimes|nullable|string|max:255',
            'content' => 'sometimes|required|string',
            'status' => ['nullable', Rule::in([Note::STATUS_DRAFT, Note::STATUS_PUBLISHED, Note::STATUS_ARCHIVED])],
            'visibility' => ['nullable', Rule::in([Note::VISIBILITY_PRIVATE, Note::VISIBILITY_TEAM, Note::VISIBILITY_PUBLIC])],
            'color' => ['nullable', 'string', 'max:30', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:50',
            'is_pinned' => 'nullable|boolean',
            'version' => 'nullable|integer',
            'summary' => 'nullable|string|max:255',
        ]);

        return DB::transaction(function () use ($note, $user, $validated) {
            $lockedNote = Note::where('id', $note->id)->lockForUpdate()->first();
            if (!$lockedNote) {
                abort(404, 'Note not found.');
            }

            // Optimistic locking / Version conflict detection
            if (isset($validated['version']) && (int) $validated['version'] < (int) $lockedNote->version) {
                return response()->json([
                    'success' => false,
                    'conflict' => true,
                    'message' => 'Version conflict detected. This note was updated by another user while you were editing.',
                    'server_version' => $lockedNote->version,
                    'server_data' => $lockedNote->fresh(['user:id,name,email', 'project:id,title', 'task:id,title']),
                ], 409);
            }

            $updateData = [];
            $contentChanged = false;
            $oldStatus = $lockedNote->status;

            if (array_key_exists('title', $validated)) {
                $updateData['title'] = $validated['title'] ? trim($validated['title']) : 'Untitled Note';
            }

            if (array_key_exists('content', $validated)) {
                $sanitized = $this->sanitizerService->sanitize($validated['content']);
                if ($sanitized !== $lockedNote->content) {
                    $contentChanged = true;
                    $updateData['content'] = $sanitized;
                }
            }

            if (isset($validated['status'])) {
                $updateData['status'] = $validated['status'];
                $updateData['is_archived'] = $validated['status'] === Note::STATUS_ARCHIVED;
            }

            if (isset($validated['visibility'])) {
                $updateData['visibility'] = $validated['visibility'];
            }

            if (isset($validated['color'])) {
                $updateData['color'] = $validated['color'] ? strtolower($validated['color']) : '#ffffff';
            }

            if (array_key_exists('tags', $validated)) {
                $updateData['tags'] = array_values(array_unique($validated['tags']));
            }

            if (array_key_exists('is_pinned', $validated)) {
                $updateData['is_pinned'] = $validated['is_pinned'];
            }

            $titleChanged = isset($updateData['title']) && $updateData['title'] !== $lockedNote->title;

            if ($contentChanged || $titleChanged) {
                $maxVersion = max((int) $lockedNote->version, (int) (NoteVersion::where('note_id', $lockedNote->id)->max('version') ?? 0));
                $newVersion = $maxVersion + 1;
                $updateData['version'] = $newVersion;

                // Save snapshot to version history
                NoteVersion::create([
                    'note_id' => $lockedNote->id,
                    'user_id' => $user->id,
                    'version' => $newVersion,
                    'title' => $updateData['title'] ?? $lockedNote->title,
                    'content' => $updateData['content'] ?? $lockedNote->content,
                    'summary' => $validated['summary'] ?? ($contentChanged ? 'Content updated' : 'Title updated'),
                ]);

                // Update mentions if content was modified
                if ($contentChanged && isset($updateData['content'])) {
                    $this->processMentions($lockedNote, $updateData['content'], $user->id, $lockedNote->project_id);
                }
            }

            $lockedNote->update($updateData);

            $action = 'notes.updated';
            if (isset($validated['status'])) {
                if ($validated['status'] === Note::STATUS_PUBLISHED && $oldStatus !== Note::STATUS_PUBLISHED) {
                    $action = 'notes.published';
                } elseif ($validated['status'] === Note::STATUS_ARCHIVED) {
                    $action = 'notes.archived';
                }
            }

            AuditLog::create([
                'user_id' => $user->id,
                'actor_id' => $user->id,
                'project_id' => $lockedNote->project_id,
                'action' => $action,
                'auditable_type' => Note::class,
                'auditable_id' => (string) $lockedNote->id,
                'resource_type' => 'Note',
                'resource_id' => (string) $lockedNote->id,
                'context_type' => $lockedNote->project_id ? 'project' : 'workspace',
                'context_id' => $lockedNote->project_id,
                'payload' => [
                    'title' => $lockedNote->title,
                    'version' => $lockedNote->version,
                    'status' => $lockedNote->status,
                ],
                'created_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Note saved successfully.',
                'data' => $lockedNote->fresh(['user:id,name,email', 'project:id,title', 'task:id,title']),
            ]);
        });
    }

    /**
     * Delete a note (Soft delete).
     */
    public function destroy(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.delete')) {
            abort(403, 'Unauthorized to delete this note.');
        }

        $noteId = $note->id;
        $projectId = $note->project_id;
        $title = $note->title;

        $note->delete();

        AuditLog::create([
            'user_id' => $user->id,
            'project_id' => $projectId,
            'action' => 'notes.deleted',
            'auditable_type' => Note::class,
            'auditable_id' => (string) $noteId,
            'payload' => ['title' => $title],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Note deleted successfully.',
        ]);
    }

    /**
     * Toggle pinned status of a note.
     */
    public function togglePin(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.pin')) {
            abort(403, 'Unauthorized.');
        }

        $note->update([
            'is_pinned' => !$note->is_pinned,
        ]);

        AuditLog::create([
            'user_id' => $user->id,
            'actor_id' => $user->id,
            'project_id' => $note->project_id,
            'action' => $note->is_pinned ? 'notes.pinned' : 'notes.unpinned',
            'auditable_type' => Note::class,
            'auditable_id' => (string) $note->id,
            'resource_type' => 'Note',
            'resource_id' => (string) $note->id,
            'context_type' => $note->project_id ? 'project' : 'workspace',
            'context_id' => $note->project_id,
            'payload' => ['title' => $note->title, 'is_pinned' => $note->is_pinned],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => $note->is_pinned ? 'Note pinned.' : 'Note unpinned.',
            'data' => $note->fresh(),
        ]);
    }

    /**
     * Convert note into a collaborative Task.
     * Preserves original note and links it to newly created task.
     */
    public function convertToTask(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.update')) {
            abort(403, 'Unauthorized to modify this note.');
        }

        // If note belongs to a project, check if user can create tasks in it
        if ($note->project_id) {
            $project = $note->project ?? Project::find($note->project_id);
            if ($project && !$this->permissionService->userHasProjectPermission($user, $project, 'tasks.create')) {
                abort(403, 'Unauthorized to create tasks in this project.');
            }
        }

        return DB::transaction(function () use ($note, $user) {
            $lockedNote = Note::where('id', $note->id)->lockForUpdate()->first();
            if (!$lockedNote) {
                abort(404, 'Note not found.');
            }

            // Check if note has already been converted to an existing task
            if ($lockedNote->task_id && Task::where('id', $lockedNote->task_id)->exists()) {
                return response()->json([
                    'success' => false,
                    'message' => 'This note has already been converted to a task.',
                ], 422);
            }

            $taskTitle = $lockedNote->title && $lockedNote->title !== 'Untitled Note'
                ? $lockedNote->title
                : Str::limit(strip_tags($lockedNote->content), 60);

            $task = Task::create([
                'user_id' => $user->id,
                'project_id' => $lockedNote->project_id,
                'title' => $taskTitle,
                'description' => $lockedNote->content,
                'status' => 'todo',
                'priority' => 'medium',
                'due_date' => now()->addDays(3),
            ]);

            // Link note to created task
            $lockedNote->task_id = $task->id;
            $lockedNote->context_type = Note::CONTEXT_TASK;
            $lockedNote->context_id = $task->id;

            $maxVersion = max((int) $lockedNote->version, (int) (NoteVersion::where('note_id', $lockedNote->id)->max('version') ?? 0));
            $newVersion = $maxVersion + 1;
            $lockedNote->version = $newVersion;
            $lockedNote->save();

            // Record version note
            NoteVersion::create([
                'note_id' => $lockedNote->id,
                'user_id' => $user->id,
                'version' => $newVersion,
                'title' => $lockedNote->title,
                'content' => $lockedNote->content,
                'summary' => "Note converted to Task #{$task->id}",
            ]);

            AuditLog::create([
                'user_id' => $user->id,
                'actor_id' => $user->id,
                'project_id' => $lockedNote->project_id,
                'action' => 'notes.converted_to_task',
                'auditable_type' => Task::class,
                'auditable_id' => (string) $task->id,
                'resource_type' => 'Task',
                'resource_id' => (string) $task->id,
                'context_type' => $lockedNote->project_id ? 'project' : 'workspace',
                'context_id' => $lockedNote->project_id,
                'payload' => [
                    'note_id' => $lockedNote->id,
                    'task_title' => $task->title,
                ],
                'created_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Note converted to task successfully.',
                'data' => [
                    'task' => $task->load(['project', 'category']),
                    'note' => $lockedNote->fresh(),
                ],
            ], 201);
        });
    }

    /**
     * Restore note to a previous version snapshot.
     */
    public function restoreVersion(Request $request, Note $note, NoteVersion $version)
    {
        $user = $request->user();

        if ((int)$version->note_id !== (int)$note->id) {
            abort(404, 'Version not found on this note.');
        }

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.update')) {
            abort(403, 'Unauthorized.');
        }

        return DB::transaction(function () use ($note, $version, $user) {
            $lockedNote = Note::where('id', $note->id)->lockForUpdate()->first();
            if (!$lockedNote) {
                abort(404, 'Note not found.');
            }

            $maxVersion = max((int) $lockedNote->version, (int) (NoteVersion::where('note_id', $lockedNote->id)->max('version') ?? 0));
            $newVerNum = $maxVersion + 1;

            NoteVersion::create([
                'note_id' => $lockedNote->id,
                'user_id' => $user->id,
                'version' => $newVerNum,
                'title' => $version->title,
                'content' => $version->content,
                'summary' => "Restored from version {$version->version}",
            ]);

            $lockedNote->update([
                'title' => $version->title,
                'content' => $version->content,
                'version' => $newVerNum,
            ]);

            AuditLog::create([
                'user_id' => $user->id,
                'actor_id' => $user->id,
                'project_id' => $lockedNote->project_id,
                'action' => 'notes.version_restored',
                'auditable_type' => Note::class,
                'auditable_id' => (string) $lockedNote->id,
                'resource_type' => 'Note',
                'resource_id' => (string) $lockedNote->id,
                'context_type' => $lockedNote->project_id ? 'project' : 'workspace',
                'context_id' => $lockedNote->project_id,
                'payload' => [
                    'restored_from_version' => $version->version,
                    'new_version' => $newVerNum,
                ],
                'created_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => "Note restored to version {$version->version} successfully.",
                'data' => $lockedNote->fresh(['versions.user:id,name']),
            ]);
        });
    }

    /**
     * Add a comment to a note.
     */
    public function addComment(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.update')) {
            abort(403, 'Unauthorized to modify this note.');
        }

        $validated = $request->validate([
            'content' => 'required|string|max:2000',
            'parent_id' => 'nullable|integer',
        ]);

        if (!empty($validated['parent_id'])) {
            $parentComment = NoteComment::where('id', $validated['parent_id'])
                ->where('note_id', $note->id)
                ->first();

            if (!$parentComment) {
                return response()->json([
                    'success' => false,
                    'message' => 'Parent comment is invalid or does not belong to this note.',
                ], 422);
            }
        }

        $sanitized = $this->sanitizerService->sanitize($validated['content']);

        $comment = NoteComment::create([
            'note_id' => $note->id,
            'user_id' => $user->id,
            'parent_id' => $validated['parent_id'] ?? null,
            'content' => $sanitized,
        ]);

        // Process mentions in comment
        $this->processMentions($comment, $sanitized, $user->id, $note->project_id);

        // Notify note owner about new comment
        $this->notificationService->notifyNoteCommented($user, $note, Str::limit(strip_tags($sanitized), 100));

        return response()->json([
            'success' => true,
            'message' => 'Comment added successfully.',
            'data' => $comment->load('user:id,name,email'),
        ], 201);
    }

    /**
     * Delete a comment on a note.
     */
    public function deleteComment(Request $request, Note $note, NoteComment $comment)
    {
        $user = $request->user();

        if ((int)$comment->note_id !== (int)$note->id) {
            abort(404, 'Comment not found on this note.');
        }

        // Only comment author OR note owner OR project admin can delete comment
        $canDelete = (int)$comment->user_id === (int)$user->id || (int)$note->user_id === (int)$user->id;
        if (!$canDelete && $note->project_id) {
            $canDelete = $this->permissionService->userHasProjectPermission($user, $note->project, 'notes.delete');
        }

        if (!$canDelete) {
            abort(403, 'Unauthorized to delete this comment.');
        }

        // Tombstone if comment has replies to preserve thread hierarchy
        if ($comment->replies()->exists()) {
            $comment->update([
                'content' => '[This comment has been deleted by the author or moderator]',
            ]);
        } else {
            $comment->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Comment deleted successfully.',
        ]);
    }

    /**
     * Upload an attachment to a note.
     */
    public function uploadAttachment(Request $request, Note $note)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.update')) {
            abort(403, 'Unauthorized.');
        }

        $request->validate([
            'file' => [
                'required',
                'file',
                'max:10240', // 10MB max
                'mimes:jpg,jpeg,png,gif,webp,svg,pdf,doc,docx,xls,xlsx,ppt,pptx,txt,csv,md,zip',
            ],
        ]);

        $file = $request->file('file');
        $originalName = $file->getClientOriginalName();
        $fileSize = $file->getSize();
        $fileType = $file->getClientMimeType() ?: $file->getMimeType();
        $extension = strtolower($file->getClientOriginalExtension());

        // Sanitize original filename (keep alphanumeric, dots, dashes, underscores)
        $cleanBase = preg_replace('/[^a-zA-Z0-9_\-\.]/', '_', pathinfo($originalName, PATHINFO_FILENAME));
        $sanitizedFileName = Str::limit($cleanBase, 80, '') . ($extension ? ".{$extension}" : '');

        // Store securely on local disk using unique uuid
        $storedName = (string) Str::uuid() . ($extension ? ".{$extension}" : '');
        $path = $file->storeAs("note_attachments/{$note->id}", $storedName, 'local');

        $attachment = NoteAttachment::create([
            'note_id' => $note->id,
            'user_id' => $user->id,
            'file_name' => $sanitizedFileName,
            'file_path' => $path,
            'file_size' => $fileSize,
            'file_type' => $fileType,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Attachment uploaded successfully.',
            'data' => $attachment,
        ], 201);
    }

    /**
     * Download a protected attachment from a note.
     */
    public function downloadAttachment(Request $request, Note $note, NoteAttachment $attachment)
    {
        $user = $request->user();

        if ((int)$attachment->note_id !== (int)$note->id) {
            abort(404, 'Attachment not found on this note.');
        }

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.view')) {
            abort(403, 'Unauthorized to view or download this attachment.');
        }

        // Check local disk first (secure storage)
        if (Storage::disk('local')->exists($attachment->file_path)) {
            return Storage::disk('local')->download($attachment->file_path, $attachment->file_name);
        }

        // Fallback for legacy public disk files
        $relativePublic = str_replace('/storage/', '', $attachment->file_path);
        if (Storage::disk('public')->exists($relativePublic)) {
            return Storage::disk('public')->download($relativePublic, $attachment->file_name);
        }

        abort(404, 'Attachment file not found on server storage.');
    }

    /**
     * Delete an attachment from a note.
     */
    public function deleteAttachment(Request $request, Note $note, NoteAttachment $attachment)
    {
        $user = $request->user();

        if ((int)$attachment->note_id !== (int)$note->id) {
            abort(404, 'Attachment not found.');
        }

        if (!$this->permissionService->userHasNotePermission($user, $note, 'notes.update')) {
            abort(403, 'Unauthorized.');
        }

        // Delete physical file from local disk
        if (Storage::disk('local')->exists($attachment->file_path)) {
            Storage::disk('local')->delete($attachment->file_path);
        }

        // Also clean up from public disk if legacy
        $relativePublic = str_replace('/storage/', '', $attachment->file_path);
        if (Storage::disk('public')->exists($relativePublic)) {
            Storage::disk('public')->delete($relativePublic);
        }

        $attachment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Attachment deleted successfully.',
        ]);
    }

    /**
     * Build base query for notes accessible to user respecting permissions and visibility.
     */
    private function getBaseAccessibleNotesQuery(User $user)
    {
        $userId = $user->id;
        $accessibleProjectIds = $this->permissionService->getUserProjectsWithPermission($user, 'notes.view');

        $teammateUserIds = DB::table('project_members')
            ->whereIn('project_id', function ($query) use ($userId) {
                $query->select('project_id')
                    ->from('project_members')
                    ->where('user_id', $userId);
            })
            ->pluck('user_id')
            ->unique()
            ->all();

        $ownerTeammates = DB::table('projects')
            ->whereIn('id', function ($query) use ($userId) {
                $query->select('project_id')
                    ->from('project_members')
                    ->where('user_id', $userId);
            })
            ->pluck('user_id')
            ->all();

        $myProjectMembers = DB::table('project_members')
            ->whereIn('project_id', function ($query) use ($userId) {
                $query->select('id')
                    ->from('projects')
                    ->where('user_id', $userId);
            })
            ->pluck('user_id')
            ->all();

        $allTeammates = array_unique(array_merge($teammateUserIds, $ownerTeammates, $myProjectMembers, [$userId]));

        return Note::where(function ($q) use ($userId, $accessibleProjectIds, $allTeammates) {
            // 1. Notes authored by current user
            $q->where(function ($authored) use ($userId, $accessibleProjectIds) {
                $authored->where('user_id', $userId)
                    ->where(function ($sub) use ($accessibleProjectIds) {
                        $sub->whereNull('project_id')
                            ->orWhereIn('project_id', $accessibleProjectIds);
                    });
            })
            // 2. Project notes authored by other users (excluding unpublished drafts)
            ->orWhere(function ($projNotes) use ($userId, $accessibleProjectIds) {
                $projNotes->where('user_id', '!=', $userId)
                    ->where('status', '!=', Note::STATUS_DRAFT)
                    ->whereNotNull('project_id')
                    ->whereIn('project_id', $accessibleProjectIds)
                    ->whereIn('visibility', [Note::VISIBILITY_TEAM, Note::VISIBILITY_PUBLIC]);
            })
            // 3. Task notes on personal tasks authored by other users where user is assignee (excluding unpublished drafts)
            ->orWhere(function ($taskNotes) use ($userId) {
                $taskNotes->where('user_id', '!=', $userId)
                    ->where('status', '!=', Note::STATUS_DRAFT)
                    ->whereNull('project_id')
                    ->whereNotNull('task_id')
                    ->whereHas('task', function ($tq) use ($userId) {
                        $tq->where('assigned_to', $userId);
                    })
                    ->whereIn('visibility', [Note::VISIBILITY_TEAM, Note::VISIBILITY_PUBLIC]);
            })
            // 4. Workspace notes authored by other users (excluding unpublished drafts)
            ->orWhere(function ($wsNotes) use ($userId, $allTeammates) {
                $wsNotes->where('user_id', '!=', $userId)
                    ->where('status', '!=', Note::STATUS_DRAFT)
                    ->whereNull('project_id')
                    ->whereNull('task_id')
                    ->where(function ($v) use ($allTeammates) {
                        $v->where('visibility', Note::VISIBILITY_PUBLIC)
                          ->orWhere(function ($team) use ($allTeammates) {
                              $team->where('visibility', Note::VISIBILITY_TEAM)
                                   ->whereIn('user_id', $allTeammates);
                          });
                    });
            });
        });
    }

    /**
     * Internal helper to record mentions for @user or @role in note/comment content.
     */
    private function processMentions($mentionable, string $content, int $mentionerId, ?int $projectId): void
    {
        $mentioner = User::find($mentionerId);
        if (!$mentioner) return;

        $contextType = $mentionable instanceof NoteComment ? 'comment' : 'note';
        $contextTitle = $mentionable instanceof NoteComment
            ? ($mentionable->note?->title ?? 'Note Comment')
            : ($mentionable->title ?? 'Note');

        $this->mentionService->processMentions(
            $mentioner,
            $mentionable,
            $content,
            $contextType,
            $mentionable->id,
            $contextTitle,
            $projectId
        );
    }
}
