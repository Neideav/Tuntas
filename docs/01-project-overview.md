# 01. Project Overview & Product Vision

## 1. Executive Summary
**Tuntas** (`v2.1.0`) is an enterprise-grade, integrated productivity, team collaboration, and examination platform designed to unify daily execution, project delivery, technical documentation, formal work reporting, habit reinforcement, continuous learning, and proctored assessment into a single workspace.

Originally created as a simple task list script, Tuntas has evolved into a unified full-stack application pairing a **Next.js 15 (React 19, TypeScript, Tailwind CSS v4)** frontend in `src/` with a headless **Laravel 12 RESTful API** backend in `app/` and `routes/`, backed by **MariaDB / AWS RDS** (with SQLite WAL for local/CI testing), **10-language localization**, **role-based project access control (RBAC)**, and an autonomous **Examination Subsystem**.

---

## 2. Product Vision & Philosophy

### A. The Fragmentation Problem
Software teams, knowledge workers, and students often suffer from cognitive overhead caused by switching across disconnected tools:
- **Task & Board Tools** for granular execution (Todoist, Trello, Linear).
- **Documentation & Wikis** for specs, meeting notes, and drafts (Notion, Confluence).
- **Reporting & Approval Tools** for progress sign-off and audit trails.
- **Habit Trackers & OKRs** for personal consistency and quarterly goals.
- **LMS & Exam Systems** for structured study and timed assessments.

### B. The Tuntas Solution
Tuntas consolidates 14 operational pillars into one cohesive, monochromatic workspace:
1. **Personal Command Dashboard**: Real-time summary of tasks, completion velocity, active projects, habit check-ins, and upcoming exams.
2. **Multi-View Task Management**: Unified task engine presented across four sidebar-driven views (**Kanban**, **Table**, **List**, **Timelines**) with subtasks, dependencies, bulk actions, and recurring schedules.
3. **Strategic Project Management & RBAC**: Optional category grouping, milestones, deterministic progress calculation (excluding cancelled tasks), custom project roles, and unified link/code team invitations.
4. **Notes & Markdown Documentation**: Theme-aware color coding, pinned filtering, private drafts, `@user`/`@role` mentions, version history with optimistic locking (`409` conflict detection), and one-click note-to-task conversion.
5. **Work Reports & Review Workflow**: Multi-context reporting (Workspace, Project, Task) with `draft -> submitted -> in_review -> revision_requested -> approved/rejected` lifecycle, concurrency locks, review snapshots, CSV export, and PDF export.
6. **Unified Calendar Aggregator**: Consolidated monthly agenda combining task deadlines, project targets, habit logs, and exam schedules.
7. **Habit Streak & Consistency Engine**: Daily/weekly/weekday schedules, numeric targets, streak tracking, and freeze token protection.
8. **Goal Tracking & OKRs**: Measurable objectives, custom units, milestone checkpoints, and weighted progress rollups.
9. **Learning Management System (LMS)**: Courses, modules, reading materials, and Pomodoro focus timer logging.
10. **Dedicated Examination Subsystem**: Question bank, anti-leak attempt snapshotting, 30-second autosync, fullscreen/focus proctoring, auto-grading, and post-exam review guard.
11. **Productivity & Learning Analytics**: Period-filtered velocity, priority/category breakdowns, study hours, grade tiers, and CSV export (including `reports`).
12. **Proactive Notification Hub**: In-app inbox with category filters, read/archive/bulk actions, quiet-hours preferences, and automated deadline scanning.
13. **10-Language Multilingual Engine**: Full UI localization across `en`, `id`, `ja`, `ko`, `zh-CN`, `es`, `fr`, `de`, `ar` (RTL), and `pt` with browser auto-detection and database preference sync.
14. **Profile, Avatar & Monochrome Theme System**: Persistent avatar uploads with cross-account sync, initial-badge fallbacks, and synchronized Light/Dark monochrome surfaces.

```mermaid
graph TD
    User([Authenticated User]) --> Dashboard[Personal Dashboard Cockpit]
    Dashboard --> Tasks[Tasks: Kanban / Table / List / Timelines]
    Dashboard --> Projects[Projects, Milestones & RBAC]
    Dashboard --> Notes[Notes & Markdown Editor]
    Dashboard --> Reports[Work Reports & Approval Queue]
    Dashboard --> Habits[Habits & Streaks]
    Dashboard --> Goals[Goals & OKRs]
    Dashboard --> LMS[Learning Management]
    Dashboard --> Calendar[Unified Calendar]
    Dashboard --> Analytics[Analytics & CSV Export]

    subgraph "Dedicated Subsystem"
        LMS -.-> ExamEngine[Dedicated Examination Engine]
        ExamEngine --> QuestionBank[Question Bank]
        ExamEngine --> AttemptEngine[Attempt Execution & Anti-Leak]
        ExamEngine --> GradingEngine[Auto-Grading & Review Guard]
    end

    Tasks -.-> NotificationHub[Automated Notification Hub]
    Reports -.-> NotificationHub
    Notes -.-> NotificationHub
    ExamEngine -.-> NotificationHub
```

---

## 3. Core Capabilities & Feature Matrix

| Functional Module | Primary Capabilities | Technical Highlights |
| :--- | :--- | :--- |
| **Authentication & Invitations** | Register, Login, Password Reset, Sanctum tokens, unified invite link/code acceptance | Centralized email normalization, transactional invite acceptance, rate limiting |
| **Dashboard** | Metrics rollup, today's priorities, active projects, habit check-in, 7-day velocity | Composite server aggregation, cached counters |
| **Tasks** | Kanban drag-and-drop, Table inline edits, List, Timelines, subtasks, dependencies, recurrence | Project-scoped API queries, eager-loaded `assignee` avatars, circular dependency prevention |
| **Projects & Categories** | Optional category assignment, milestones, custom roles, member management, invitations | `Project::updateProgress()` excludes `cancelled` tasks; `nullOnDelete` preserves projects |
| **Notes & Documentation** | Markdown Write/Preview, `@mentions`, version snapshots, comments, pin/archive, convert-to-task | Draft author-only isolation, `lockForUpdate()`/`409` optimistic locking, XSS sanitization |
| **Work Reports** | Workspace/Project/Task reports, review queue, revision snapshots, period filters, CSV & PDF | `DB::transaction` + `lockForUpdate()` state guards, `can_review`/`can_approve` gating |
| **Calendar** | Monthly agenda view, event day-cells | Normalized `CalendarEvent` feed across Tasks, Projects, Habits, Exams |
| **Habits** | Daily/weekday/weekly check-ins, freeze tokens, streaks | Deterministic streak calculation and freeze protection |
| **Goals & OKRs** | Target values, custom units, milestone checklists | Weighted milestone progress rollups |
| **Learning (LMS)** | Courses, modules, materials, Pomodoro study timer | Separates effort (study minutes) from attainment (exam scores) |
| **Dedicated Examination** | Multi-type question bank, anti-leak snapshots, 30s autosync, proctoring, review guard | Server-authoritative timer and isolated attempt snapshots |
| **Analytics** | Velocity, priorities, study hours, grade tiers, CSV export | Date-range validation (`end_date >= start_date`), period-filtered aggregates |
| **Notifications** | Inbox, read/archive/bulk, quiet hours, deadline scanner | Idempotent reminder deduplication, mention notifications |
| **i18n & Theme** | 10 languages with RTL (`ar`), Light/Dark monochrome UI, avatar upload & sync | `react-i18next`, `/storage` rewrite, `UserAvatar` fallback |

---

## 4. Supported User Personas

### Persona A: Software Engineer & Project Lead
- **Workflow**: Switches between `Kanban`, `Table`, `List`, and `Timelines` in the project sidebar; tracks project milestones; writes technical specs in **Notes** with `@role` mentions; reviews team **Work Reports** from the Review Queue and exports CSV summaries.

### Persona B: Team Member & Contributor
- **Workflow**: Joins a project via invite link or token; updates assigned tasks (with avatar visibility across teammates); submits task progress reports for review; revises and resubmits when feedback is requested.

### Persona C: Student & Continuous Learner
- **Workflow**: Organizes coursework in **Learning Hub**, logs Pomodoro study sessions, practices timed **Examinations** with fullscreen proctoring, tracks daily habits with freeze tokens, and monitors quarterly **Goals & OKRs**.
