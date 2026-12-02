<h1 align="center">TUNTAS</h1>

<div align="center">

[![Release](https://img.shields.io/badge/release-v2.0.0--GA-06B6D4?style=flat-square)](./RELEASE_NOTES.md)
[![Tests](https://img.shields.io/badge/tests-97%20passed%20(847%20assertions)-brightgreen?style=flat-square)](#testing)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?style=flat-square&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Laravel](https://img.shields.io/badge/Laravel-12.x-FF2D20?style=flat-square&logo=laravel&logoColor=white)](https://laravel.com)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

[![Monorepo](https://img.shields.io/badge/architecture-monorepo-ff8c00?style=flat-square)](#module-integration-map)
[![Multi-tenant](https://img.shields.io/badge/multi--tenant-strict%20isolation-ff8c00?style=flat-square)](#key-modules)
[![Exams](https://img.shields.io/badge/exams-anti--leak%20snapshots-8957e5?style=flat-square)](#key-modules)
[![Analytics](https://img.shields.io/badge/analytics-deterministic%2C%20rule--based-00b3a4?style=flat-square)](#key-modules)
[![Docker](https://img.shields.io/badge/deploy-Docker%20%2B%20Nginx-1f6feb?style=flat-square)](#docker-deployment)

</div>

<p align="center">Tasks, projects, habits, goals, courses and exams in one workspace.</p>

<p align="center"><b>The productivity platform that treats studying and exams as first-class work, not a separate app.</b></p>

<p align="center">
  <a href="#overview">Overview</a> ·
  <a href="#quickstart">Quickstart</a> ·
  <a href="#api">API</a> ·
  <a href="./DEPLOYMENT.md">Deployment</a> ·
  <a href="./RELEASE_NOTES.md">Release notes</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

## Overview

Most productivity tools stop at the to-do list, and most LMS tools stop at the lesson.
Tuntas connects them. A task belongs to a project, a project feeds a goal, a study
session counts toward a course, an exam lands on the calendar, and one analytics layer
reads all of it. A Next.js 15 frontend talks to a headless Laravel 12 API, and the data
is isolated per user.

| Module | What it does |
|---|---|
| **Tasks** | Kanban, table, list and timeline views. Subtasks, dependencies, recurrence, bulk actions |
| **Projects** | Milestones with automatic progress rollup from linked tasks |
| **Habits** | Daily, weekday, weekly or custom schedules. Streaks and freeze tokens |
| **Goals (OKR)** | Objectives with weighted key results, linked to tasks and projects |
| **Learning (LMS)** | Courses, modules, lessons, notes, and a Pomodoro study timer |
| **Examinations** | Question banks, 5 question types, auto-grading with partial scoring |
| **Analytics** | Productivity and learning reports, rule-based insights, user-isolated CSV export |
| **Notifications** | Deadline and habit reminders, quiet hours, idempotent deduplication |

**Exams are built to resist leaks.** Answers are sanitized while an attempt is running,
the exam state is snapshotted when it starts, progress syncs every 30 seconds, and
review is only available after submission.

**Insights are deterministic.** Overdue, slump, momentum and near-goal alerts come from
transparent rules, not a model. Learning effort (activity) and learning results
(attainment) are reported separately.

### Try it

```sh
git clone https://github.com/Neideav/Tuntas.git && cd Tuntas
composer install && npm install
cp .env.example .env && php artisan key:generate && php artisan migrate
npm run dev
```
Verify: the app opens at `http://localhost:3000` and the API answers at `http://localhost:8000/api/v1`.

Production runs behind a single Nginx gateway with SSL via `./scripts/setup-ssl.sh <domain> <email>`.
Ports 3000 and 8000 are never exposed to the host. See [Docker deployment](#docker-deployment).

---

## Module integration map

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   TUNTAS WORKSPACE                                     │
└────────────────────────────────────────────────────────────────────────────────────────┘
          │                                 │                                 │
          ▼                                 ▼                                 ▼
┌──────────────────┐              ┌──────────────────┐              ┌──────────────────┐
│ Task Management  │◄────────────►│Project Management│◄────────────►│ Goal Management  │
│ • Kanban / Table │  Belongs To  │ • Milestones     │  Linked To   │ • OKR Objectives │
│ • Recurrence     │              │ • Auto Progress  │              │ • Key Results    │
│ • Dependencies   │              │ • Health Status  │              │ • Weighted Rollup│
└─────────┬────────┘              └─────────┬────────┘              └─────────┬────────┘
          │                                 │                                 │
          │ Due Dates                       │ Deadlines                       │ Target Dates
          ▼                                 ▼                                 ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              Unified Calendar & Scheduling                             │
│                  (Tasks, Projects, Habit Logs, Sessions & Examinations)                │
└────────────────────────────────────────────────────────────────────────────────────────┘
          ▲                                 ▲                                 ▲
          │ Scheduled Exams                 │ Daily Streaks                   │ Focus Sessions
          │                                 │                                 │
┌─────────┴────────┐              ┌─────────┴────────┐              ┌─────────┴────────┐
│   Examination    │              │  Habit Tracking  │              │ Learning (LMS)   │
│ • Question Banks │              │ • Multi-Freq     │              │ • Course/Lessons │
│ • Anti-Leak Exam │              │ • Freeze Tokens  │              │ • Study Timer    │
│ • Auto-Grading   │              │ • Consistency %  │              │ • Active Session │
└─────────┬────────┘              └─────────┬────────┘              └─────────┬────────┘
          │                                 │                                 │
          └────────────────────────┬────────┴─────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        Analytics & Rule-Based Intelligence                             │
│       • Productivity Analytics (Velocity, Completion Rates, Planned vs Completed)      │
│       • Learning Analytics (Effort Activity vs Outcome Attainment Separation)          │
│       • Question Difficulty Distribution (Easy / Medium / Hard Classification)         │
│       • Transparent Deterministic Insights (Overdue, Slump, Momentum, Near-Goal)       │
│       • RFC 4180 User-Isolated CSV Export                                              │
└──────────────────────────────────┬─────────────────────────────────────────────────────┘
                                   │ Triggers
                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                     Automated Multi-Domain Notification Engine                         │
│ • Lifecycle: In-App, Read, Archive / Unarchive, Category Filters                      │
│ • Reminders: Tasks (<24h), Projects (<48h), Exams (<48h), Goals (<72h), Habits (Today)│
│ • Quiet Hours Respect (E.g. 23:00 - 06:00) & 24h-72h Idempotent Deduplication          │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

## Key modules

- **Authentication and multi-tenancy.** Registration, token issuance and session control
  through Laravel Sanctum, with salted password hashing. Cross-tenant reads or writes
  return `403 Forbidden`.
- **Dashboard.** Today's tasks, active projects, habit check-ins, OKR snapshot, exam
  countdown and an insights banner in one view.
- **Tasks.** Four views (Kanban with HTML5 drag-and-drop and optimistic reordering, Table,
  List, Timeline). Subtasks, priorities (`urgent`, `high`, `medium`, `low`), categories,
  tags, dependencies (`blocked_by` / `blocking`), bulk actions, and recurring tasks
  (`daily`, `weekly`, `monthly`) that spawn automatically.
- **Projects.** Multi-phase initiatives. Progress is calculated deterministically from
  linked task completions and milestone deliverables.
- **Habits.** Daily, weekday, weekly or custom-day schedules, numeric and boolean
  measurements, current and best streaks, and freeze tokens that protect a streak on a
  missed day.
- **Goals and OKRs.** Objectives with measurable key results, custom units, confidence
  levels and weighted rollups linked to tasks and projects.
- **Learning (LMS).** Course, module and lesson structure with rich content, resource
  URLs, study notes, and a Pomodoro timer that logs focus sessions.
- **Examinations.** Question banks with `multiple_choice_single`,
  `multiple_choice_multiple`, `true_false`, `short_answer` and `essay` questions.
  Anti-leak answer sanitization during attempts, 30s autosync heartbeats, proctoring
  violation alerts, server-side auto-grading with partial scoring, and review guards
  after submission.
- **Analytics.** Date ranges (`today`, `this_week`, `this_month`, `last_30_days`,
  `custom`), activity versus attainment for learning, exam difficulty classification,
  and user-isolated CSV export.
- **Notifications.** Per-module preferences, quiet hours, and a CLI scanner
  (`php artisan reminders:generate`) with idempotent deduplication.

## Quickstart

### Requirements

- **PHP**: 8.2 or 8.3+ with `pdo_sqlite`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`
- **Node.js**: 18.18+ or 20+ (Next.js 15 compatible)
- **Composer**: 2.x
- **Package manager**: `npm` or `pnpm`

### Install

```bash
# 1. Clone
git clone https://github.com/Neideav/Tuntas.git
cd Tuntas

# 2. Backend dependencies
composer install

# 3. Frontend dependencies
npm install

# 4. Environment
cp .env.example .env
php artisan key:generate

# 5. Migrate and seed default data
php artisan migrate

# 6. Typecheck and build the frontend
npm run typecheck
npm run build

# 7. Start both dev servers
npm run dev
```

- **Frontend (Next.js)**: `http://localhost:3000`
- **Backend API (Laravel)**: `http://localhost:8000/api/v1`

### Environment variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `APP_NAME` | `Tuntas` | Application name shown in emails and headers |
| `APP_ENV` | `local` | Environment mode (`local`, `production`) |
| `APP_KEY` | *(generated)* | Encryption key (`php artisan key:generate`) |
| `APP_DEBUG` | `true` | Debug flag, must be `false` in production |
| `APP_URL` | `http://localhost:8000` | Backend API URL |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | Public API endpoint used by the Next.js client |
| `DB_CONNECTION` | `sqlite` | Database driver |
| `DB_DATABASE` | `database/database.sqlite` | SQLite file location |
| `QUEUE_CONNECTION` | `database` | Queue driver (`sync`, `database`, `redis`) |
| `SESSION_DRIVER` | `database` | Session storage driver |

## Production scheduler and queue

### Cron (reminders and deadline scanner)

```bash
crontab -e
```

```bash
* * * * * cd /path/to/tuntas && php artisan schedule:run >> /dev/null 2>&1
```

Scheduled in `routes/console.php`:

- `reminders:generate` runs hourly with overlap protection. It scans tasks (<24h),
  projects (<48h), exams (<48h) and habits.

### Supervisor (queue worker)

Create `/etc/supervisor/conf.d/tuntas-worker.conf`:

```ini
[program:tuntas-worker]
process_name=%(program_name)s_%(process_num)02d
command=php /path/to/tuntas/artisan queue:work --sleep=3 --tries=3 --max-time=3600
autostart=true
autorestart=true
stopasgroup=true
killasgroup=true
user=www-data
numprocs=2
redirect_stderr=true
stdout_logfile=/path/to/tuntas/storage/logs/worker.log
stopwaitsecs=3600
```

```bash
sudo supervisorctl reread
sudo supervisorctl update
sudo supervisorctl start tuntas-worker:*
```

## Testing

```bash
# Backend unit and feature tests (79 tests, 702 assertions)
php artisan test

# 19-step end-to-end user journey
php artisan test --filter=FullIntegrationAndUserJourneyE2ETest

# Frontend TypeScript contract check
npm run typecheck

# Frontend linter
npm run lint

# Production build
npm run build
```

## API

Base path: `/api/v1`

### Authentication and user

- `POST /auth/register`: create an account and issue a Sanctum bearer token
- `POST /auth/login`: authenticate and receive a token
- `POST /auth/logout`: revoke the active token
- `GET /auth/me`: authenticated profile
- `PUT /auth/profile`: update name, email, timezone
- `PUT /auth/password`: change password
- `POST /auth/forgot-password`: create a password reset token
- `POST /auth/reset-password`: reset a password with a token

### Tasks and projects

- `GET /tasks` | `POST /tasks` | `PUT /tasks/{id}` | `DELETE /tasks/{id}`
- `PATCH /tasks/{id}/toggle`: toggle status (`todo` and `completed`)
- `POST /tasks/bulk`: bulk complete, delete, priority update
- `POST /tasks/{id}/subtasks` | `PATCH /subtasks/{id}/toggle` | `DELETE /subtasks/{id}`
- `GET /projects` | `POST /projects` | `PUT /projects/{id}` | `DELETE /projects/{id}`
- `POST /projects/{id}/milestones` | `PATCH /projects/{id}/milestones/{mid}/toggle`

### Habits and goals

- `GET /habits` | `POST /habits` | `PUT /habits/{id}` | `DELETE /habits/{id}`
- `POST /habits/{id}/toggle`: check in for a date, with streak calculation
- `POST /habits/{id}/freeze`: apply a freeze token to preserve a streak
- `GET /habits/{id}/history`: 30-day log history
- `GET /goals` | `POST /goals` | `PUT /goals/{id}` | `DELETE /goals/{id}`
- `POST /goals/{id}/milestones`: add a measurable key result with weight
- `PATCH /milestones/{id}`: update a key result value and trigger goal rollup

### Learning and examinations

- `GET /courses` | `POST /courses` | `PUT /courses/{id}` | `DELETE /courses/{id}`
- `POST /courses/{id}/modules` | `POST /modules/{id}/lessons` | `PATCH /lessons/{id}/toggle`
- `POST /learning-sessions/start` | `POST /learning-sessions/{id}/complete`
- `GET /question-banks` | `POST /question-banks` | `POST /question-banks/{id}/questions`
- `GET /exam-blueprints` | `POST /exam-blueprints` | `POST /exam-blueprints/{id}/attach-questions`
- `POST /exam-blueprints/{id}/start`: begin an attempt with an anti-leak snapshot
- `POST /exam-attempts/{id}/sync`: heartbeat answer sync
- `POST /exam-attempts/{id}/submit`: atomic grading and evaluation
- `GET /exam-attempts/{id}/review`: post-submission review with explanations

### Analytics and reporting

- `GET /analytics/productivity?range={today|this_week|this_month|last_30_days|custom}`
- `GET /analytics/learning?range={...}&course_id={id}`
- `GET /analytics/export?type={productivity|tasks|projects|learning|exams}`: stream CSV

### Notifications and schedule

- `GET /notifications` | `PATCH /notifications/{id}/read` | `PATCH /notifications/{id}/archive`
- `GET /notifications/preferences` | `PUT /notifications/preferences`
- `POST /notifications/check-reminders`: on-demand idempotent scan
- `GET /calendar/events?start={iso}&end={iso}`: unified cross-module schedule

## Docker deployment

Tuntas runs in production behind a single Nginx gateway.

```
                       Internet (Browser Clients)
                                  │
                                  ▼
                   ┌─────────────────────────────┐
                   │   Public Port 80 / 443      │
                   └──────────────┬──────────────┘
                                  │
                   ┌──────────────▼──────────────┐
                   │    Container: tuntas-nginx  │
                   │    (Nginx Alpine Gateway)   │
                   └──────┬───────────────┬──────┘
                          │               │
         location /       │               │ location /api/
                          ▼               ▼
                   ┌──────────────┐┌──────────────┐
                   │ Next.js Web  ││ Laravel API  │
                   │ Port 3000    ││ Port 8000    │
                   │ (Internal)   ││ (Internal)   │
                   └──────────────┘└──────────────┘
                    (Bridge Network: tuntas-network)
                    (Ports 3000 & 8000 NEVER exposed to host)
```

- **One public gateway.** Nginx on ports 80 and 443 handles all client traffic.
- **Direct IP access.** `http://IP-VPS` works out of the box, no `:3000` or `:8000`.
- **Domain and SSL.** `./scripts/setup-ssl.sh <domain> <email>` provisions Let's Encrypt
  certificates, enables HTTP to HTTPS redirects, and sets up daily renewal.
- **Zero port exposure.** Ports 3000 and 8000 stay inside the Docker bridge network.
- **Health check.** `/api/v1/health` verifies database PDO connectivity every 30s.
- **Entrypoint lifecycle.**
  1. Database connection retry loop (up to 30 attempts, 2s interval)
  2. Isolated atomic migrations (`php artisan migrate --force --isolated`)
  3. Production route and config cache warmup
  4. Background queue worker auto-spawn
  5. Graceful shutdown trap on `SIGTERM` / `SIGINT`

Server provisioning and AWS setup: [DEPLOYMENT.md](./DEPLOYMENT.md).

## Deploy on AWS (Docker)

Step-by-step flow for a fresh Ubuntu EC2 instance. Open ports 22, 80 and 443 in the
instance security group first. Run as root, or prefix each command with `sudo`.

### 1. Install packages and Docker

```bash
apt update
apt upgrade -y
apt install -y mariadb-client git curl ca-certificates
install -m 0755 -d /etc/apt/keyrings

# Add the Docker apt repository
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

# Install Docker
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker --version
docker compose version

# Run docker without sudo (log out and back in for this to take effect)
usermod -aG docker $USER
docker ps
```

### 2. Clone and configure

```bash
mkdir -p /var/www
git clone https://github.com/Neideav/Tuntas.git /var/www/tuntas
chown -R $USER:$USER /var/www/tuntas
cd /var/www/tuntas
cp .env.example .env
nano .env
```

### 3. Build and start

```bash
docker compose build
docker compose up -d
docker compose ps
```

### 4. Initialize the app

```bash
# Prints a key. Paste it into APP_KEY in .env, then restart.
docker compose exec app php artisan key:generate --show

# Apply migrations. Never use migrate:fresh on a live database, it drops every table.
docker compose exec app php artisan migrate --force

docker compose exec app php artisan config:cache
docker compose exec app php artisan route:cache
docker compose exec app php artisan view:cache
docker compose restart
docker ps
```

### 5. Firewall and SSL

```bash
# Allow SSH before enabling the firewall, or you lock yourself out
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
ufw status

# Set server_name to your server IP or domain
nano docker/nginx/conf.d/default.conf
docker compose exec nginx nginx -t
docker compose restart nginx

# Issue a short-lived Let's Encrypt certificate for the server IP
docker compose run --rm --entrypoint certbot certbot certonly \
  --webroot \
  --webroot-path /var/www/certbot \
  --preferred-profile shortlived \
  --ip-address <SERVER_IP> \
  --cert-name <SERVER_IP> \
  --agree-tos \
  -m <your-email>

docker compose run --rm --entrypoint certbot certbot certificates

# Enable the HTTPS server block
cp docker/nginx/conf.d/ssl.conf.example docker/nginx/conf.d/ssl.conf
nano docker/nginx/conf.d/ssl.conf
docker compose exec nginx nginx -t
docker compose restart nginx

docker compose exec app php artisan config:clear
docker compose exec app php artisan config:cache
```

For a domain instead of an IP, use `./scripts/setup-ssl.sh <domain> <email>` from
[Docker deployment](#docker-deployment). More detail: [DEPLOYMENT.md](./DEPLOYMENT.md).

## Backup and recovery

**AWS RDS automated backups and PITR.** Enable daily automated backups with 7 to 35 days
of retention. Point-in-time recovery restores the database to any second inside that window.

**Logical dumps.**

```bash
# Dump
mysqldump -h YOUR_RDS_ENDPOINT -u admin -p --single-transaction --routines --triggers tuntas | gzip > tuntas-backup-$(date +%F).sql.gz

# Restore
gunzip < tuntas-backup-2026-11-24.sql.gz | mysql -h YOUR_RDS_ENDPOINT -u admin -p tuntas
```

**Persistent volumes.** User uploads, logs and framework caches live in a named volume.

```bash
docker run --rm -v tuntas_app-storage:/data -v $(pwd):/backup alpine tar czf /backup/storage-backup-$(date +%F).tar.gz /data
```

## Troubleshooting

| Issue | Root cause | Solution |
| :--- | :--- | :--- |
| `EPERM: operation not permitted` on Windows `src/.next` during build | A running `npm run dev` holds file locks on generated types | Stop the dev server before `npm run build`, or run `npm run clean:next` |
| `Target [Illuminate\Contracts\Console\Kernel] is not instantiable` in tests | Laravel 12 app builder has no Kernel singleton binding | Call `->withKernels()` in `bootstrap/app.php` before `withRouting()` |
| Reminders not generated during a test or scan | Current time falls inside the user's Quiet Hours | Check `quiet_hours_start` and `quiet_hours_end` at `/api/v1/notifications/preferences` |
| CORS or Unauthenticated error from Next.js | `NEXT_PUBLIC_API_URL` points to the wrong port | Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` in `.env` |

## Documentation

- [Release notes](./RELEASE_NOTES.md): v2.0.0-GA highlights, pre-flight checklist, rollback
  procedures and known limitations
- [Changelog](./CHANGELOG.md): all major, minor and patch revisions
- [Deployment guide](./DEPLOYMENT.md): AWS EC2, AWS RDS MariaDB, Nginx with Let's Encrypt
  SSL, and Application Load Balancers

## License

[MIT](./LICENSE).
