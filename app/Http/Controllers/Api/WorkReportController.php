<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Project;
use App\Models\ReportReview;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkReport;
use App\Services\ContentSanitizerService;
use App\Services\MentionService;
use App\Services\NotificationService;
use App\Services\PdfReportService;
use App\Services\PermissionService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkReportController extends Controller
{
    public function __construct(
        protected PermissionService $permissionService,
        protected ContentSanitizerService $sanitizer,
        protected MentionService $mentionService,
        protected NotificationService $notificationService,
        protected PdfReportService $pdfService
    ) {}

    /**
     * Display a listing of reports with multifaceted filtering, sorting, and pagination.
     */
    protected function buildAccessibleReportsQuery(Request $request, $user, bool $forceQueue = false)
    {
        $query = WorkReport::with([
            'user:id,name,email,avatar',
            'reviewer:id,name,email,avatar',
            'project:id,title',
            'task:id,title,status',
            'reviews.reviewer:id,name,email,avatar',
        ]);

        if ($forceQueue || $request->boolean('queue') || $request->input('queue') === 'pending') {
            $reviewableProjectIds = $this->permissionService->getUserProjectsWithPermission($user, 'reports.review');
            $approvableProjectIds = $this->permissionService->getUserProjectsWithPermission($user, 'reports.approve');
            $canReviewProjectIds = array_values(array_unique(array_merge($reviewableProjectIds, $approvableProjectIds)));

            $query->whereIn('status', [WorkReport::STATUS_SUBMITTED, WorkReport::STATUS_IN_REVIEW])
                ->where('user_id', '!=', $user->id) // Author cannot review own report
                ->where(function ($q) use ($user, $canReviewProjectIds) {
                    if (!empty($canReviewProjectIds)) {
                        $q->whereIn('project_id', $canReviewProjectIds);
                    } else {
                        $q->whereRaw('1 = 0');
                    }
                    // Or workspace reports where user is explicitly the designated reviewer
                    $q->orWhere(function ($ws) use ($user) {
                        $ws->whereNull('project_id')->where('reviewer_id', $user->id);
                    });
                });
        } else {
            // General visibility: Author can see own reports, assigned reviewer, project members with 'reports.view'
            $viewableProjectIds = $this->permissionService->getUserProjectsWithPermission($user, 'reports.view');

            $query->where(function ($q) use ($user, $viewableProjectIds) {
                // 1. Authored by user or assigned reviewer
                $q->where('user_id', $user->id)
                  ->orWhere('reviewer_id', $user->id);

                // 2. Project reports in projects where user has 'reports.view' (non-drafts)
                if (!empty($viewableProjectIds)) {
                    $q->orWhere(function ($projSub) use ($viewableProjectIds) {
                        $projSub->whereIn('project_id', $viewableProjectIds)
                                ->where('status', '!=', WorkReport::STATUS_DRAFT);
                    });
                }
            });
        }

        return $query;
    }

    protected function applyCommonFilters($query, Request $request, $user): void
    {
        // Filter: Context
        if ($context = $request->input('context')) {
            if ($context === 'workspace') {
                $query->whereNull('project_id')->whereNull('task_id');
            } elseif ($context === 'project') {
                $query->whereNotNull('project_id')->whereNull('task_id');
            } elseif ($context === 'task') {
                $query->whereNotNull('task_id');
            }
        }

        // Filter: Project ID (with strict authorization check)
        if ($projectId = $request->input('project_id')) {
            if ($projectId !== 'all') {
                $project = Project::find($projectId);
                if (!$project || !$this->permissionService->userHasProjectPermission($user, $project, 'reports.view')) {
                    abort(403, 'Unauthorized to view reports in this project.');
                }
                $query->where('project_id', $projectId);
            }
        }

        // Filter: Task ID
        if ($taskId = $request->input('task_id')) {
            $query->where('task_id', $taskId);
        }

        // Filter: Status
        if ($status = $request->input('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        // Filter: Report Type
        if ($type = $request->input('type')) {
            if ($type !== 'all') {
                $query->where('type', $type);
            }
        }

        // Filter: Author ID
        if ($authorId = $request->input('author_id')) {
            $query->where('user_id', $authorId);
        }

        // Filter: Period / Date range
        $period = $request->input('period');
        $startDate = $request->input('start_date');
        $endDate = $request->input('end_date');

        if ($period && $period !== 'all' && $period !== 'custom' && !$startDate && !$endDate) {
            if ($period === 'today') {
                $startDate = now()->startOfDay()->toDateString();
                $endDate = now()->endOfDay()->toDateString();
            } elseif ($period === 'this_week') {
                $startDate = now()->startOfWeek()->toDateString();
                $endDate = now()->endOfWeek()->toDateString();
            } elseif ($period === '30_days') {
                $startDate = now()->subDays(29)->startOfDay()->toDateString();
                $endDate = now()->endOfDay()->toDateString();
            }
        }

        if ($startDate) {
            $query->whereDate('created_at', '>=', $startDate);
        }
        if ($endDate) {
            $query->whereDate('created_at', '<=', $endDate);
        }

        // Search: Title, content, summary
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhere('content', 'like', "%{$search}%")
                  ->orWhere('summary', 'like', "%{$search}%");
            });
        }
    }

    protected function computeReportMetrics(Request $request, $user): array
    {
        $baseQuery = $this->buildAccessibleReportsQuery($request, $user, false);
        $this->applyCommonFilters($baseQuery, $request, $user);
        $allReportsForCounts = $baseQuery->get(['id', 'status']);

        $queueQuery = $this->buildAccessibleReportsQuery($request, $user, true);
        $this->applyCommonFilters($queueQuery, $request, $user);

        return [
            'total' => $allReportsForCounts->count(),
            'draft' => $allReportsForCounts->where('status', WorkReport::STATUS_DRAFT)->count(),
            'submitted' => $allReportsForCounts->where('status', WorkReport::STATUS_SUBMITTED)->count(),
            'in_review' => $allReportsForCounts->where('status', WorkReport::STATUS_IN_REVIEW)->count(),
            'revision_requested' => $allReportsForCounts->where('status', WorkReport::STATUS_REVISION_REQUESTED)->count(),
            'approved' => $allReportsForCounts->where('status', WorkReport::STATUS_APPROVED)->count(),
            'rejected' => $allReportsForCounts->where('status', WorkReport::STATUS_REJECTED)->count(),
            'review_queue' => $queueQuery->count(),
        ];
    }

    public function index(Request $request)
    {
        $request->validate([
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
        ]);

        $user = $request->user();
        $query = $this->buildAccessibleReportsQuery($request, $user);
        $this->applyCommonFilters($query, $request, $user);

        // Sorting
        $sortBy = $request->input('sort_by', 'created_at');
        $sortDir = strtolower($request->input('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';
        if (in_array($sortBy, ['created_at', 'submitted_at', 'reviewed_at', 'title', 'status', 'version'])) {
            $query->orderBy($sortBy, $sortDir);
        } else {
            $query->orderBy('created_at', 'desc');
        }

        $metrics = $this->computeReportMetrics($request, $user);

        $perPage = min((int) $request->input('per_page', 15), 50);
        $reports = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $reports->items(),
            'meta' => [
                'current_page' => $reports->currentPage(),
                'last_page' => $reports->lastPage(),
                'per_page' => $reports->perPage(),
                'total' => $reports->total(),
                'metrics' => $metrics,
            ],
        ]);
    }

    public function summary(Request $request)
    {
        $request->validate([
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
        ]);

        $metrics = $this->computeReportMetrics($request, $request->user());

        return response()->json([
            'success' => true,
            'data' => $metrics,
        ]);
    }

    public function exportCsv(Request $request)
    {
        $request->validate([
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
        ]);

        $user = $request->user();
        $query = $this->buildAccessibleReportsQuery($request, $user);
        $this->applyCommonFilters($query, $request, $user);
        $reports = $query->orderBy('created_at', 'desc')->get();

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="reports-export.csv"',
        ];

        return response()->streamDownload(function () use ($reports) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'ID',
                'Title',
                'Type',
                'Status',
                'Project',
                'Task',
                'Author',
                'Reviewer',
                'Version',
                'Created At',
                'Submitted At',
                'Reviewed At',
            ]);

            foreach ($reports as $report) {
                fputcsv($handle, [
                    $report->id,
                    $report->title,
                    $report->type,
                    $report->status,
                    $report->project?->title ?? 'Workspace',
                    $report->task?->title ?? '',
                    $report->user?->name ?? '',
                    $report->reviewer?->name ?? '',
                    $report->version ?? 1,
                    $report->created_at?->toIso8601String() ?? '',
                    $report->submitted_at?->toIso8601String() ?? '',
                    $report->reviewed_at?->toIso8601String() ?? '',
                ]);
            }

            fclose($handle);
        }, 'reports-export.csv', $headers);
    }

    /**
     * Store a newly created report.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'summary' => 'nullable|string',
            'type' => 'nullable|string|max:50',
            'context_type' => 'nullable|in:workspace,project,task',
            'project_id' => 'nullable|exists:projects,id',
            'task_id' => 'nullable|exists:tasks,id',
            'reviewer_id' => 'nullable|exists:users,id',
            'metrics' => 'nullable|array',
            'status' => 'nullable|in:draft,submitted',
        ]);

        $user = $request->user();
        $projectId = $validated['project_id'] ?? null;
        $taskId = $validated['task_id'] ?? null;
        $contextType = $validated['context_type'] ?? (
            !empty($taskId) ? WorkReport::CONTEXT_TASK : (
                !empty($projectId) ? WorkReport::CONTEXT_PROJECT : WorkReport::CONTEXT_WORKSPACE
            )
        );

        // Strict Context Validation
        if ($contextType === WorkReport::CONTEXT_WORKSPACE) {
            if ($projectId !== null || $taskId !== null) {
                return response()->json([
                    'success' => false,
                    'message' => 'Workspace reports cannot be linked to a project_id or task_id.',
                ], 422);
            }
        } elseif ($contextType === WorkReport::CONTEXT_PROJECT) {
            if (!$projectId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Project reports require a project_id.',
                ], 422);
            }
            if ($taskId !== null) {
                return response()->json([
                    'success' => false,
                    'message' => 'Project reports cannot specify a task_id (use task context instead).',
                ], 422);
            }
        } elseif ($contextType === WorkReport::CONTEXT_TASK) {
            if (!$taskId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task reports require a task_id.',
                ], 422);
            }
            $task = Task::find($taskId);
            if (!$task) {
                return response()->json(['success' => false, 'message' => 'Task not found.'], 404);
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

                // For personal task: author must be creator or assignee
                if ($task->user_id !== $user->id && $task->assigned_to !== $user->id) {
                    return response()->json([
                        'success' => false,
                        'message' => 'You are not authorized to create a report for this personal task.',
                    ], 403);
                }
            }
        }

        // Prevent duplicate active report submission for the same task by the same author
        if ($contextType === WorkReport::CONTEXT_TASK && $taskId && ($validated['status'] ?? 'draft') === WorkReport::STATUS_SUBMITTED) {
            $duplicateActive = WorkReport::where('user_id', $user->id)
                ->where('task_id', $taskId)
                ->whereIn('status', [WorkReport::STATUS_SUBMITTED, WorkReport::STATUS_IN_REVIEW, WorkReport::STATUS_APPROVED])
                ->exists();
            if ($duplicateActive) {
                return response()->json([
                    'success' => false,
                    'message' => 'An active or approved report already exists for this task.',
                ], 422);
            }
        }

        // Reviewer Eligibility Validation
        if (!empty($validated['reviewer_id'])) {
            $reviewerError = $this->permissionService->validateReviewerEligibility(
                $user,
                (int) $validated['reviewer_id'],
                $projectId,
                $contextType
            );
            if ($reviewerError) {
                return response()->json([
                    'success' => false,
                    'message' => $reviewerError,
                ], 422);
            }
        }

        // Authorization check
        if ($projectId) {
            $project = Project::find($projectId);
            if (!$project || !$this->permissionService->userHasProjectPermission($user, $project, 'reports.submit')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized to submit reports in this project.',
                ], 403);
            }
        }

        $cleanContent = $this->sanitizer->sanitize($validated['content']);
        $initialStatus = $validated['status'] ?? WorkReport::STATUS_SUBMITTED;
        $submittedAt = $initialStatus === WorkReport::STATUS_SUBMITTED ? Carbon::now() : null;

        $report = DB::transaction(function () use ($user, $validated, $projectId, $taskId, $contextType, $cleanContent, $initialStatus, $submittedAt) {
            $report = WorkReport::create([
                'user_id' => $user->id,
                'project_id' => $projectId,
                'task_id' => $taskId,
                'reviewer_id' => $validated['reviewer_id'] ?? null,
                'type' => $validated['type'] ?? WorkReport::TYPE_PROGRESS_REPORT,
                'context_type' => $contextType,
                'version' => 1,
                'title' => trim($validated['title']),
                'summary' => $validated['summary'] ?? null,
                'content' => $cleanContent,
                'status' => $initialStatus,
                'submitted_at' => $submittedAt,
                'metrics' => $validated['metrics'] ?? null,
            ]);

            // Mentions
            $this->mentionService->processMentions(
                $user,
                $report,
                $cleanContent,
                'report',
                $report->id,
                $report->title,
                $projectId
            );

            // Audit Log
            AuditLog::log(
                $user->id,
                $initialStatus === WorkReport::STATUS_SUBMITTED ? 'report.submitted' : 'report.draft_created',
                "Report '{$report->title}' created with status {$initialStatus}.",
                $projectId,
                ['report_id' => $report->id, 'context' => $contextType, 'type' => $report->type]
            );

            // Notify reviewer if submitted and reviewer assigned
            if ($initialStatus === WorkReport::STATUS_SUBMITTED && !empty($report->reviewer_id)) {
                $reviewer = User::find($report->reviewer_id);
                if ($reviewer) {
                    $this->notificationService->notifyReportSubmitted($user, $reviewer, $report);
                }
            }

            return $report;
        });

        return response()->json([
            'success' => true,
            'message' => $initialStatus === WorkReport::STATUS_DRAFT ? 'Report draft saved successfully.' : 'Report submitted for review.',
            'data' => $report->load(['user:id,name,email', 'reviewer:id,name,email', 'project:id,title', 'task:id,title,status']),
        ], 201);
    }

    /**
     * Display the specified report details and review history.
     */
    public function show(Request $request, WorkReport $report)
    {
        $user = $request->user();

        if (!$this->permissionService->userHasReportPermission($user, $report, 'reports.view')) {
            return response()->json([
                'success' => false,
                'message' => 'You do not have permission to view this report.',
            ], 403);
        }

        $report->load([
            'user:id,name,email,avatar',
            'reviewer:id,name,email,avatar',
            'project:id,title,user_id',
            'task:id,title,status,requires_report',
            'reviews.reviewer:id,name,email,avatar',
            'mentions.mentionedUser:id,name,email,avatar',
            'mentions.mentionedRole:id,name,color',
        ]);

        $canReview = (int) $report->user_id !== (int) $user->id
            && $this->permissionService->userHasReportPermission($user, $report, 'reports.review');
        $canApprove = (int) $report->user_id !== (int) $user->id
            && $this->permissionService->userHasReportPermission($user, $report, 'reports.approve');

        $data = $report->toArray();
        $data['can_review'] = $canReview || $canApprove;
        $data['can_approve'] = $canApprove;

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    /**
     * Update an existing report (draft or revision).
     */
    public function update(Request $request, WorkReport $report)
    {
        $user = $request->user();

        // RULE: Only draft and revision_requested reports can be edited by the author
        if (!in_array($report->status, [WorkReport::STATUS_DRAFT, WorkReport::STATUS_REVISION_REQUESTED], true)) {
            $msg = $report->status === WorkReport::STATUS_APPROVED
                ? 'Approved reports cannot be modified.'
                : ($report->status === WorkReport::STATUS_IN_REVIEW
                    ? 'This report is currently under review and cannot be edited right now.'
                    : 'Only draft or revision-requested reports can be edited.');
            return response()->json([
                'success' => false,
                'message' => $msg,
            ], 422);
        }

        // Only author can edit report content
        if ($report->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Only the author can edit this report\'s content.',
            ], 403);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'content' => 'sometimes|required|string',
            'summary' => 'nullable|string',
            'type' => 'nullable|string|max:50',
            'reviewer_id' => 'nullable|exists:users,id',
            'metrics' => 'nullable|array',
            'status' => 'nullable|in:draft,submitted',
            'version' => 'nullable|integer',
        ]);

        // Reviewer re-validation if updated
        if (array_key_exists('reviewer_id', $validated)) {
            $reviewerError = $this->permissionService->validateReviewerEligibility(
                $user,
                $validated['reviewer_id'] ? (int) $validated['reviewer_id'] : null,
                $report->project_id,
                $report->context_type
            );
            if ($reviewerError) {
                return response()->json([
                    'success' => false,
                    'message' => $reviewerError,
                ], 422);
            }
        }

        return DB::transaction(function () use ($request, $report, $validated, $user) {
            $locked = WorkReport::where('id', $report->id)->lockForUpdate()->first();

            if (!in_array($locked->status, [WorkReport::STATUS_DRAFT, WorkReport::STATUS_REVISION_REQUESTED], true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'This report can no longer be edited in its current status.',
                ], 409);
            }

            if (isset($validated['status']) && $validated['status'] === WorkReport::STATUS_SUBMITTED && $locked->status === WorkReport::STATUS_DRAFT) {
                $validated['submitted_at'] = Carbon::now();
            } else {
                unset($validated['status']);
            }

            // Optimistic concurrency check
            if (isset($validated['version']) && (int) $validated['version'] < (int) $locked->version) {
                return response()->json([
                    'success' => false,
                    'conflict' => true,
                    'message' => 'Version conflict detected. This report was updated in another session.',
                    'server_version' => $locked->version,
                    'server_data' => $locked->fresh(['user:id,name,email', 'reviewer:id,name,email']),
                ], 409);
            }

            $oldReviewerId = $locked->reviewer_id;

            if (isset($validated['content'])) {
                $validated['content'] = $this->sanitizer->sanitize($validated['content']);
                $this->mentionService->processMentions(
                    $user,
                    $locked,
                    $validated['content'],
                    'report',
                    $locked->id,
                    $validated['title'] ?? $locked->title,
                    $locked->project_id
                );
            }

            $locked->update($validated);

            if (array_key_exists('reviewer_id', $validated) && $validated['reviewer_id'] !== $oldReviewerId) {
                AuditLog::log(
                    $user->id,
                    'report.reviewer_changed',
                    "Reviewer for report '{$locked->title}' changed from #{$oldReviewerId} to #{$locked->reviewer_id}.",
                    $locked->project_id,
                    ['report_id' => $locked->id, 'old_reviewer_id' => $oldReviewerId, 'new_reviewer_id' => $locked->reviewer_id]
                );
            } else {
                AuditLog::log(
                    $user->id,
                    'report.updated',
                    "Report '{$locked->title}' updated.",
                    $locked->project_id,
                    ['report_id' => $locked->id, 'version' => $locked->version]
                );
            }

            return response()->json([
                'success' => true,
                'message' => 'Report updated successfully.',
                'data' => $locked->fresh(['user:id,name,email', 'reviewer:id,name,email', 'project:id,title', 'task:id,title,status']),
            ]);
        });
    }

    /**
     * Submit a draft report for review.
     */
    public function submit(Request $request, WorkReport $report)
    {
        $user = $request->user();

        if ($report->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Only the author can submit this report.',
            ], 403);
        }

        if ($report->status !== WorkReport::STATUS_DRAFT) {
            return response()->json([
                'success' => false,
                'message' => 'Only draft reports can be submitted for review.',
            ], 422);
        }

        return DB::transaction(function () use ($report, $user) {
            $locked = WorkReport::where('id', $report->id)->lockForUpdate()->first();

            if ($locked->status !== WorkReport::STATUS_DRAFT) {
                return response()->json([
                    'success' => false,
                    'message' => 'This report has already been submitted.',
                ], 409);
            }

            $locked->update([
                'status' => WorkReport::STATUS_SUBMITTED,
                'submitted_at' => Carbon::now(),
            ]);

            AuditLog::log(
                $user->id,
                'report.submitted',
                "Report '{$locked->title}' has been submitted for review.",
                $locked->project_id,
                ['report_id' => $locked->id]
            );

            if (!empty($locked->reviewer_id)) {
                $reviewer = User::find($locked->reviewer_id);
                if ($reviewer) {
                    $this->notificationService->notifyReportSubmitted($user, $reviewer, $locked);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Report submitted for review.',
                'data' => $locked->fresh(['user:id,name,email', 'reviewer:id,name,email', 'project:id,title', 'task:id,title,status']),
            ]);
        });
    }

    /**
     * Start reviewing a submitted report.
     */
    public function startReview(Request $request, WorkReport $report)
    {
        $user = $request->user();

        // Review Rule: Author CANNOT review own report
        if ($report->user_id === $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Author cannot review their own report.',
            ], 403);
        }

        if (!$this->permissionService->userHasReportPermission($user, $report, 'reports.review')) {
            return response()->json([
                'success' => false,
                'message' => 'You do not have permission to review this report.',
            ], 403);
        }

        if ($report->status !== WorkReport::STATUS_SUBMITTED) {
            return response()->json([
                'success' => false,
                'message' => 'Only submitted reports can transition to in_review.',
            ], 422);
        }

        return DB::transaction(function () use ($report, $user) {
            // Lock report row to prevent concurrency races
            $locked = WorkReport::where('id', $report->id)->lockForUpdate()->first();

            // Re-check status inside lock to catch race condition
            if ($locked->status !== WorkReport::STATUS_SUBMITTED) {
                return response()->json([
                    'success' => false,
                    'message' => 'This report has already been processed or is being reviewed by another reviewer.',
                ], 409);
            }

            $locked->update([
                'status' => WorkReport::STATUS_IN_REVIEW,
                'reviewer_id' => $user->id,
            ]);

            AuditLog::log(
                $user->id,
                'report.in_review',
                "Report '{$locked->title}' is now under review by {$user->name}.",
                $locked->project_id,
                ['report_id' => $locked->id]
            );

            return response()->json([
                'success' => true,
                'message' => 'Report review started.',
                'data' => $locked->fresh(['user:id,name,email', 'reviewer:id,name,email', 'project:id,title', 'task:id,title,status', 'reviews.reviewer:id,name,email']),
            ]);
        });
    }

    /**
     * Request revisions on a submitted or in-review report.
     */
    public function requestRevision(Request $request, WorkReport $report)
    {
        return $this->applyReviewDecision($request, $report, [
            'status' => WorkReport::STATUS_REVISION_REQUESTED,
            'permissions' => ['reports.request_revision'],
            'own_message' => 'Author cannot request revisions on their own report.',
            'perm_message' => 'You do not have permission to request revisions on this report.',
            'invalid_status_message' => 'Revisions can only be requested for submitted or in-review reports.',
            'feedback_rules' => 'required|string|min:3|max:2000',
            'default_feedback' => '',
            'audit_action' => 'report.revision_requested',
            'audit_message' => fn ($locked, $feedback) => "Revision requested for report '{$locked->title}': {$feedback}",
            'notify' => fn ($user, $author, $locked, $feedback) => $this->notificationService->notifyRevisionRequested($user, $author, $locked, $feedback),
            'response_message' => 'Revision request sent to the author.',
        ]);
    }

    /**
     * Resubmit a revised report.
     */
    public function resubmit(Request $request, WorkReport $report)
    {
        $user = $request->user();

        if ($report->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Only the author can resubmit a revised report.',
            ], 403);
        }

        if ($report->status !== WorkReport::STATUS_REVISION_REQUESTED) {
            return response()->json([
                'success' => false,
                'message' => 'Only reports with revision_requested status can be resubmitted.',
            ], 422);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'content' => 'sometimes|required|string',
            'summary' => 'nullable|string', // Revision notes explaining changes
            'metrics' => 'nullable|array',
        ]);

        return DB::transaction(function () use ($report, $user, $validated) {
            $locked = WorkReport::where('id', $report->id)->lockForUpdate()->first();

            if ($locked->status !== WorkReport::STATUS_REVISION_REQUESTED) {
                return response()->json([
                    'success' => false,
                    'message' => 'This report has already been resubmitted.',
                ], 409);
            }

            $updateData = [
                'status' => WorkReport::STATUS_SUBMITTED,
                'version' => $locked->version + 1, // Increment version
                'submitted_at' => Carbon::now(),
            ];

            if (isset($validated['title'])) {
                $updateData['title'] = trim($validated['title']);
            }
            if (isset($validated['summary'])) {
                $updateData['summary'] = trim($validated['summary']);
            }
            if (isset($validated['metrics'])) {
                $updateData['metrics'] = $validated['metrics'];
            }
            if (isset($validated['content'])) {
                $cleanContent = $this->sanitizer->sanitize($validated['content']);
                $updateData['content'] = $cleanContent;
                $this->mentionService->processMentions(
                    $user,
                    $locked,
                    $cleanContent,
                    'report',
                    $locked->id,
                    $updateData['title'] ?? $locked->title,
                    $locked->project_id
                );
            }

            $locked->update($updateData);

            AuditLog::log(
                $user->id,
                'report.resubmitted',
                "Report '{$locked->title}' version {$locked->version} resubmitted.",
                $locked->project_id,
                ['report_id' => $locked->id, 'version' => $locked->version]
            );

            // Notify reviewer via NotificationService
            if (!empty($locked->reviewer_id)) {
                $reviewer = User::find($locked->reviewer_id);
                if ($reviewer) {
                    $this->notificationService->notifyReportSubmitted($user, $reviewer, $locked);
                }
            }

            return response()->json([
                'success' => true,
                'message' => "Revised report version {$locked->version} submitted for re-review.",
                'data' => $locked->fresh(['user:id,name,email,avatar', 'reviewer:id,name,email,avatar', 'project:id,title', 'task:id,title,status', 'reviews.reviewer:id,name,email,avatar']),
            ]);
        });
    }

    /**
     * Approve a submitted or in-review report.
     * NOTE: Approving a report does NOT automatically complete a task.
     */
    public function approve(Request $request, WorkReport $report)
    {
        return $this->applyReviewDecision($request, $report, [
            'status' => WorkReport::STATUS_APPROVED,
            'permissions' => ['reports.approve'],
            'own_message' => 'Author cannot approve their own report.',
            'perm_message' => 'You do not have permission to approve this report.',
            'invalid_status_message' => 'Only submitted or in-review reports can be approved.',
            'feedback_rules' => 'nullable|string|max:2000',
            'default_feedback' => 'Report approved.',
            'audit_action' => 'report.approved',
            'audit_message' => fn ($locked, $feedback, $user) => "Report '{$locked->title}' was approved by {$user->name}.",
            'notify' => fn ($user, $author, $locked) => $this->notificationService->notifyReportApproved($user, $author, $locked),
            'response_message' => 'Report approved successfully.',
        ]);
    }

    /**
     * Reject a submitted or in-review report with mandatory feedback.
     */
    public function reject(Request $request, WorkReport $report)
    {
        return $this->applyReviewDecision($request, $report, [
            'status' => WorkReport::STATUS_REJECTED,
            'permissions' => ['reports.approve', 'reports.review'],
            'own_message' => 'Author cannot reject their own report.',
            'perm_message' => 'You do not have permission to reject this report.',
            'invalid_status_message' => 'Only submitted or in-review reports can be rejected.',
            'feedback_rules' => 'required|string|min:3|max:2000',
            'default_feedback' => '',
            'audit_action' => 'report.rejected',
            'audit_message' => fn ($locked, $feedback, $user) => "Report '{$locked->title}' was rejected by {$user->name}: {$feedback}",
            'notify' => fn ($user, $author, $locked, $feedback) => $this->notificationService->notifyReportRejected($user, $author, $locked, $feedback),
            'response_message' => 'Report has been rejected.',
        ]);
    }

    private function applyReviewDecision(Request $request, WorkReport $report, array $config)
    {
        $user = $request->user();

        if ($report->user_id === $user->id) {
            return response()->json(['success' => false, 'message' => $config['own_message']], 403);
        }

        $hasPermission = false;
        foreach ($config['permissions'] as $perm) {
            if ($this->permissionService->userHasReportPermission($user, $report, $perm)) {
                $hasPermission = true;
                break;
            }
        }
        if (!$hasPermission) {
            return response()->json(['success' => false, 'message' => $config['perm_message']], 403);
        }

        if (!in_array($report->status, [WorkReport::STATUS_SUBMITTED, WorkReport::STATUS_IN_REVIEW], true)) {
            return response()->json(['success' => false, 'message' => $config['invalid_status_message']], 422);
        }

        $validated = $request->validate(['feedback' => $config['feedback_rules']]);
        $feedback = isset($validated['feedback']) ? trim($validated['feedback']) : $config['default_feedback'];
        if ($feedback === '' && $config['default_feedback'] !== '') {
            $feedback = $config['default_feedback'];
        }

        return DB::transaction(function () use ($report, $user, $config, $feedback) {
            $locked = WorkReport::where('id', $report->id)->lockForUpdate()->first();

            if (!in_array($locked->status, [WorkReport::STATUS_SUBMITTED, WorkReport::STATUS_IN_REVIEW], true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'This report has already been reviewed.',
                ], 409);
            }

            $locked->update([
                'status' => $config['status'],
                'reviewer_id' => $user->id,
                'reviewed_at' => Carbon::now(),
            ]);

            ReportReview::create([
                'work_report_id' => $locked->id,
                'reviewer_id' => $user->id,
                'status' => $config['status'],
                'feedback' => $feedback,
                'version' => $locked->version,
                'report_snapshot' => [
                    'title' => $locked->title,
                    'summary' => $locked->summary,
                    'content' => $locked->content,
                    'metrics' => $locked->metrics,
                    'version' => $locked->version,
                ],
            ]);

            AuditLog::log(
                $user->id,
                $config['audit_action'],
                $config['audit_message']($locked, $feedback, $user),
                $locked->project_id,
                ['report_id' => $locked->id, 'version' => $locked->version]
            );

            $author = User::find($locked->user_id);
            if ($author) {
                $config['notify']($user, $author, $locked, $feedback);
            }

            return response()->json([
                'success' => true,
                'message' => $config['response_message'],
                'data' => $locked->fresh(['user:id,name,email', 'reviewer:id,name,email', 'project:id,title', 'task:id,title,status', 'reviews.reviewer:id,name,email']),
            ]);
        });
    }

    /**
     * Authoritative PDF Export for Work Report.
     * Enforces strict authorization (owner, reviewer, or project member with reports.view).
     * Validates that the report contains meaningful content before export.
     */
    public function exportPdf(Request $request, WorkReport $report)
    {
        $user = $request->user();

        // 1. Authorization & IDOR Check
        if (!$this->permissionService->userHasReportPermission($user, $report, 'reports.view')) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to export this report.',
            ], 403);
        }

        // 2. Non-empty Content Validation
        $title = trim($report->title ?? '');
        $content = trim(strip_tags($report->content ?? ''));
        $summary = trim(strip_tags($report->summary ?? ''));

        if ($title === '' && $content === '' && $summary === '') {
            return response()->json([
                'success' => false,
                'message' => 'Report does not have valid content to export to PDF.',
            ], 422);
        }

        // 3. Format dynamic clean filename
        $cleanTitle = Str::slug($report->title) ?: 'report';
        $reportDate = $report->submitted_at ? Carbon::parse($report->submitted_at)->format('Y-m-d') : ($report->created_at ? Carbon::parse($report->created_at)->format('Y-m-d') : date('Y-m-d'));
        $filename = "Report-{$cleanTitle}-{$reportDate}.pdf";

        // 4. Generate A4 PDF Binary
        $pdfContent = $this->pdfService->generate($report);

        // 5. Audit Log
        AuditLog::log(
            $user->id,
            'report.exported_pdf',
            "User {$user->name} exported report '{$report->title}' (v{$report->version}) to PDF.",
            $report->project_id,
            ['report_id' => $report->id, 'version' => $report->version]
        );

        return response($pdfContent, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Content-Length' => strlen($pdfContent),
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
            'Expires' => '0',
        ]);
    }

    /**
     * Soft delete a report.
     */
    public function destroy(Request $request, WorkReport $report)
    {
        $user = $request->user();

        if (in_array($report->status, [WorkReport::STATUS_APPROVED, WorkReport::STATUS_IN_REVIEW], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Approved or under-review reports cannot be deleted.',
            ], 422);
        }

        // Author can delete own draft/revision_requested; Project owner/admin with reports.delete can delete non-approved project reports
        $canDelete = false;
        if ($report->user_id === $user->id && in_array($report->status, [WorkReport::STATUS_DRAFT, WorkReport::STATUS_REVISION_REQUESTED], true)) {
            $canDelete = true;
        } elseif ($report->project_id) {
            $project = Project::find($report->project_id);
            if ($project && ($project->user_id === $user->id || $this->permissionService->userHasProjectPermission($user, $project, 'reports.delete'))) {
                $canDelete = true;
            }
        }

        if (!$canDelete) {
            return response()->json([
                'success' => false,
                'message' => 'You do not have permission to delete this report.',
            ], 403);
        }

        $report->delete();

        return response()->json([
            'success' => true,
            'message' => 'Report deleted successfully.',
        ]);
    }
}
