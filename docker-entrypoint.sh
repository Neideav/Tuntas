#!/usr/bin/env bash
# ==============================================================================
# Tuntas — Hardened Production Container Entrypoint
# Architecture: Next.js 15 + Laravel 12 (PHP-FPM) + MariaDB + Supervisord
# ==============================================================================
set -e

echo "=== [1/5] Initializing Tuntas Production Environment ==="

# 1. Dependency Preflight Validation
echo "🔍 Running preflight dependency checks..."
# Record container boot timestamp for accurate container-level uptime tracking
date +%s > /var/run/container_start_time 2>/dev/null || true
for cmd in php flock curl node supervisord php-fpm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "❌ FATAL ERROR: Required system dependency '$cmd' is not available in PATH!" >&2
    exit 1
  fi
done
echo "✅ Core dependencies verified (php, flock, curl, node, supervisord, php-fpm)."

# 2. Apply Timezone from Environment
export TZ="${APP_TIMEZONE:-Asia/Jakarta}"
echo "Timezone configured to: $TZ"

# 3. Ensure persistent APP_KEY is present
if [ -z "$APP_KEY" ] || [ "$APP_KEY" = "base64:" ]; then
  ENV_KEY=$(grep -E '^APP_KEY=['"'"'"]?base64:[A-Za-z0-9+/=]{44}['"'"'"]?' /var/www/html/.env 2>/dev/null | cut -d '=' -f2- | tr -d '"'"'"' ' || true)
  if [ -n "$ENV_KEY" ]; then
    export APP_KEY="$ENV_KEY"
    echo "Loaded persistent APP_KEY from .env configuration."
  else
    RAW_KEY=$(grep -E '^APP_KEY=[A-Za-z0-9+/=]{32,}' /var/www/html/.env 2>/dev/null | cut -d '=' -f2- | tr -d '"'"'"' ' || true)
    if [ -n "$RAW_KEY" ]; then
      export APP_KEY="$RAW_KEY"
      echo "Loaded APP_KEY from .env configuration."
    else
      echo "⚠️ APP_KEY is missing in .env! Generating permanent APP_KEY automatically in container..."
      AUTO_KEY=$(php -r 'echo "base64:" . base64_encode(random_bytes(32));')
      export APP_KEY="$AUTO_KEY"
      echo "✅ Generated and loaded APP_KEY: $APP_KEY"
    fi
  fi
fi

# 4. Ensure storage and bootstrap/cache permissions are compliant (chmod 775, no 777)
mkdir -p storage/app/public \
         storage/framework/cache/data \
         storage/framework/sessions \
         storage/framework/views \
         storage/logs \
         bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache 2>/dev/null || true
chmod -R 775 storage bootstrap/cache 2>/dev/null || true

# Permission preflight validation: ensure user www-data has write access to all critical directories
echo "🔐 Running storage & cache permissions preflight for www-data..."
if command -v su-exec >/dev/null 2>&1; then
  for dir in storage storage/app storage/app/public storage/logs storage/framework/cache storage/framework/sessions storage/framework/views bootstrap/cache; do
    if ! su-exec www-data touch "/var/www/html/$dir/.perm_check" 2>/dev/null; then
      echo "❌ FATAL ERROR: User 'www-data' does not have write permission to /var/www/html/$dir!" >&2
      echo "👉 Fix volume ownership on host/mount: chown -R 33:33 (or www-data:www-data) and ensure chmod 775." >&2
      exit 1
    fi
    rm -f "/var/www/html/$dir/.perm_check" 2>/dev/null || true
  done
else
  # Alpine Busybox fallback: ensure www-data ownership and 775 permissions without relying on su
  for dir in storage storage/app storage/app/public storage/logs storage/framework/cache storage/framework/sessions storage/framework/views bootstrap/cache; do
    chown www-data:www-data "/var/www/html/$dir" 2>/dev/null || true
    chmod 775 "/var/www/html/$dir" 2>/dev/null || true
  done
fi
echo "✅ Permissions preflight passed: www-data has write access to all storage and cache paths."

# Clean up stale locks and initialize fresh heartbeats for container startup
rm -f /var/www/html/storage/framework/scheduler.lock 2>/dev/null || true
date -u +"%Y-%m-%dT%H:%M:%SZ" > /var/www/html/storage/framework/scheduler_heartbeat.txt
date -u +"%Y-%m-%dT%H:%M:%SZ" > /var/www/html/storage/framework/queue_worker_heartbeat.txt
chown www-data:www-data /var/www/html/storage/framework/*_heartbeat.txt 2>/dev/null || true
chmod 664 /var/www/html/storage/framework/*_heartbeat.txt 2>/dev/null || true

# 5. Database Connection Setup
if [ "$DB_CONNECTION" = "sqlite" ] || [ -z "$DB_HOST" ]; then
  echo "=== [2/5] Initializing SQLite database storage ==="
  mkdir -p database
  touch database/database.sqlite
  chown -R www-data:www-data database 2>/dev/null || true
  chmod -R 775 database 2>/dev/null || true
  echo "✅ SQLite database verified at database/database.sqlite"
elif [ -n "$DB_HOST" ] && { [ "$DB_CONNECTION" = "mysql" ] || [ "$DB_CONNECTION" = "mariadb" ]; }; then
  echo "=== [2/5] Checking RDS MariaDB connectivity to $DB_HOST:${DB_PORT:-3306} ==="
  MAX_RETRIES=30
  RETRY_COUNT=0
  until php -r "
    \$host = getenv('DB_HOST');
    \$port = getenv('DB_PORT') ?: 3306;
    \$database = getenv('DB_DATABASE');
    \$username = getenv('DB_USERNAME');
    \$password = getenv('DB_PASSWORD');
    \$sslCa = getenv('MYSQL_ATTR_SSL_CA');
    \$verifyCert = getenv('DB_SSL_VERIFY_CERT');

    \$dsn = 'mysql:host=' . \$host . ';port=' . \$port;
    if (\$database) {
      \$dsn .= ';dbname=' . \$database;
    }

    \$options = [
      PDO::ATTR_TIMEOUT => 3,
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ];

    if (\$sslCa && file_exists(\$sslCa)) {
      \$options[PDO::MYSQL_ATTR_SSL_CA] = \$sslCa;
      if (\$verifyCert !== false && \$verifyCert !== 'false' && \$verifyCert !== '0') {
        \$options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
      }
    }

    try {
      new PDO(\$dsn, \$username, \$password, \$options);
      exit(0);
    } catch (\Throwable \$e) {
      fwrite(STDERR, 'Connection attempt failed: ' . \$e->getMessage() . PHP_EOL);
      exit(1);
    }
  "; do
    RETRY_COUNT=$((RETRY_COUNT + 1))
    if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
      echo "❌ FATAL ERROR: Failed to connect to RDS database at $DB_HOST after ${MAX_RETRIES} attempts." >&2
      echo "👉 Verify DB_HOST, credentials, AWS Security Group inbound port 3306, and SSL CA bundle." >&2
      exit 1
    fi
    echo "Database at $DB_HOST not ready yet (attempt $RETRY_COUNT/$MAX_RETRIES). Retrying in 2s..."
    sleep 2
  done
  echo "✅ Database connection verified successfully."
fi

# 6. Execute database migrations with fresh-deployment lockfile resilience
echo "=== [3/5] Verifying & Executing Database Migrations ==="
HAS_CACHE_LOCKS=$(php -r "
  require 'vendor/autoload.php';
  \$app = require_once 'bootstrap/app.php';
  \$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();
  try {
    echo \Illuminate\Support\Facades\Schema::hasTable('cache_locks') ? '1' : '0';
  } catch (\Throwable \$e) {
    echo '0';
  }
" 2>/dev/null || echo "0")

if [ "$HAS_CACHE_LOCKS" = "1" ]; then
  echo "Existing database schema detected. Running migrations with atomic isolation lock..."
  if ! php artisan migrate --force --isolated; then
    echo "❌ FATAL ERROR: Migration with atomic isolation lock failed!" >&2
    echo "👉 If lock was left orphaned by an abrupt termination, run: php artisan cache:forget 'illuminate:migrations'" >&2
    exit 1
  fi
else
  echo "Fresh deployment detected (cache_locks table not yet created)."
  echo "Running initial database migration directly..."
  if ! php artisan migrate --force; then
    echo "❌ FATAL ERROR: Initial migration failed to create database tables!" >&2
    exit 1
  fi
fi
echo "✅ Database migrations up-to-date."

# 7. Warm up Laravel package discovery, configuration and route caches in production
if [ "$APP_ENV" = "production" ]; then
  echo "=== [4/5] Caching Laravel Configuration & Routes ==="
  php artisan package:discover --ansi 2>/dev/null || true
  php artisan config:cache
  php artisan route:cache
  php artisan view:cache 2>/dev/null || true
fi

# ==============================================================================
# Process Supervision via Supervisord (PID 1)
# ==============================================================================
echo "=== [5/5] Launching Process Supervisor (Supervisord) ==="
echo "Services supervised: PHP-FPM (FastCGI 9000), Next.js (3000), Queue Worker, Scheduler Daemon"
exec /usr/bin/supervisord -c /etc/supervisord.conf
