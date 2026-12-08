#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
TMP_ROOT="$(mktemp -d /tmp/mrida_e2e_XXXXXX)"
E2E_DB="$TMP_ROOT/test_e2e_isolated.sqlite3"
E2E_MEDIA="$TMP_ROOT/media"
E2E_PRIVATE_MEDIA="$TMP_ROOT/private_media"
E2E_SHOTS="$TMP_ROOT/screenshots"
mkdir -p "$E2E_MEDIA" "$E2E_PRIVATE_MEDIA" "$E2E_SHOTS"

# Detect occupied ports before starting servers
for port in 8000 5173; do
  if lsof -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "ERROR: Port $port is already in use. Stop the existing process before running isolated E2E tests." >&2
    rm -rf "$TMP_ROOT"
    exit 1
  fi
done

DJANGO_PID=""
VITE_PID=""
cleanup() {
  [ -n "$DJANGO_PID" ] && kill "$DJANGO_PID" 2>/dev/null || true
  [ -n "$VITE_PID" ] && kill "$VITE_PID" 2>/dev/null || true
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT

cd "$ROOT_DIR/backend"
# Force SQLite + development settings + isolated media so production DB/media are never touched
export DJANGO_SETTINGS_MODULE="config.settings.development"
export DB_ENGINE="sqlite"
export DB_NAME="$E2E_DB"
export PRIVATE_MEDIA_ROOT="$E2E_PRIVATE_MEDIA"
export SHIPROCKET_MOCK_MODE="true"

.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py seed_demo --force
.venv/bin/python - <<'PY'
import os, django
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings.development"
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

.venv/bin/python manage.py runserver 8000 --noreload >"$TMP_ROOT/django.log" 2>&1 &
DJANGO_PID=$!

cd "$ROOT_DIR/frontend"
npx vite --port 5173 >"$TMP_ROOT/vite.log" 2>&1 &
VITE_PID=$!

# Wait for both servers to respond instead of fixed sleep
for i in $(seq 1 40); do
  if curl -fsS http://localhost:8000/api/v1/health/ >/dev/null 2>&1 && curl -fsS http://localhost:5173/ >/dev/null 2>&1; then
    break
  fi
  if [ "$i" -eq 40 ]; then
    echo "ERROR: Servers failed to become ready in time." >&2
    exit 1
  fi
  sleep 0.5
done

E2E_SHOTS_DIR="$E2E_SHOTS" npx playwright test --reporter=list
