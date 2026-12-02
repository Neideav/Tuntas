# Tuntas Production Deployment Guide — AWS EC2 & AWS RDS MariaDB

This document is the official DevOps guide for deploying **Tuntas** to production (AWS EC2 Ubuntu 22.04/24.04 LTS & AWS RDS MariaDB) using **Docker Compose**, **Nginx Reverse Proxy**, and **Let's Encrypt SSL**.

Once deployed, the application is accessible directly without specifying port `:3000` or `:8000`:
- **Direct Access via EC2 Public IP**: `http://EC2_PUBLIC_IP` or `https://EC2_PUBLIC_IP`
- **Direct Access via Domain / Subdomain**: `https://tuntas.id` or `https://app.tuntas.id`

---

## Container & Network Architecture Overview

```
                          Internet (Client Browser)
                                     │
                                     ▼
                      ┌─────────────────────────────┐
                      │     Public Ports: 80 & 443  │
                      └──────────────┬──────────────┘
                                     │
                      ┌──────────────▼──────────────┐
                      │   Service: tuntas-nginx     │
                      │   (Reverse Proxy & SSL)     │
                      └──────┬───────────────┬──────┘
                             │               │
            Frontend Routing │               │ Backend FastCGI Routing
            location /       │               │ location /api/
                             ▼               ▼
                      ┌──────────────┐┌──────────────┐
                      │ Next.js Web  ││ PHP-FPM 8.3  │
                      │ Port: 3000   ││ Port: 9000   │
                      │ (Internal)   ││ (Internal)   │
                      └──────────────┘└──────────────┘
                       ▲              ▲
                       └──────┬───────┘
                              │ Bridge Network: tuntas-network
                              │ (Ports 3000 & 9000 are NOT exposed publicly)
                              ▼
                      ┌─────────────────────────────┐
                      │ AWS RDS / MariaDB Database  │
                      │ (TLS/SSL: global-bundle.pem)│
                      └─────────────────────────────┘
```

- **Single Public Gateway**: Only `tuntas-nginx` exposes ports `80` (HTTP) and `443` (HTTPS).
- **Isolated Ports**: Next.js (`3000`) and PHP-FPM (`9000`) are only accessible on the internal Docker bridge network (`tuntas-network`).
- **Direct IP Access**: Requests to the EC2 public IP work over HTTP before SSL is enabled, and over HTTPS once the short-lived IP certificate is configured.
- **Automatic SSL / HTTPS**: Requests with SSL enabled are served over HTTP/2 and TLS 1.2/1.3.

---

## A. AWS EC2 Preparation

1. **Launch an EC2 Instance**:
   - **AMI**: Ubuntu Server 24.04 LTS or 22.04 LTS (64-bit x86_64).
   - **Instance Type**: Minimum `t3.small` (2 vCPU, 2 GB RAM) or recommended `t3.medium` (2 vCPU, 4 GB RAM) for faster Next.js builds.
   - **Storage (EBS)**: 25–40 GB General Purpose SSD (`gp3`).
   - **Key Pair**: Select or create an SSH key pair (`.pem`).

2. **Connect to the EC2 Server via SSH**:
   ```bash
   ssh -i /path/to/keypair.pem ubuntu@EC2_PUBLIC_IP
   ```

---

## B. Security Group Configuration

Configure AWS Security Groups in the AWS Management Console for EC2 and RDS.

### 1. EC2 Security Group Inbound Rules (`sg-ec2-tuntas`):
| Type | Protocol | Port Range | Source | Description |
| :--- | :--- | :--- | :--- | :--- |
| **SSH** | TCP | 22 | `YOUR_ADMIN_IP/32` | Secure terminal access |
| **HTTP** | TCP | 80 | `0.0.0.0/0` | Public web access & Certbot ACME challenge |
| **HTTPS** | TCP | 443 | `0.0.0.0/0` | Encrypted TLS web access |

> **SECURITY WARNING**: Ensure ports `3000`, `8000`, and `3306` are **NOT** opened in the EC2 Inbound Rules.

### 2. RDS Security Group Inbound Rules (`sg-rds-tuntas`):
| Type | Protocol | Port Range | Source | Description |
| :--- | :--- | :--- | :--- | :--- |
| **MySQL/Aurora** | TCP | 3306 | `sg-ec2-tuntas` (EC2 Security Group) | Database access restricted to EC2 only |

---

## C. Host Preparation & Add Docker Repo

Run the following commands on the Ubuntu host (as `root` or with `sudo`):

```bash
apt update
apt upgrade -y
apt install -y mariadb-client git curl ca-certificates
install -m 0755 -d /etc/apt/keyrings

# ADD DOCKER REPO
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
```

---

## D. Install Docker

```bash
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker --version
docker compose version

usermod -aG docker $USER
docker ps
```

> **Note**: If running as a non-root user (such as `ubuntu`), run `newgrp docker` or log out and back in after `usermod -aG docker $USER`.

---

## E. Create AWS RDS Database

1. **Test Network Connectivity to AWS RDS**:
   ```bash
   nc -zv YOUR_RDS_ENDPOINT.rds.amazonaws.com 3306
   ```

2. **Create the `tuntas` Database Schema**:
   ```bash
   mariadb -h YOUR_RDS_ENDPOINT.rds.amazonaws.com -P 3306 -u admin -p -e "CREATE DATABASE IF NOT EXISTS tuntas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```

3. **Verify Database**:
   ```bash
   mariadb -h YOUR_RDS_ENDPOINT.rds.amazonaws.com -P 3306 -u admin -p -e "SHOW DATABASES LIKE 'tuntas';"
   ```

---

## F. Clone GitHub Repository & Configure `.env`

```bash
mkdir -p /var/www
git clone https://github.com/Neideav/Tuntas.git /var/www/tuntas
chown -R $USER:$USER /var/www/tuntas
cd /var/www/tuntas
cp .env.example .env
nano .env
```

### Required Production `.env` Settings:
```env
APP_NAME="Tuntas"
APP_ENV=production
APP_DEBUG=false
APP_TIMEZONE=Asia/Jakarta

# =============================================================================
# URL & SESSION MODE
# =============================================================================
# --- MODE 1: Direct Access via EC2 Public IP (HTTP) ---
APP_URL=http://EC2_PUBLIC_IP
FRONTEND_URL=http://EC2_PUBLIC_IP
CORS_ALLOWED_ORIGINS=http://EC2_PUBLIC_IP
SANCTUM_STATEFUL_DOMAINS=EC2_PUBLIC_IP,localhost,127.0.0.1
SESSION_SECURE_COOKIE=false  # Must be false over plain HTTP so browsers accept session cookies

# --- MODE 2: HTTPS Access (via IP SSL or Domain SSL) ---
# Enable after configuring SSL in Nginx:
# APP_URL=https://EC2_PUBLIC_IP
# FRONTEND_URL=https://EC2_PUBLIC_IP
# CORS_ALLOWED_ORIGINS=https://EC2_PUBLIC_IP
# SANCTUM_STATEFUL_DOMAINS=EC2_PUBLIC_IP,localhost,127.0.0.1
# SESSION_SECURE_COOKIE=true   # Must be true over HTTPS for Secure Cookie protection

# Next.js Build Variables
NEXT_PUBLIC_APP_NAME="Tuntas"
NEXT_PUBLIC_APP_ENV=production
NEXT_PUBLIC_API_URL=/api/v1
INTERNAL_API_URL=http://127.0.0.1:8000/api/v1

# AWS RDS MariaDB Connection
DB_CONNECTION=mariadb
DB_HOST=YOUR_RDS_ENDPOINT.rds.amazonaws.com
DB_PORT=3306
DB_DATABASE=tuntas
DB_USERNAME=admin
DB_PASSWORD=YOUR_STRONG_PASSWORD

# AWS RDS SSL Configuration
MYSQL_ATTR_SSL_CA=/etc/ssl/certs/global-bundle.pem
DB_SSL_VERIFY_CERT=true

# Cache, Session, & Queue Drivers
CACHE_STORE=database
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax
QUEUE_CONNECTION=database

# Reverse Proxy Trust
TRUSTED_PROXIES=*
```

---

## G. Generate Persistent `APP_KEY`

The `APP_KEY` encryption key **should be generated once in the host `.env` file** before starting containers so user sessions and encrypted tokens remain valid across container restarts:

```bash
docker run --rm -v $(pwd):/app -w /app composer:2 php -r '
  $key = "base64:" . base64_encode(random_bytes(32));
  $envFile = ".env";
  $content = file_get_contents($envFile);
  if (preg_match("/^APP_KEY=.*$/m", $content)) {
    $content = preg_replace("/^APP_KEY=.*$/m", "APP_KEY=" . $key, $content);
  } else {
    $content .= "\nAPP_KEY=" . $key;
  }
  file_put_contents($envFile, $content);
  echo "Persistent APP_KEY generated: " . $key . PHP_EOL;
'
```

Alternatively, `deploy.sh` automatically detects and generates `APP_KEY` if missing.

---

## H. Build App & Start Docker Compose

```bash
docker compose build
docker compose up -d
docker compose ps
```

Running containers:
1. `tuntas` (`app`): Unified application container managed by Supervisord (PID 1):
   - **PHP-FPM 8.3**: Internal port `9000` (dynamic FastCGI pool, ~40MB RAM/worker).
   - **Next.js 15 Web**: Internal port `3000` (Node.js SSR runtime, ~180-250MB RAM).
   - **Queue Worker Daemon**: Auto-restarting database queue worker (`--sleep=3 --tries=3 --max-time=3600`, ~60-80MB RAM).
   - **Laravel Scheduler Daemon**: Runs scheduled tasks (`reminders:generate`) every minute with an exclusive `flock`, logs to `/var/www/html/storage/logs/scheduler.log`, and updates `/var/www/html/storage/framework/scheduler_heartbeat.txt`.
   - **Graceful Shutdown**: Handles `SIGTERM`/`SIGINT`, invokes `queue:restart`, and waits for child processes (`stopasgroup=true`, `killasgroup=true`).
   - **Memory Budgeting**: On EC2 `t3.small` (2 GB RAM), configure `PHP_FPM_MAX_CHILDREN` (e.g., `12`–`16`) in `.env` to avoid OOM kills under load.
2. `tuntas-nginx` (`nginx`): Reverse proxy on public ports `80` and `443` (FastCGI routing to `app:9000` and frontend proxy to `app:3000`).
3. `tuntas-certbot` (`certbot`): Handles SSL certificate issuance and renewal.

---

## I. Migrate Services & Cache Laravel

```bash
docker compose exec app php artisan key:generate --show
docker compose exec app php artisan migrate:fresh --force
docker compose exec app php artisan config:cache
docker compose exec app php artisan route:cache
docker compose exec app php artisan view:cache
docker compose restart
docker ps
```

> **Note**: Use `migrate:fresh --force` only during initial setup on an empty database. For updates on an existing production database, use `php artisan migrate --force`.

---

## J. Verify Frontend & Backend Health

1. **Test Frontend Access**:
   ```bash
   curl -I http://localhost
   # Or from your local machine:
   curl -I http://EC2_PUBLIC_IP
   ```
   Expected output: `HTTP/1.1 200 OK` with `X-Powered-By: Next.js`.

2. **Test Backend Health Check**:
   ```bash
   curl -i http://localhost/api/v1/health
   ```
   Expected JSON response (`HTTP 200 OK`):
   ```json
   {
     "status": "ok",
     "health": "healthy",
     "system": "Tuntas API",
     "version": "2.0.0",
     "environment": "production",
     "timestamp": "2026-11-24T12:00:00Z",
     "services": {
       "database": "connected",
       "scheduler": "active",
       "queue": "active"
     }
   }
   ```

---

## K. SSL Setup (UFW, Nginx & Certbot Short-Lived IP Certificate)

1. **Enable Firewall Ports (UFW)**:
   ```bash
   ufw status
   ufw enable
   ufw allow 80/tcp
   ufw allow 443/tcp
   ```

2. **Verify & Restart HTTP Nginx Configuration**:
   ```bash
   nano docker/nginx/conf.d/default.conf
   docker compose exec nginx nginx -t
   docker compose restart nginx
   ```

3. **Issue SSL Certificate via Certbot** (replace `IP` with your EC2 public IP address):
   ```bash
   docker compose run --rm --entrypoint certbot certbot certonly \
     --webroot \
     --webroot-path /var/www/certbot \
     --preferred-profile shortlived \
     --ip-address IP \
     --cert-name IP \
     --agree-tos \
     -m nvaldymaulana@gmail.com
   ```

4. **Enable HTTPS Nginx Configuration & Refresh Laravel Config**:
   ```bash
   docker compose run --rm --entrypoint certbot certbot certificates
   cp docker/nginx/conf.d/ssl.conf.example docker/nginx/conf.d/ssl.conf
   nano docker/nginx/conf.d/ssl.conf
   docker compose exec nginx nginx -t
   docker compose restart nginx
   docker compose exec app php artisan config:clear
   docker compose exec app php artisan config:cache
   ```

---

## L. Production Troubleshooting Guide

### 1. Database Connection Timeout / Refused
- **Symptom**: `Failed to connect to database at ... after 30 attempts. Aborting startup.`
- **Cause**: RDS Security Group does not allow port `3306` from the EC2 Security Group, or database credentials are incorrect.
- **Resolution**:
  1. Verify RDS Security Group inbound rules allow `MySQL/Aurora` (`3306`) from `sg-ec2-tuntas`.
  2. Test connection from the EC2 host: `mariadb -h YOUR_RDS_ENDPOINT -u admin -p`.
  3. Verify `DB_*` variables in `.env`.

### 2. RDS SSL Certificate Verification Failure
- **Symptom**: `SQLSTATE[HY000] [2002] ... SSL certificate validation failed`.
- **Cause**: Missing or misconfigured CA certificate path.
- **Resolution**:
  1. The Tuntas Docker image bundles the Amazon Root CA at `/etc/ssl/certs/global-bundle.pem`.
  2. Ensure `.env` includes:
     ```env
     MYSQL_ATTR_SSL_CA=/etc/ssl/certs/global-bundle.pem
     DB_SSL_VERIFY_CERT=true
     ```

### 3. Stuck Migration Lock (`Isolated migration lock`)
- **Symptom**: Startup logs show an active migration lock warning.
- **Cause**: Container was stopped abruptly during an active migration.
- **Resolution**:
  ```bash
  docker compose exec app php artisan cache:forget "illuminate:migrations"
  docker compose exec app php artisan migrate --force
  ```

### 4. Permission Denied on Storage / Logs
- **Symptom**: `The stream or file ".../storage/logs/laravel.log" could not be opened: Permission denied`.
- **Resolution**:
  ```bash
  docker compose exec -u root app chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache
  docker compose exec -u root app chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache
  ```

### 5. Inspect Application Logs in Real Time
```bash
# All stack logs
docker compose logs -f

# Laravel logs only
docker compose exec app tail -n 100 /var/www/html/storage/logs/laravel.log

# Nginx reverse proxy logs
docker compose logs -f nginx
```

---

## M. Safe Rollback Procedure

If a new release introduces issues in production:

1. **Revert Code to Previous Commit**:
   ```bash
   git log --oneline -n 5
   git checkout <PREVIOUS_COMMIT_HASH>
   ```

2. **Roll Back Database (If Required)**:
   ```bash
   docker compose exec app php artisan migrate:rollback --step=1 --force
   ```

3. **Rebuild & Restart Containers**:
   ```bash
   docker compose down
   docker compose build --no-cache
   docker compose up -d
   ```

4. **Verify Health Check**:
   ```bash
   docker compose ps
   curl -i http://localhost/api/v1/health
   ```
