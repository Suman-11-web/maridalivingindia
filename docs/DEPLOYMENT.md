# Deployment Guide — PythonAnywhere (Backend) & Vercel (Frontend)

## 1. Backend Deployment on PythonAnywhere (Free Plan Compatible)

1. Upload or clone the repository into `/home/<YOUR_USERNAME>/mrida-living-india/`.
2. Create virtualenv & install dependencies:
   ```bash
   cd ~/mrida-living-india/backend
   python3.12 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
3. Create `backend/local.env` (never commit to Git) with production values:
   - `DJANGO_SETTINGS_MODULE=config.settings.production`
   - `DJANGO_SECRET_KEY=<50-plus-char-random-secret>`
   - `DJANGO_DEBUG=False`
   - `DJANGO_ALLOWED_HOSTS=<your-backend-host>`
   - `DB_ENGINE=sqlite` (or `mysql` / `postgres` when scaling)
   - `CORS_ALLOWED_ORIGINS=<your-frontend-https-origin>`
   - `CSRF_TRUSTED_ORIGINS=<your-frontend-https-origin>`
   - `SESSION_COOKIE_SECURE=True`, `CSRF_COOKIE_SECURE=True`
   - `SESSION_COOKIE_SAMESITE=None`, `CSRF_COOKIE_SAMESITE=None`
   - `PRIVATE_MEDIA_ROOT=/home/<YOUR_USERNAME>/mrida_private_media`
4. Run migrations, collectstatic, and create superuser:
   ```bash
   python manage.py migrate
   python manage.py collectstatic --noinput
   python manage.py seed_demo   # Optional for initial demo only
   python manage.py createsuperuser
   ```
5. In the **PythonAnywhere Web Tab**:
   - Point **Virtualenv** to `/home/<YOUR_USERNAME>/mrida-living-india/backend/.venv`.
   - Configure **WSGI** to import `config.wsgi.application` with `DJANGO_SETTINGS_MODULE=config.settings.production`.
   - Map `/static/` to `backend/staticfiles` and `/media/` to `backend/media`.
   - **Never** expose `PRIVATE_MEDIA_ROOT` via any static file mapping.
   - Enable **Force HTTPS** and reload.

### Migrating SQLite to MySQL / PostgreSQL
Set `DB_ENGINE=mysql` or `postgres` along with `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, install `mysqlclient` or `psycopg[binary]`, and run `python manage.py migrate`.

---

## 2. Frontend Deployment on Vercel

1. Import the repository into Vercel with **Root Directory** set to `frontend`.
2. **Build Command**: `npm run build` · **Output Directory**: `dist`.
3. Add **Public** Environment Variables only:
   - `VITE_API_BASE_URL=<your-backend-https-origin>/api/v1`
   - `VITE_SITE_URL=<your-frontend-https-origin>`
4. `frontend/vercel.json` handles SPA route rewrites, asset caching, and security headers.
5. Both origins must serve HTTPS for cross-site `SameSite=None; Secure` HttpOnly admin cookies; for Safari ITP reliability at commercial scale, host both under a shared custom parent domain (e.g. storefront on root domain, API on `api.` subdomain).
