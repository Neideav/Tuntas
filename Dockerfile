# ==============================================================================
# Tuntas — High-Performance Multi-Stage Production Dockerfile
# Stage 1: composer-builder (Cached PHP dependencies)
# Stage 2: frontend-builder (Cached & Memory-Optimized Next.js build)
# Stage 3: runner (Lean PHP 8.3 FPM + Supervisord Runtime)
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: PHP Composer Dependencies Builder
# ------------------------------------------------------------------------------
FROM composer:2.8 AS composer-builder

WORKDIR /app

# Cache dependency layer: only run when composer manifests change
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

# Copy application source files needed for classmap autoloader
COPY artisan ./
COPY app/ app/
COPY bootstrap/ bootstrap/
COPY config/ config/
COPY database/ database/
COPY routes/ routes/

# Optimize autoloader with --no-scripts to avoid executing artisan commands before database/environment are ready
RUN composer dump-autoload --optimize --no-dev --no-scripts --no-interaction


# ------------------------------------------------------------------------------
# Stage 2: Next.js Frontend Builder (Memory & Swap Optimized)
# ------------------------------------------------------------------------------
FROM node:20-alpine AS frontend-builder

WORKDIR /app

# Install pnpm reliably
RUN npm install -g pnpm

# Cache dependency layer: only install packages when pnpm lockfile changes
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy frontend source files
COPY next.config.mjs tsconfig.json postcss.config.mjs ./
COPY src/ src/
COPY public/ public/

# Build arguments for frontend API endpoint
ARG NEXT_PUBLIC_API_URL=/api/v1
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

# Memory optimization: cap V8 heap to 1024MB so low-RAM VPS does not thrash SWAP
ENV NODE_OPTIONS="--max-old-space-size=1024"
ENV NEXT_TELEMETRY_DISABLED=1

# Compile Next.js production build
RUN pnpm run build

# Prune devDependencies to keep runtime node_modules lean
RUN pnpm prune --prod


# ------------------------------------------------------------------------------
# Stage 3: Production Runtime (PHP 8.3-FPM + Next.js + Supervisord)
# ------------------------------------------------------------------------------
FROM php:8.3-fpm-alpine AS runner

# Fast PHP extension installation via precompiled Alpine binaries (eliminates slow C compilation)
COPY --from=mlocati/php-extension-installer /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_mysql opcache bcmath mbstring pcntl

# Install lightweight runtime packages only (no heavy compiler toolchains)
RUN apk add --no-cache \
    curl \
    bash \
    ca-certificates \
    nodejs \
    npm \
    mysql-client \
    mariadb-connector-c \
    supervisor \
    su-exec \
    util-linux \
    && update-ca-certificates \
    && curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o /etc/ssl/certs/global-bundle.pem \
    && chmod 644 /etc/ssl/certs/global-bundle.pem \
    && npm install -g pnpm \
    && rm -rf /var/cache/apk/*

WORKDIR /var/www/html

# Copy application source code
COPY . .

# Copy prebuilt vendor from composer-builder
COPY --from=composer-builder /app/vendor /var/www/html/vendor

# Copy compiled Next.js output and pruned production node_modules from frontend-builder
COPY --from=frontend-builder /app/node_modules /var/www/html/node_modules
COPY --from=frontend-builder /app/src/.next /var/www/html/src/.next

# Copy PHP-FPM & Supervisor configuration files
COPY docker/php/php-fpm.d/www.conf /usr/local/etc/php-fpm.d/zz-docker.conf
COPY docker/php/conf.d/custom.ini /usr/local/etc/php/conf.d/custom.ini
COPY docker/supervisord.conf /etc/supervisord.conf
COPY docker/scheduler-daemon.sh /usr/local/bin/scheduler-daemon.sh
COPY docker/queue-worker-daemon.sh /usr/local/bin/queue-worker-daemon.sh
COPY docker/container-healthcheck.sh /usr/local/bin/container-healthcheck.sh
RUN chmod +x /usr/local/bin/scheduler-daemon.sh \
             /usr/local/bin/queue-worker-daemon.sh \
             /usr/local/bin/container-healthcheck.sh

# Prepare storage directories with secure permissions (chmod 775, no 777)
RUN mkdir -p storage/app/public \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

# Setup entrypoint script
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 9000 3000

ENTRYPOINT ["docker-entrypoint.sh"]
