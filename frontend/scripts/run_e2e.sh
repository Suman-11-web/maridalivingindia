#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR/backend"
rm -f test_e2e_isolated.sqlite3

DB_NAME=test_e2e_isolated.sqlite3 .venv/bin/python manage.py migrate --noinput
DB_NAME=test_e2e_isolated.sqlite3 .venv/bin/python manage.py seed_demo --force
DB_NAME=test_e2e_isolated.sqlite3 .venv/bin/python - <<'PY'
import os, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")
django.setup()
from apps.accounts.models import AdminUser, StaffRole
role = StaffRole.objects.get(slug="super-admin")
AdminUser.objects.create_superuser(
    username="e2e_admin",
    email="e2e_admin@mrida.local",
    password="MridaE2EStrongPass!2026",
    role=role,
)
PY

DB_NAME=test_e2e_isolated.sqlite3 SHIPROCKET_MOCK_MODE=true .venv/bin/python manage.py runserver 8000 --noreload >/tmp/mrida_e2e_django.log 2>&1 &
DJANGO_PID=$!

cd "$ROOT_DIR/frontend"
npx vite --port 5173 >/tmp/mrida_e2e_vite.log 2>&1 &
VITE_PID=$!

trap 'kill $DJANGO_PID $VITE_PID 2>/dev/null || true; rm -f "$ROOT_DIR/backend/test_e2e_isolated.sqlite3"' EXIT

sleep 3
npx playwright test --reporter=list
echo "Screenshots saved to: $ROOT_DIR/frontend/e2e/screenshots/"
