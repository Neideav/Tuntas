# ==============================================================================
# Tuntas — High-Performance Multi-Stage Production Dockerfile
# Stage 1: composer-builder (Cached PHP dependencies)
# Stage 2: frontend-deps / frontend-prod-deps / frontend-builder (Cached & t3.small Memory-Tuned Next.js build)
# Stage 3: runner (Lean PHP 8.3 FPM + Node runtime + Supervisord)
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: PHP Composer Dependencies Builder
# ------------------------------------------------------------------------------
FROM composer:2.8 AS composer-builder

WORKDIR /app

# Cache dependency layer: only run when composer manifests change
COPY composer.json composer.lock ./
RUN --mount=type=cache,id=composer,target=/tmp/composer-cache \
    COMPOSER_CACHE_DIR=/tmp/composer-cache \
    composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --no-progress

# Copy only autoloaded application source files needed for classmap autoloader
COPY app/ app/
COPY database/ database/

# Optimize autoloader with --no-scripts to avoid executing artisan commands before database/environment are ready
RUN composer dump-autoload --optimize --no-dev --no-scripts --no-interaction


# ------------------------------------------------------------------------------
# Stage 2: Next.js Frontend Dependencies & Builder (t3.small Tuned)
# ------------------------------------------------------------------------------
FROM node:20-alpine AS frontend-base

WORKDIR /app

# Install pnpm once for frontend stages (skip audit/funding HTTP checks)
RUN --mount=type=cache,id=npm,target=/root/.npm \
    npm install -g pnpm --no-audit --no-fund

FROM frontend-base AS frontend-deps

# Cache dependency layer: only install packages when pnpm manifests change
COPY package.json pnpm-lock.yaml .npmrc ./
RUN --mount=type=cache,id=pnpm,target=/root/.pnpm-store \
    pnpm install --frozen-lockfile --store-dir /root/.pnpm-store --reporter=append-only

# Prune devDependencies in an isolated stage so src/ edits never invalidate node_modules in runner
FROM frontend-deps AS frontend-prod-deps
RUN pnpm prune --prod

FROM frontend-deps AS frontend-builder

# Copy frontend config and source files
COPY tsconfig.json postcss.config.mjs ./
COPY src/ src/
COPY public/ public/

# Build arguments for frontend API endpoint
ARG NEXT_PUBLIC_API_URL=/api/v1
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

# Build-only V8 heap cap tuned for t3.small (2GB RAM): avoids 512MB GC thrashing without OOM
ENV NODE_OPTIONS="--max-old-space-size=1024"
ENV NEXT_TELEMETRY_DISABLED=1

# Compile Next.js production build with persistent incremental cache
RUN --mount=type=cache,id=nextjs,target=/app/src/.next/cache \
    pnpm run build


# ------------------------------------------------------------------------------
# Stage 3: Production Runtime (PHP 8.3-FPM + Next.js + Supervisord)
# ------------------------------------------------------------------------------
FROM php:8.3-fpm-alpine AS runner

# Fast PHP extension installation via precompiled Alpine binaries (eliminates slow C compilation)
COPY --from=mlocati/php-extension-installer /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_mysql opcache bcmath mbstring pcntl

# Install lightweight runtime packages only (nodejs runtime only, no heavy python3, no npm)
RUN apk add --no-cache \
    curl \
    bash \
    ca-certificates \
    nodejs \
    mysql-client \
    mariadb-connector-c \
    supervisor \
    su-exec \
    util-linux \
    && update-ca-certificates \
    && curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o /etc/ssl/certs/global-bundle.pem \
    && chmod 644 /etc/ssl/certs/global-bundle.pem

WORKDIR /var/www/html

# Copy PHP-FPM, Supervisor & container scripts first (rarely change -> high cache hit rate)
COPY docker/php/php-fpm.d/www.conf /usr/local/etc/php-fpm.d/zz-docker.conf
COPY docker/php/conf.d/custom.ini /usr/local/etc/php/conf.d/custom.ini
COPY docker/supervisord.conf /etc/supervisord.conf
COPY --chmod=755 docker/scheduler-daemon.sh /usr/local/bin/scheduler-daemon.sh
COPY --chmod=755 docker/queue-worker-daemon.sh /usr/local/bin/queue-worker-daemon.sh
COPY --chmod=755 docker/container-healthcheck.sh /usr/local/bin/container-healthcheck.sh
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Copy prebuilt PHP vendor & pruned Node.js dependencies before app source (cached across code edits)
COPY --link --from=composer-builder /app/vendor /var/www/html/vendor
COPY --link --from=frontend-prod-deps /app/node_modules /var/www/html/node_modules

# Copy compiled Next.js output before app source (only invalidated when frontend changes)
COPY --from=frontend-builder /app/src/.next /var/www/html/src/.next

# Copy application source code last so source edits never invalidate dependency layers
COPY . .

# Prepare storage directories with secure permissions (chmod 775, no 777)
RUN mkdir -p storage/app/public \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

EXPOSE 9000 3000

ENTRYPOINT ["docker-entrypoint.sh"]
