# 03. Technology Stack & Tooling

## 1. Programming Languages & Runtime Environments

| Technology | Version | Purpose | Justification |
| :--- | :--- | :--- | :--- |
| **TypeScript** | `5.8.x` | Frontend Presentation & API Client | Compile-time type safety across React components, state hooks, i18n keys, and API DTOs with zero runtime overhead. |
| **Node.js** | `>=20.x` LTS | Frontend Build & SSR Runtime | Modern ESM runtime powering Next.js 15 SSR, Tailwind CSS v4 compilation, and E2E verification scripts. |
| **PHP** | `8.3.x` | Backend Server Engine | Typed properties, enums, JIT compilation, and PHP-FPM 8.3 worker pools for low-latency REST API responses. |

---

## 2. Frameworks & Core Libraries

### A. Frontend Tier (`src/`)
- **Next.js 15.5 (App Router)**: Hybrid SSG/SSR architecture with `(auth)` and `(dashboard)` route groups, `<Suspense>` boundaries for `useSearchParams()`, and `/api/:path*` + `/storage/:path*` rewrites in `src/next.config.mjs`.
- **React 19**: Concurrent rendering, transitions, and hooks-driven state management.
- **Tailwind CSS v4**: Utility-first styling with CSS custom properties, `.dark` class theming, and Tuntas's monochromatic Black & White palette.
- **Lucide React**: Consistent vector iconography across sidebars, editors, modals, and task views.
- **Motion (`motion/react`)**: Spring-driven animations for sidebar active indicators, drawers, and modal transitions.
- **i18next / react-i18next / i18next-browser-languagedetector**: Centralized 10-language localization (`en`, `id`, `ja`, `ko`, `zh-CN`, `es`, `fr`, `de`, `ar`, `pt`) with automatic RTL switching (`dir="rtl"` for Arabic) and backend preference sync.
- **Axios (`src/lib/api.ts`)**: Configured with bearer token injection, 401 cache clearing, in-flight request deduplication, TTL response caching (`invalidateApiCache` / `clearApiCache`), and localized error extraction (`extractApiErrorMessage`).
- **date-fns**: Immutable date arithmetic for timelines, calendars, and period filters.

### B. Backend Tier (`app/`, `routes/`, `database/`)
- **Laravel 12.x**: Headless RESTful API (`/api/v1`) with Form Request validation, `DB::transaction`, and `lockForUpdate()` pessimism for concurrent state transitions.
- **Laravel Sanctum**: Stateful/bearer token authentication with rate limiting and token revocation.
- **Eloquent ORM**: Relational modeling across 25+ tables with eager loading (`with(...)`) and explicit column projections (`user:id,name,email,avatar`).
- **DomPDF / Streamed CSV**: Server-side PDF generation for Work Reports and streamed `fputcsv` exports for Reports & Analytics.
- **PHPUnit 11.x**: Automated Unit & Feature test suites (`264` tests / `1808` assertions).

---

## 3. Repository Layout & Tooling

Tuntas uses a unified root repository structure:
- **Backend**: `app/`, `bootstrap/`, `config/`, `database/`, `routes/`, `storage/`, `tests/`
- **Frontend**: `src/app/`, `src/components/`, `src/lib/`, `src/locales/`, `src/next.config.mjs`
- **Container & Proxy**: `Dockerfile`, `docker-compose.yml`, `docker-entrypoint.sh`, `docker/nginx/conf.d/`
- **Package Managers**:
  - **pnpm** (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`) for Node.js dependencies.
  - **Composer 2.8** (`composer.json`, `composer.lock`) for PHP dependencies with `--no-dev --optimize-autoloader` in production builds.

---

## 4. Database & File Storage

### A. MariaDB / AWS RDS (Production)
- **Driver**: `mariadb` (`DB_CONNECTION=mariadb`) with TLS/SSL verification (`MYSQL_ATTR_SSL_CA=/etc/ssl/certs/global-bundle.pem`, `DB_SSL_VERIFY_CERT=true`).
- **Concurrency**: InnoDB row-level locking (`lockForUpdate()`) for report submission/review transitions, note optimistic locking, and exam attempt sync.

### B. SQLite 3 with WAL (Local Dev & Automated Testing)
- Fast zero-config relational database used by `phpunit.xml` (`RefreshDatabase`) and local prototyping.

### C. File & Avatar Storage
- **Laravel `public` Disk**: Uploaded avatars and note attachments are stored under `storage/app/public/` and served via `/storage/...` (`php artisan storage:link` symlink in `public/storage`, proxied by Nginx in production and `src/next.config.mjs` in local Next.js dev).

---

## 5. Production Infrastructure & Containerization

- **Docker Compose**:
  - `tuntas` (`app`): Unified container running Supervisord (`PHP-FPM 8.3`, `Next.js 15` on `:3000`, `queue:work` daemon, and `schedule:run` cron).
  - `tuntas-nginx` (`nginx`): Reverse proxy on ports `80` and `443` routing `/api/` to `app:9000` and `/` to `app:3000`.
  - `tuntas-certbot` (`certbot`): Automated Let's Encrypt issuance and renewal (including `--preferred-profile shortlived` IP certificates).
