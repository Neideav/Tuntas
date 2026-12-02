# 09. Deployment & DevOps Operations Manual

## 1. Production Architecture
Tuntas runs in production as a 3-container **Docker Compose** stack behind **Nginx** on Ubuntu 22.04/24.04 LTS, connected to **AWS RDS MariaDB** over TLS/SSL:
- **`tuntas` (`app`)**: Unified container running Supervisord (PHP-FPM 8.3 on `:9000`, Next.js 15 SSR on `:3000`, `queue:work` daemon, and `schedule:run` cron).
- **`tuntas-nginx` (`nginx`)**: Public gateway on ports `80` and `443`, routing `/api/` to FastCGI (`app:9000`), `/storage/` to static disk, and `/` to Next.js (`app:3000`).
- **`tuntas-certbot` (`certbot`)**: Let's Encrypt SSL certificate issuance and renewal.

### Minimum Hardware Sizing
- **CPU**: 2 vCPU cores.
- **RAM**: 2 GB RAM (`t3.small` minimum; `t3.medium` 4 GB recommended for fast Next.js builds).
- **Storage**: 25–40 GB SSD (`gp3`).
- **OS**: Ubuntu 22.04 LTS or 24.04 LTS (`x86_64`).

---

## 2. Host Setup & Docker Installation (Ubuntu)

```bash
apt update
apt upgrade -y
apt install -y mariadb-client git curl ca-certificates
install -m 0755 -d /etc/apt/keyrings

# Add Official Docker Repository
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

# Install Docker Engine & Compose Plugin
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker --version
docker compose version

usermod -aG docker $USER
docker ps
```

---

## 3. Clone, Configure, Build & Migrate

```bash
mkdir -p /var/www
git clone https://github.com/Neideav/Tuntas.git /var/www/tuntas
chown -R $USER:$USER /var/www/tuntas
cd /var/www/tuntas
cp .env.example .env
nano .env

# Build and start containers
docker compose build
docker compose up -d
docker compose ps

# Initialize APP_KEY, database schema & Laravel caches
docker compose exec app php artisan key:generate --show
docker compose exec app php artisan migrate:fresh --force   # Initial setup only; use migrate --force on existing DBs
docker compose exec app php artisan config:cache
docker compose exec app php artisan route:cache
docker compose exec app php artisan view:cache
docker compose restart
docker ps
```

---

## 4. SSL Setup (UFW, Nginx & Certbot Short-Lived IP Certificate)

```bash
ufw status
ufw enable
ufw allow 80/tcp
ufw allow 443/tcp

nano docker/nginx/conf.d/default.conf
docker compose exec nginx nginx -t
docker compose restart nginx

docker compose run --rm --entrypoint certbot certbot certonly \
  --webroot \
  --webroot-path /var/www/certbot \
  --preferred-profile shortlived \
  --ip-address IP \
  --cert-name IP \
  --agree-tos \
  -m nvaldymaulana@gmail.com

docker compose run --rm --entrypoint certbot certbot certificates
cp docker/nginx/conf.d/ssl.conf.example docker/nginx/conf.d/ssl.conf
nano docker/nginx/conf.d/ssl.conf
docker compose exec nginx nginx -t
docker compose restart nginx
docker compose exec app php artisan config:clear
docker compose exec app php artisan config:cache
```

---

## 5. Key Environment Variables Reference (`.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `APP_ENV` / `APP_DEBUG` | Production runtime flags | `production` / `false` |
| `APP_URL` / `FRONTEND_URL` | Public URL (HTTP or HTTPS) | `https://EC2_PUBLIC_IP` |
| `CORS_ALLOWED_ORIGINS` | Allowed browser origins | `https://EC2_PUBLIC_IP` |
| `SANCTUM_STATEFUL_DOMAINS` | Stateful Sanctum domains | `EC2_PUBLIC_IP,localhost,127.0.0.1` |
| `SESSION_SECURE_COOKIE` | `true` for HTTPS, `false` for HTTP | `true` |
| `DB_CONNECTION` | Database driver | `mariadb` |
| `DB_HOST` / `DB_DATABASE` | AWS RDS endpoint & schema | `...rds.amazonaws.com` / `tuntas` |
| `MYSQL_ATTR_SSL_CA` | Amazon Root CA bundle path | `/etc/ssl/certs/global-bundle.pem` |
| `TRUSTED_PROXIES` | Reverse proxy trust | `*` |

---

## 6. Monitoring, Backups & Safe Rollback
- **Health Check**: `curl -i http://localhost/api/v1/health`
- **Live Logs**: `docker compose logs -f` or `docker compose exec app tail -n 100 /var/www/html/storage/logs/laravel.log`
- **Database Backup**: `mariadb-dump -h YOUR_RDS_ENDPOINT -u admin -p tuntas > tuntas_backup_$(date +%F).sql`
- **Rollback**: `git checkout <PREVIOUS_HASH>` -> `docker compose down && docker compose build --no-cache && docker compose up -d`.

See [`DEPLOYMENT.md`](file:///d:/REPO/Tuntas/DEPLOYMENT.md) at the repository root for the full step-by-step production runbook.
