# CLAUDE.md

This file provides guidance to AI coding assistants when working with code in this repository.

## Project Overview

**Tuntas** is a unified full-stack productivity, team collaboration, learning (LMS), and examination platform in a single root repository:
- **Backend**: Headless Laravel 12 REST API (`app/`, `routes/api.php`, `database/`, `tests/`) running on PHP 8.3 with Sanctum bearer authentication, Eloquent ORM, and MariaDB / AWS RDS (SQLite for automated tests).
- **Frontend**: Next.js 15 App Router (`src/app/`, `src/components/`, `src/lib/`, `src/locales/`) with React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), and `react-i18next` (`10` languages).
- **Proxy / Storage**: `src/next.config.mjs` rewrites `/api/:path*` and `/storage/:path*` to the Laravel backend (`http://127.0.0.1:8000` by default). Production uses Nginx + Supervisord inside Docker.

---

## Common Commands

Run from the repository root:

```bash
# Development
pnpm run dev                 # Start Laravel API (:8000) + Next.js (:3000) concurrently
pnpm run dev:api             # Start Laravel API only (php artisan serve)
pnpm run dev:web             # Start Next.js only (next dev src -p 3000)

# Verification & Build
pnpm run typecheck           # TypeScript check (tsc --noEmit)
pnpm test                    # Run full PHPUnit suite (php artisan test)
php artisan test tests/Feature/ComprehensiveAuditRegressionTest.php
node --max-old-space-size=2048 node_modules/next/dist/bin/next build src

# Storage & Migrations
php artisan storage:link     # Ensure public/storage -> storage/app/public
php artisan migrate
```

---

## Architecture & Domain Rules

1. **Dual-Sidebar & Single-Source Task Views**:
   - `PrimarySidebar.tsx` renders the `68px` icon rail with monochrome active states (`bg-neutral-900 text-white dark:bg-white dark:text-neutral-900`).
   - `SecondarySidebar.tsx` drives project task view switching via `?project_id=<id>&view=kanban|table|list|timelines`. Do **not** re-add a duplicate horizontal view tab bar inside `src/app/(dashboard)/tasks/page.tsx`.
   - `SecondarySidebar.tsx` listens for `tuntas:projects-changed` and `tuntas:categories-changed` custom window events—dispatch them after creating, updating, archiving, or deleting projects/categories.

2. **Monochrome Theme System (Light & Dark)**:
   - Maintain Tuntas's black-and-white visual identity. Never add unnecessary gradients or neon colors.
   - Avoid `dark:bg-white dark:text-foreground` (causes white-on-white in dark mode); use `dark:bg-white dark:text-neutral-900`.
   - Avoid `hover:bg-neutral-100 dark:bg-neutral-800` (applies dark background permanently); use `hover:bg-neutral-100 dark:hover:bg-neutral-800`.
   - Note surfaces must use `getNoteSurfaceBackground()` from `src/components/notes/noteColors.ts` rather than raw pastel hex backgrounds in dark mode.

3. **10-Language Localization (`react-i18next`)**:
   - Supported locales: `en` (canonical fallback), `id`, `ja`, `ko`, `zh-CN`, `es`, `fr`, `de`, `ar` (RTL), `pt`.
   - Resources live in `src/locales/<lang>/{common,workspace,productivity,settings}.json`.
   - Never leave hardcoded user-facing strings; add new keys across all 10 languages.
   - Use Tailwind logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) for RTL compatibility.

4. **Authorization, Concurrency & Data Integrity (Backend)**:
   - Enforce permissions server-side via `App\Services\PermissionService` at every controller boundary (`403 Forbidden` on unauthorized access).
   - Notes: `status = 'draft'` is visible only to its author; private project notes require active project membership; `convertToTask()` requires `notes.update`.
   - Work Reports: Wrap state transitions (`submit`, `startReview`, `resubmit`, `applyReviewDecision`) in `DB::transaction` with `lockForUpdate()`, returning `409 Conflict` on stale races. Always return `can_review` and `can_approve` from `WorkReportController::show()`.
   - Projects: `category_id` is optional (`nullOnDelete`); `Project::updateProgress()` excludes `cancelled` tasks from the denominator.
   - Avatars: Always include `avatar` on eager-loaded user relations (`user:id,name,email,avatar`, `assignee:id,name,email,avatar`) and render with `<UserAvatar />` (`src/components/ui/UserAvatar.tsx`).

5. **Deployment & Security Guardrails**:
   - Do **not** modify `Dockerfile`, `docker-compose.yml`, `docker/nginx/`, SSL/Certbot configs, `.env*`, or `deploy.sh` unless explicitly requested.
   - Never commit `tuntas.pem` or any credentials/secrets.
