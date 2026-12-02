# Tuntas — Comprehensive Technical Documentation

Official technical architecture, engineering specifications, API reference, and developer manuals for the **Tuntas (`v2.1.0`)** unified productivity, collaboration, and examination platform.

---

## Documentation Index

| # | Document | Primary Scope |
| :--- | :--- | :--- |
| **01** | **[Project Overview & Vision](./01-project-overview.md)** | Product vision, 14 operational pillars, capability matrix, user personas. |
| **02** | **[System Architecture & Topology](./02-system-architecture.md)** | C4 container topology, boundary isolation, request lifecycle, ADRs. |
| **03** | **[Technology Stack & Tooling](./03-technology-stack.md)** | TypeScript 5.8, Next.js 15, React 19, Tailwind CSS v4, Laravel 12, i18next, MariaDB. |
| **04** | **[Database Schema & ERD](./04-database-schema-and-erd.md)** | 3NF normalized schema, Mermaid ERD, data dictionary, indexes, constraints. |
| **05** | **[RESTful API Reference](./05-api-documentation.md)** | Complete `/api/v1` endpoint catalog, payloads, envelopes, status codes. |
| **06** | **[Core Functional Modules](./06-core-modules.md)** | Deep-dive into Tasks, Projects/RBAC, Notes, Reports, Habits, Goals, LMS, i18n, Analytics. |
| **07** | **[Dedicated Examination Subsystem](./07-dedicated-examination-system.md)** | Autonomous assessment engine, anti-leak snapshots, autosync, proctoring, review guard. |
| **08** | **[Developer Guide & Handbook](./08-developer-guide.md)** | Prerequisites, local installation, dev commands, `264`-test PHPUnit suite, conventions. |
| **09** | **[Deployment & DevOps Manual](./09-deployment-and-devops.md)** | Docker Compose, Ubuntu setup, Nginx, Certbot short-lived IP SSL, backups & rollback. |
| **10** | **[End-User Manual & Guide](./10-user-guide.md)** | User walkthrough for all screens, sidebar views, notes, reports, and exam workflows. |
| **11** | **[Motion Animation System](./11-motion-animation-system.md)** | Motion for React specification, tokens, physics curves, reusable widgets, a11y. |
| **—** | **[UI/UX Design System](./07-ui-ux-design-system.md)** | Monochrome Light/Dark tokens, Dual Sidebar, `UserAvatar`, `noteColors`, responsive & RTL. |

---

## Architectural Principles
1. **Unified Full-Stack Cohesion**: Next.js 15 App Router (`src/`) paired with headless Laravel 12 REST API (`app/`, `routes/`) via internal reverse proxying (`/api/*` & `/storage/*`).
2. **Single-Source Presentation Views**: `Kanban`, `Table`, `List`, and `Timelines` are presentation modes over one shared, project-scoped task dataset driven by the secondary sidebar.
3. **Dedicated Examination Autonomy**: Examination models operate with isolated snapshots, anti-leak answer sanitization, and server-authoritative timers.
4. **Multi-Tenant & Role-Based Isolation**: Server-side authorization via `PermissionService` at every controller boundary (`403 Forbidden`), with `lockForUpdate()` concurrency safety (`409 Conflict`).
5. **Deterministic Calculation**: Project progress (excluding `cancelled` tasks), goal rollups, and habit streaks are computed deterministically server-side.
