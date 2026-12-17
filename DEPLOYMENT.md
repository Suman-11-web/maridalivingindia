# AWS EC2 Deployment Guide

This guide deploys Mrida Living India on a single Ubuntu EC2 instance:

- React/Vite storefront from `frontend/dist`
- Django REST API behind Gunicorn
- PostgreSQL database
- Nginx reverse proxy and static file server
- Let's Encrypt TLS
- Systemd services for automatic startup

The same EC2 instance may also run SQLite for a small demo, but PostgreSQL is recommended for production.

## 1. AWS prerequisites

You need:

- An AWS account with permission to create EC2 instances, Elastic IPs, and Route 53 records
- A registered domain or subdomain
- An SSH key pair
- An Ubuntu 22.04 or 24.04 LTS EC2 instance
- An Elastic IP for a stable public address

Recommended starting instance: `t3.small` with at least 20 GB of gp3 storage.

In the EC2 Security Group, allow:

| Port | Source | Purpose |
|---|---|---|
| 22 | Your administrator IP | SSH |
| 80 | `0.0.0.0/0` and `::/0` | HTTP and ACME challenge |
| 443 | `0.0.0.0/0` and `::/0` | HTTPS |

Do not expose PostgreSQL on a public port. Use `127.0.0.1` when PostgreSQL runs on the same instance.

Allocate an Elastic IP, associate it with the instance, and create DNS records:

- `store.example.com` -> Elastic IP
- `api.example.com` -> Elastic IP

Use an **A** record for IPv4 and an **AAAA** record only after IPv6 networking is configured.

For this repository's same-site admin sessions, it is simpler to use one parent domain:

- `example.com` -> storefront
- `api.example.com` -> backend

Set `DJANGO_ALLOWED_HOSTS=api.example.com,example.com`

## 2. Connect and install system packages

```bash
ssh -i /path/to/key.pem ubuntu@YOUR_ELASTIC_IP

sudo apt update
sudo apt upgrade -y
sudo apt install -y git nginx python3 python3-venv python3-pip \
  postgresql postgresql-contrib libpq-dev build-essential \
  certbot python3-certbot-nginx nodejs npm
```

Confirm PostgreSQL, Nginx, Python, and Node are available:

```bash
python3 --version
node --version
npm --version
sudo systemctl status nginx --no-pager
sudo systemctl status postgresql --no-pager
```

## 3. Create the application user and clone the repository

The application should not run as root.

```bash
sudo adduser --disabled-password --gecos "" mrida
sudo usermod -aG sudo mrida
sudo mkdir -p /srv/mrida
sudo chown mrida:mrida /srv/mrida

sudo -u mrida -H bash
cd /srv/mrida
git clone https://github.com/Suman-11-web/maridalivingindia.git app
cd app
```

If the repository is private, configure an SSH deploy key or GitHub credentials before cloning.

## 4. Create PostgreSQL database and role

Run as the PostgreSQL operating-system user:

```bash
sudo -u postgres psql
```

Replace passwords and database names:

```sql
CREATE USER mrida_app WITH PASSWORD 'replace-with-a-long-random-password';
CREATE DATABASE mrida_living OWNER mrida_app;
\q
```

Verify local login:

```bash
psql "postgresql://mrida_app:replace-with-a-long-random-password@127.0.0.1:5432/mrida_living"
```

For stronger separation, store the database password in `/srv/mrida/app/backend/local.env` with permissions `600`.

## 5. Install backend dependencies

Exit to the `ubuntu` user if necessary, then continue as `mrida`:

```bash
sudo -u mrida -H bash
cd /srv/mrida/app/backend
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
pip install gunicorn 'psycopg[binary]'
```

Create `/srv/mrida/app/backend/local.env`:

```bash
cat > local.env <<'EOF'
DJANGO_SETTINGS_MODULE=config.settings.production
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=replace-with-at-least-32-random-characters
DJANGO_ALLOWED_HOSTS=api.example.com

DB_ENGINE=postgres
DB_NAME=mrida_living
DB_USER=mrida_app
DB_PASSWORD=replace-with-a-long-random-password
DB_HOST=127.0.0.1
DB_PORT=5432

CORS_ALLOWED_ORIGINS=https://example.com
CSRF_TRUSTED_ORIGINS=https://example.com,https://api.example.com
SESSION_COOKIE_SECURE=True
CSRF_COOKIE_SECURE=True
SESSION_COOKIE_SAMESITE=None
CSRF_COOKIE_SAMESITE=None
SECURE_SSL_REDIRECT=True

MEDIA_ROOT=/srv/mrida/app/backend/media
PRIVATE_MEDIA_ROOT=/srv/mrida/app/backend/private_media
CATALOGUE_PDF_DIR=/srv/mrida/app/backend/catalogues
FRONTEND_BASE_URL=https://example.com

SHIPROCKET_MOCK_MODE=False
SHIPROCKET_API_BASE=https://apiv2.shiprocket.in
SHIPROCKET_EMAIL=replace-if-used
SHIPROCKET_PASSWORD=replace-if-used
SHIPROCKET_PICKUP_LOCATION=Primary
SHIPROCKET_PICKUP_PINCODE=560038
SHIPROCKET_WEBHOOK_TOKEN=replace-with-long-random-webhook-token

EMAIL_CREDENTIALS_ENCRYPTION_KEY=replace-with-at-least-32-random-characters
EOF

chmod 600 local.env
```

Generate secrets without printing them into shell history:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Do not commit `local.env`, database credentials, Shiprocket credentials, or SMTP credentials.

Before migrations, Django loads `local.env` itself. Run:

```bash
source .venv/bin/activate
export DJANGO_SETTINGS_MODULE=config.settings.production
python manage.py check --deploy
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser
python manage.py seed_demo  # Optional initial demo data only
```

Do not run `seed_demo` on an existing live catalogue because it may add or modify demo records.

## 6. Configure Gunicorn

Create `/srv/mrida/app/backend/gunicorn.conf.py`:

```python
bind = "127.0.0.1:8000"
workers = 3
timeout = 120
accesslog = "-"
errorlog = "-"
capture_output = True
```

Create `/etc/systemd/system/mrida-backend.service`:

```ini
[Unit]
Description=Mrida Living India Django API
After=network.target postgresql.service

[Service]
Type=simple
User=mrida
Group=mrida
WorkingDirectory=/srv/mrida/app/backend
Environment="DJANGO_SETTINGS_MODULE=config.settings.production"
EnvironmentFile=/srv/mrida/app/backend/local.env
ExecStart=/srv/mrida/app/backend/.venv/bin/gunicorn config.wsgi:application --config gunicorn.conf.py
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable and start it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable mrida-backend
sudo systemctl start mrida-backend
sudo systemctl status mrida-backend --no-pager
```

Test locally:

```bash
curl -i http://127.0.0.1:8000/api/v1/health/
```

The health endpoint requires PostgreSQL and reports the configured Shiprocket mock mode.

## 7. Build the React storefront

Return to the repository:

```bash
cd /srv/mrida/app/frontend
npm ci

VITE_API_BASE_URL=https://api.example.com/api/v1 \
VITE_SITE_URL=https://example.com \
npm run build
```

The build creates `frontend/dist`. Prerendered SEO pages are generated by `scripts/prerender-seo.mjs`.

Set both variables again whenever building for a production domain change.

## 8. Configure Nginx

Use separate server blocks for the storefront and API. Create `/etc/nginx/sites-available/mrida`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name example.com www.example.com;

    root /srv/mrida/app/frontend/dist;
    index index.html;

    location /sitemap.xml {
        proxy_pass http://127.0.0.1:8000/api/v1/sitemap.xml;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location /images/ {
        try_files $uri =404;
        expires 7d;
        add_header Cache-Control "public, max-age=604804, stale-while-revalidate=86400";
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name api.example.com;

    client_max_body_size 25M;

    location /static/ {
        alias /srv/mrida/app/backend/staticfiles/;
    }

    location /media/ {
        alias /srv/mrida/app/backend/media/;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/mrida /etc/nginx/sites-enabled/mrida
sudo nginx -t
sudo systemctl reload nginx
```

Remove the default site if it conflicts:

```bash
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

## 9. Enable HTTPS with Let's Encrypt

Point both DNS names at the Elastic IP before requesting certificates.

```bash
sudo certbot --nginx \
  -d example.com \
  -d www.example.com \
  -d api.example.com
```

Certbot creates HTTP-to-HTTPS redirects and renewals. Verify renewal:

```bash
sudo certbot renew --dry-run
sudo systemctl status certbot.timer --no-pager
```

After TLS is active, verify the headers and cookies:

```bash
curl -I https://example.com/
curl -I https://api.example.com/api/v1/health/
```

Never expose `PRIVATE_MEDIA_ROOT`. It must remain outside Nginx static/media locations.

## 10. DNS and cross-origin cookies

The backend and storefront should use the same parent domain and HTTPS. The recommended setup is:

- storefront: `https://example.com`
- API: `https://api.example.com`

Set the production environment values accordingly:

```text
CORS_ALLOWED_ORIGINS=https://example.com
CSRF_TRUSTED_ORIGINS=https://example.com,https://api.example.com
SESSION_COOKIE_SECURE=True
CSRF_COOKIE_SECURE=True
SESSION_COOKIE_SAMESITE=None
CSRF_COOKIE_SAMESITE=None
```

For a storefront and API on different parent domains, browser third-party-cookie policies may block the Django session cookie. Hosting the API on a subdomain of the storefront parent domain is recommended.

## 11. Production smoke tests

Run all checks:

```bash
cd /srv/mrida/app/backend
source .venv/bin/activate
export DJANGO_SETTINGS_MODULE=config.settings.production
python manage.py check --deploy
python manage.py migrate --check

curl -fsS https://api.example.com/api/v1/health/
curl -fsS https://api.example.com/api/v1/products/
curl -fsS https://example.com/
```

Sign in to `https://example.com/admin/login` and verify:

- Admin login and logout
- Product and category management
- Checkout and order creation
- UPI payment submission
- Payment approval
- Shipment creation
- Media and private payment screenshot access

## 12. Updates and zero-downtime-style deployment

Because this is a single-instance deployment, perform updates during a maintenance window.

```bash
sudo -u mrida -H bash
cd /srv/mrida/app
git pull --ff-only origin main

cd backend
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput

cd ../frontend
npm ci
VITE_API_BASE_URL=https://api.example.com/api/v1 \
VITE_SITE_URL=https://example.com \
npm run build
exit

sudo systemctl restart mrida-backend
sudo systemctl reload nginx
sudo systemctl status mrida-backend nginx --no-pager
```

Before an update, back up PostgreSQL and uploaded/private files.

## 13. Backup and restore

Create `/srv/mrida/backups` and restrict it:

```bash
sudo mkdir -p /srv/mrida/backups
sudo chown mrida:mrida /srv/mrida/backups
sudo chmod 700 /srv/mrida/backups
```

Database backup:

```bash
sudo -u postgres pg_dump -Fc mrida_living \
  > /srv/mrida/backups/mrida_living-$(date +%F-%H%M%S).dump
```

Application file backup:

```bash
sudo -u mrida tar -czf /srv/mrida/backups/mrida-media-$(date +%F-%H%M%S).tar.gz \
  -C /srv/mrida/app/backend media private_media catalogues
```

For production, copy backups to S3 or another region using AWS credentials with the least required permissions.

Restore a PostgreSQL database:

```bash
sudo -u postgres createdb mrida_living_restore
sudo -u postgres pg_restore --clean --if-exists \
  --dbname=mrida_living_restore /srv/mrida/backups/BACKUP.dump
```

Test restore procedures in a separate database or instance before relying on them.

## 14. Monitoring and logs

Backend logs:

```bash
sudo journalctl -u mrida-backend -n 200 --no-pager
sudo journalctl -u mrida-backend -f
```

Nginx logs:

```bash
sudo tail -n 200 /var/log/nginx/access.log
sudo tail -n 200 /var/log/nginx/error.log
```

For production operations, add AWS:

- EC2 CloudWatch Agent for CPU, disk, memory, and application logs
- CloudWatch alarms for status checks, disk use, and high CPU
- AWS Backup or EBS snapshots
- Route 53 health checks
- S3 Object Storage for external database and media backups

If the instance is restarted, the systemd backend service starts automatically and Nginx/PostgreSQL start through their package-provided services.

## 15. Troubleshooting

### Backend service fails

```bash
sudo journalctl -u mrida-backend -n 100 --no-pager
sudo -u mrida -H bash
cd /srv/mrida/app/backend
source .venv/bin/activate
python manage.py check
python manage.py check --deploy
```

Verify that `local.env` contains the production database and secret values.

### 502 Bad Gateway

```bash
sudo systemctl status mrida-backend --no-pager
sudo systemctl status nginx --no-pager
sudo nginx -t
curl -i http://127.0.0.1:8000/api/v1/health/
```

### CORS or admin login fails

Check:

- `CORS_ALLOWED_ORIGINS`
- `CSRF_TRUSTED_ORIGINS`
- `DJANGO_ALLOWED_HOSTS`
- `SESSION_COOKIE_SECURE=True`
- `CSRF_COOKIE_SECURE=True`
- `SESSION_COOKIE_SAMESITE=None`
- `CSRF_COOKIE_SAMESITE=None`
- The browser is using HTTPS for both origins

### PostgreSQL connection fails

```bash
sudo -u postgres psql -c "\l"
sudo -u postgres psql -c "\du"
sudo ss -ltnp | grep 5432
```

Confirm `DB_HOST=127.0.0.1`, `DB_PORT=5432`, and the database role/password.

### Static files or images are missing

```bash
cd /srv/mrida/app/backend
source .venv/bin/activate
python manage.py collectstatic --noinput
sudo nginx -t
sudo systemctl reload nginx
```

### Private uploads are publicly accessible

Do not add `PRIVATE_MEDIA_ROOT` to an Nginx `alias`, Django `static` mapping, or public media directory. Verify that payment screenshots and shipment labels are served by the permission-protected Django views.
