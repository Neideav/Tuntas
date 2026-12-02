# 08. Developer Guide & Contribution Handbook

## 1. Prerequisites & System Requirements

Ensure the following runtimes and package managers are installed on your host machine:

| Software | Minimum Version | Recommended | Verification Command |
| :--- | :--- | :--- | :--- |
| **Node.js** | `v20.x` LTS | `v22.x` | `node -v` |
| **pnpm** | `v9.x` | `v10.x` or `v12.x` | `pnpm -v` |
| **PHP** | `8.2.x` | `8.3.x` | `php -v` |
| **Composer** | `2.5.x` | `2.8.x` | `composer -v` |
| **Git** | `2.38+` | Latest | `git --version` |
| **Database** | SQLite 3.35+ (local/tests) | MariaDB 10.11+ | `php -m \| grep pdo` |

---

## 2. Installation & Local Setup

Tuntas uses a unified root repository (`app/`, `routes/`, `database/`, `src/`).

### Step 1: Clone Repository
```bash
git clone https://github.com/Neideav/Tuntas.git
cd Tuntas
```

### Step 2: Install Node.js & PHP Dependencies
```bash
pnpm install
composer install
```

### Step 3: Configure Environment, Key, Database & Storage Link
```bash
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan storage:link
```

---

## 3. Development Commands

Run from the repository root (`d:\REPO\Tuntas` or `/var/www/tuntas`):

| Command | Action |
| :--- | :--- |
| `php artisan serve --port=8000` | Starts the Laravel RESTful API at `http://127.0.0.1:8000`. |
| `pnpm run dev` | Starts both Laravel API and Next.js dev server concurrently (if configured in `package.json`). |
| `npx next dev src -p 3000` | Starts Next.js frontend only at `http://127.0.0.1:3000` (proxies `/api/*` & `/storage/*` to `:8000`). |
| `npx tsc --noEmit` | Runs strict TypeScript type checking across `src/`. |
| `node --max-old-space-size=2048 node_modules/next/dist/bin/next build src` | Compiles production Next.js bundle cleanly within 2 GB memory. |
| `php artisan test` | Executes the complete PHPUnit test suite (`264` tests / `1808` assertions). |

---

## 4. Testing & Verification

### Running All Backend Tests
```bash
php artisan test
```

### Running Targeted Feature Suites
```bash
# Comprehensive audit regression suite (Notes, Reports, Projects, Avatars)
php artisan test tests/Feature/ComprehensiveAuditRegressionTest.php

# Notes visibility, locking & collaborative editing
php artisan test tests/Feature/NotesModuleAndCollaborativeEditingTest.php

# Reports review workflow, concurrency locks & approval rules
php artisan test tests/Feature/GlobalReportsReviewWorkflowAndApprovalTest.php

# Project RBAC, roles & invitation lifecycle
php artisan test tests/Feature/ProjectMembershipAndRolePermissionTest.php

# Security, auth & multi-tenant isolation
php artisan test tests/Feature/SecurityAndAccessControlTest.php
```

---

## 5. Coding Conventions & Best Practices

### A. TypeScript & Next.js (`src/`)
- **Strict Typing**: Declare explicit interfaces for API payloads and component props; verify with `npx tsc --noEmit`.
- **Theme Consistency**: Always use semantic tokens (`bg-card`, `text-foreground`, `border-border`) or paired Light/Dark utilities (`bg-neutral-900 text-white dark:bg-white dark:text-neutral-900`). Never leave raw `dark:bg-white dark:text-foreground`.
- **Localization**: Never hardcode user-facing strings. Add new keys to all 10 language JSON files under `src/locales/<lang>/` (`en`, `id`, `ja`, `ko`, `zh-CN`, `es`, `fr`, `de`, `ar`, `pt`).
- **Avatars**: Use `<UserAvatar />` (`src/components/ui/UserAvatar.tsx`) so broken or missing images cleanly fall back to deterministic initials.

### B. Laravel Backend (`app/`, `routes/`)
- **Authorization First**: Enforce permissions server-side via `PermissionService` in every controller method (`403 Forbidden` on unauthorized access).
- **Concurrency Safety**: Wrap multi-step state transitions in `DB::transaction` with `lockForUpdate()` and return `409 Conflict` on stale concurrent mutations.
- **Explicit Column Projections**: Always include `avatar` when eager-loading user relations (`user:id,name,email,avatar`, `assignee:id,name,email,avatar`).
