# 10. End-User Manual & Workflow Guide

Welcome to **Tuntas** (`v2.1.0`)! This guide walks you through every module of the platform to manage tasks, projects, notes, work reports, habits, goals, learning, and examinations.

---

## 1. Getting Started, Theme & Language Settings
1. **Sign Up & Sign In**: Register at `/register` or sign in at `/login`. If you received a workspace/project invitation link or code, open `/invite` or click the invite URL directly.
2. **Appearance (Light / Dark Mode)**: Toggle between Light and Dark themes using the navbar theme switcher or in **Settings** (`/settings`). Tuntas uses a high-contrast monochromatic Black & White palette in both modes.
3. **10-Language Support**: Choose from **English (`en`)**, **Indonesian (`id`)**, **Japanese (`ja`)**, **Korean (`ko`)**, **Chinese Simplified (`zh-CN`)**, **Spanish (`es`)**, **French (`fr`)**, **German (`de`)**, **Arabic (`ar`, RTL)**, and **Portuguese (`pt`)** in **Settings -> Language**, or leave automatic browser detection enabled.
4. **Profile & Avatar**: Upload a profile photo in **Settings -> Profile**. Your avatar automatically synchronizes across project member lists and task cards for all teammates.

---

## 2. Personal Command Dashboard (`/dashboard`)
- **Metrics Bar**: Active tasks, completion rate, active projects, and habit streaks.
- **7-Day Velocity Chart**: Daily finalized tasks over the past 7 days.
- **Today's Priorities**: One-click task completion checklist.
- **Active Projects & Upcoming Exams**: Live progress bars and exam countdowns.

---

## 3. Project Sidebar & Multi-View Task Management (`/projects`, `/tasks`)
- **Projects (`/projects`)**:
  - Create projects with or without a **Category** (optional `No Category (Uncategorized)` default), set priority/health/deadline, manage milestones, and invite team members with custom roles.
  - Project progress automatically reflects completed active tasks and milestones (excluding cancelled tasks).
- **Sidebar-Driven Task Views**:
  - Expand any project in the **Secondary Sidebar** to switch directly between four unified views of that project's tasks:
    1. **Kanban**: Drag-and-drop cards across `To-Do`, `On Progress`, `In Review`, and `Completed`.
    2. **Table**: Structured tabular view with sorting, inline status/priority edits, and bulk actions.
    3. **List**: Clean checklist layout for rapid triage.
    4. **Timelines**: Schedule view displaying project tasks and project-scoped milestones.
  - Use **Search**, **Filter** (priority & tags), and **+ New Task** in the shared header across all four views.

---

## 4. Notes & Markdown Documentation (`/notes`)
- **All Notes / Pinned Notes / Recent Drafts**:
  - **Pinned Notes** (`?filter=pinned`) shows exclusively pinned notes.
  - **Recent Drafts** (`?filter=draft`) lists your private unpublished drafts sorted by latest modification.
- **Markdown Editor & Preview**:
  - Write with toolbar shortcuts (`H1`–`H3`, Bold, Italic, Lists, Checklists, Code Blocks, Blockquotes, Links, Images, `@user`/`@role` Mentions) and toggle **Preview** to inspect formatted output.
  - Select theme-compatible note colors (automatically adapted to low-glare dark charcoal in Dark Mode).
  - Autosave tracks `Saving`, `Saved`, and `Conflict` states without losing cursor focus, and **Convert to Task** turns actionable notes into tracked tasks.

---

## 5. Work Reports & Review Workflow (`/reports`)
- **Tabs**: Browse `All`, `Review Queue`, `My Reports`, `Workspace`, `Project`, and `Task` reports.
- **Period Filters & CSV/PDF Export**: Filter by `All Periods`, `Today`, `This Week`, `Last 30 Days`, or `Custom Range`, and click **Export CSV** for filtered tabular exports or the download icon for PDF reports.
- **Approval Lifecycle**: Submit drafts for review; authorized reviewers can `Start Review`, `Request Revision` (with feedback), `Reject`, or `Approve`.

---

## 6. Calendar, Habits, Goals, LMS, Examinations & Analytics
- **Calendar (`/calendar`)**: Consolidated monthly agenda for tasks, project targets, habits, and exams.
- **Habits (`/habits`)**: Daily/weekday/weekly check-ins, streaks, and **Freeze Tokens**.
- **Goals & OKRs (`/goals`)**: Measurable targets, custom units, and milestone checkpoints.
- **Learning Hub (`/learning`)**: Courses, modules, materials, and **Pomodoro Study Timer**.
- **Examinations (`/examinations`)**: Timed exam runner (`/examinations/take/[id]`) with 30-second autosync, fullscreen proctoring, and post-submission scorecard (`/examinations/review/[id]`).
- **Analytics (`/analytics`)**: Period-filtered productivity/learning insights and CSV exports (`Productivity`, `Tasks`, `Projects`, `Reports`, `Learning`, `Exams`).
- **Notifications (`/notifications`)**: Filterable inbox (`All`, `Deadlines`, `Exams`, `Habits`, `System`) with **Scan Deadlines**.
