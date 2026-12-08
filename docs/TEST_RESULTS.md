# Test Results, Admin Guide & Shiprocket Setup

## Automated Test Results (`TEST_RESULTS.md`)
- **Django System Check** (`python manage.py check`): Passed (`0 issues`).
- **Backend Automated Test Suite** (`python manage.py test -v 2`): **8/8 test suites Passed** in isolated in-memory test database:
  1. `test_public_catalogue_and_category_filtering`
  2. `test_pincode_shipping_calculation`
  3. `test_custom_hamper_validation_and_server_pricing`
  4. `test_coupon_validation`
  5. `test_full_upi_checkout_verification_duplicate_utr_and_invoice` (price manipulation resistance, idempotency, guest token protection, malicious PHP upload rejection, private screenshot RBAC, UPI approval/rejection, duplicate UTR rejection, stock release on cancel, manual refund, ReportLab PDF)
  6. `test_cod_order_and_collection_plus_admin_permissions`
  7. `test_shiprocket_mock_lifecycle_and_duplicate_prevention` (COD confirmation guard, mock serviceability, AWB creation with `is_mock=True`, duplicate shipment blocking, label, pickup, tracking sync, duplicate webhook idempotency, cancel)
  8. `test_complete_product_crud_safe_delete_state_machine_and_health` (`/api/v1/health/`, product create/edit/duplicate/publish/image upload & delete, safe hard-delete vs soft-archive for ordered products, blocking packing/shipping of unpaid UPI orders)
- **Frontend TypeScript Check** (`npm run typecheck`): Passed (`0 errors`).
- **Frontend Production Build** (`npm run build`): Passed (`2,548` modules bundled).
- **Tests Not Executed in This Environment**: Playwright headless browser automation and Vitest unit tests were not installed in this offline/sandboxed pass; manual visual verification in Chrome/Safari at 375px, 768px, 1024px, and 1440px is recommended after starting the local servers.

## Admin User Guide (`ADMIN_USER_GUIDE.md`)
1. Sign in at `/admin/login` using your superuser account (`python manage.py createsuperuser`).
2. **Products Catalogue**: Click **Add Product** to create a product, fill Basic Info, Pricing, Stock, and Shipping Weight/Dimensions, click **Create Product**, then drag-and-drop multiple photos, mark the Primary photo, and ensure **Published** is checked. Updates appear live on the storefront immediately.
3. **Orders & Payments**: Verify UPI transfers in your bank app first, then click **Approve Paid** in **Payments**. For COD orders, mark **Confirmed** in **Orders** before clicking **Create Shiprocket Shipment** (or enter Manual Courier tracking).

## Shiprocket Setup (`SHIPROCKET_SETUP.md`)
Set in `backend/local.env` (never in frontend):
- `SHIPROCKET_EMAIL=<shiprocket-api-user-email>`
- `SHIPROCKET_PASSWORD=<shiprocket-api-user-password>`
- `SHIPROCKET_PICKUP_LOCATION=Primary`
- `SHIPROCKET_PICKUP_PINCODE=560038`
- `SHIPROCKET_WEBHOOK_TOKEN=<random-secret-matching-shiprocket-webhook-header>`
- `SHIPROCKET_MOCK_MODE=False` (leave `True` in local development so no real shipments are created).
- Configure Shiprocket webhook URL to `https://<your-backend-host>/api/v1/shipping/shiprocket/webhook/` with header `X-Api-Key: <SHIPROCKET_WEBHOOK_TOKEN>`.
- **Hosting Notice**: PythonAnywhere Free restricts outbound HTTPS to non-allowlisted hosts (`apiv2.shiprocket.in`). Use a paid PythonAnywhere plan or Render/Railway/AWS EC2 for live Shiprocket API connectivity; Manual Courier fallback works on all plans.
