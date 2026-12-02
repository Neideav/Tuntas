# 06. Core Functional Modules Specification

This document details the functional specifications, state machines, permission boundaries, and deterministic calculations powering **Tuntas v2.1.0**.

---

## 1. Personal Command Dashboard (`DashboardController@index`)
- **Summary Metrics**: Real-time counters for total, completed, pending, and overdue tasks.
- **Velocity Curve (7 Days)**: Daily task completions over the preceding 7 calendar days.
- **Today's Priorities**: Top urgent/high-priority tasks due on or before today.
- **Active Projects & Habit Check-ins**: Live project progress bars and daily habit completion controls.
- **Upcoming Examinations**: Published exams scheduled within the next 14 days.

---

## 2. Advanced Task Management & Multi-View Architecture
All four task views (**Kanban**, **Table**, **List**, **Timelines**) consume the same underlying `tasks` dataset scoped by URL query parameters (`project_id`, `category`, `filter=my`, `view`):
- **Sidebar-Driven View Switching**: Switching between `Kanban`, `Table`, `List`, and `Timelines` in `SecondarySidebar` updates `?project_id=<id>&view=<view>` without re-fetching or duplicating task records.
- **Project & Category Scoping**: `GET /api/v1/tasks` enforces `tasks.view` authorization on `project_id` and filters tasks server-side (`per_page=200` in the board view); `TimelinesView` filters milestones strictly to the active `project_id`.
- **Lifecycle & Dependencies**: Tasks transition across `todo`, `in_progress`, `in_review`, `completed`, and `cancelled`, enforcing dependency prerequisites (`blocked_by`), subtask checklists, `requires_report`, and `requires_review` gates.
- **Recurring Tasks**: Completing a recurring task preserves the completed record and spawns the next scheduled instance (`daily`, `weekly`, `monthly`) with reset subtasks.
- **Assignee Avatars**: `TaskController` eager-loads `assignee:id,name,email,avatar` on `index`, `store`, `show`, `update`, and `toggleStatus`, rendered via `UserAvatar` across Kanban, Table, and Timelines.

---

## 3. Project Management, Categories, RBAC & Progress Engine
- **Optional Categories**: `projects.category_id` is nullable (`nullOnDelete` foreign key). Projects can be created without a category, assigned/reassigned freely, and preserved if a category is deleted.
- **Deterministic Progress Calculation (`Project::updateProgress()`)**:
  $$\text{Project Progress} = \text{round}\left( \frac{\text{Completed Active Tasks} + \text{Completed Milestones}}{\text{Active Tasks (status} \neq \text{'cancelled')} + \text{Total Milestones}} \times 100 \right)$$
  - Excludes `cancelled` tasks from both numerator and denominator.
  - Guards against division-by-zero (`0%` when total is `0`).
  - Automatically recalculates on task/milestone mutations and propagates to linked Goals.
- **RBAC & Invitations**:
  - `ProjectRole::ensureBuiltinRolesForProject()` initializes `owner`, `admin`, `member`, and `viewer` roles; custom roles support granular permission matrices.
  - `InvitationService` unifies token-link and invitation-code validation inside `DB::transaction`, deriving the user's role strictly from the persisted invitation record.
  - `ProjectMemberController::index()` returns each member's `avatar` URL alongside role metadata.

---

## 4. Notes & Markdown Documentation (`NoteController`, `RichTextEditor`)
- **Context & Visibility Isolation**:
  - Supports `workspace`, `project`, and `task` contexts.
  - **Draft Author-Only Isolation**: Notes with `status = 'draft'` are visible **only** to their author (`$note->user_id === $user->id`), even inside shared projects.
  - **Active Membership Enforcement**: Private project notes (`visibility = 'private'`) require active project membership, immediately blocking removed members.
  - **Permission Elevation**: `convertToTask()` requires `notes.update` rather than `notes.view`.
- **Filtering & Sorting**:
  - `?pinned_only=1` returns exclusively `is_pinned = true` notes (the "Pinned Notes" view hides the unpinned "Other" section).
  - `?status=draft` sorts strictly by `updated_at DESC` without `is_pinned` overriding recency.
  - `summary()` `draft_notes` scopes `where('user_id', $user->id)` to match `index()`.
- **Theme-Aware Colors & Markdown Editor**:
  - `color` validates `^#[0-9A-Fa-f]{6}$` and normalizes to lowercase; `noteColors.ts` maps colors to low-glare dark charcoal surfaces in Dark Mode.
  - `RichTextEditor` extracts fenced code blocks cleanly before inline Markdown rules, blocks `javascript:` URLs in preview, disables toolbar actions in Preview mode, preserves focus on line-start formatting, and prevents duplicate `POST /notes` autosave races via `latestStateRef`, `inFlightSaveRef`, and `cancelSignal` with `409` conflict handling.

---

## 5. Work Reports & Review Workflow (`WorkReportController`)
- **Lifecycle State Machine**:
  `draft` -> `submitted` -> `in_review` -> (`revision_requested` -> `resubmitted` -> `in_review`) -> `approved` | `rejected`
- **Concurrency & Authorization Guards**:
  - Authors cannot review/approve their own reports (`403 Forbidden`).
  - Duplicate active task-report submissions (`submitted`, `in_review`, `approved`) for the same task and author are rejected (`422`).
  - `submit()`, `resubmit()`, and `applyReviewDecision()` re-check status inside `DB::transaction` with `lockForUpdate()`, returning `409 Conflict` on concurrent transitions.
  - `update()` and `destroy()` are blocked once a report is `submitted`, `in_review`, or `approved`.
  - `show()` computes `can_review` and `can_approve` server-side to gate review action buttons in `ReportDetailModal`.
- **Metrics, Period Filters & Exports**:
  - `GET /api/v1/reports/summary` and `index()` compute `review_queue` from the same reviewer-eligible query used by `?queue=pending`.
  - Period filters (`all`, `today`, `this_week`, `30_days`, `custom`) validate `end_date >= start_date`.
  - `GET /api/v1/reports/export-csv` streams filtered reports as UTF-8 CSV; `GET /api/v1/reports/{id}/export-pdf` generates formatted PDFs.

---

## 6. Unified Calendar, Habits, Goals, LMS & Analytics
- **Calendar Aggregator**: Normalizes tasks, project deadlines, habit logs, and exam schedules into a unified monthly/weekly feed.
- **Habits & Consistency Engine**: Tracks daily/weekday/weekly habits, numeric targets, `current_streak`, `best_streak`, and `freeze_tokens`.
- **Goals & OKRs**: Weighted milestone progress rollups with custom units (`%`, `count`, `currency`, `score`).
- **Learning Hub (LMS)**: Courses -> Modules -> Lessons with Pomodoro focus timer logging.
- **Analytics (`AnalyticsService`)**: Period-filtered productivity/learning metrics and CSV exports (`productivity`, `tasks`, `projects`, `reports`, `learning`, `exams`).

---

## 7. 10-Language Localization & User Profile Sync
- **10 Supported Locales**: `en` (canonical fallback), `id`, `ja`, `ko`, `zh-CN`, `es`, `fr`, `de`, `ar` (RTL), `pt` stored in `src/locales/<lang>/{common,workspace,productivity,settings}.json`.
- **Priority Chain**: Explicit manual preference -> Browser/device language detection (`navigator.languages`) -> English fallback.
- **Avatar Pipeline**: Uploaded via `AuthController::uploadAvatar()` to `public/storage/avatars/`, persisted on `users.avatar`, exposed on profile, member listings, reports, and task assignees, and synced across sessions with `invalidateApiCache` + window-focus refresh.
