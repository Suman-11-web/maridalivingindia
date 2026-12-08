# Mrida Living India — Automated Test & Verification Results

## 1. Executed Test Suites (Current Run)

| Suite | Command | Passed | Failed | Skipped | Notes |
|---|---|---:|---:|---:|---|
| Django System Check | `python manage.py check` | 1 | 0 | 0 | 0 issues |
| Django Backend Test Suite | `python manage.py test -v 2` | 9 | 0 | 0 | Isolated in-memory SQLite DB; includes manual Delhivery/Shiprocket shipments, duplicate AWB guard, tracking URL validation, unpaid-order guard, disabled COD rejection, empty UPI ID guard, private pickup protection, Shiprocket mock lifecycle, and full product CRUD |
| Frontend Unit & Component Tests | `npm test -- --run` (Vitest) | 8 | 0 | 0 | `src/test/storefront.test.tsx` |
| TypeScript Type Check | `npx tsc --noEmit` | 1 | 0 | 0 | 0 errors |
| Production Frontend Build | `npm run build` | 1 | 0 | 0 | Built cleanly in 1.67s (`AdminShippingDashboardPage` code-split) |
| Playwright E2E Browser Suite | `bash frontend/scripts/run_e2e.sh` | Pending local re-run | — | — | Chromium cannot launch inside the macOS sandbox (`MachPortRendezvousServer: Permission denied`); run in regular macOS Terminal |

## 2. Production Database & Asset Verification
- **Production DB (`backend/db.sqlite3`)**:
  - `Products`: `0` (clean catalogue—no permanent demo products)
  - `AdminUsers`: `1`
  - `PaymentSettings.cod_enabled`: `False` (disabled by default; admin toggle preserved)
  - `ShippingSettings`: `shipping_mode=MANUAL_DIRECT_COURIER`, `preferred_courier=Delhivery`, `pickup_pincode=560064` (stored privately in DB; verified absent from `/api/v1/website-settings/`)
- **Database Backup**: `backend/backups/db_backup_20261208_pre_cleanup.sqlite3` (884 KB, intact)
- **Homepage Assets**: All 8 optimised WebP images intact under `frontend/public/images/`.

## 3. Running Playwright E2E Locally
Run in your regular macOS Terminal (uses an isolated temporary DB and leaves `backend/db.sqlite3` untouched):

```bash
bash /Users/suman/maridalivingindia/frontend/scripts/run_e2e.sh
```
