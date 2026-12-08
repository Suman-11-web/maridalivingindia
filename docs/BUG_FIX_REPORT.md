# Mrida Living India — Bug Fix & Feature Upgrade Report

## 1. Playwright E2E Failure Root Causes & Fixes

### Bug 1 — Admin Products CRUD Strict-Mode Locator Collision
- **Location**: `frontend/e2e/mrida.spec.ts` (Test 2)
- **Root Cause**: `page.getByText('E2E Luxury Saffron Hamper')` matched both the success banner toast and the product row cell inside the catalogue table, triggering a Playwright strict-mode violation.
- **Fix**: Scoped assertions to `page.locator('tbody tr', { hasText: 'E2E Luxury Saffron Hamper' }).first()` in the admin table and `page.locator('main').getByText('E2E Luxury Saffron Hamper').first()` on the storefront, and expanded Test 2 to exercise the full create (with mandatory primary + optional gallery images), edit, duplicate, safe-delete, and publish/unpublish lifecycle.

### Bug 2 — Customer Checkout 45s Timeout (`CartDrawer` Overlay Blocking Clicks)
- **Location**: `frontend/src/pages/ProductDetailPage.tsx` and `frontend/src/pages/CheckoutPage.tsx`
- **Root Cause**: Clicking **Buy Now** on `ProductDetailPage` invoked `addItem()`, which sets `isDrawerOpen: true` in `cartStore`. Navigating directly to `/checkout` left `CartDrawer` open over the checkout form, intercepting pointer events on the **Continue** button until the 45-second timeout expired.
- **Fix**:
  1. `ProductDetailPage.tsx` now calls `closeDrawer()` immediately before navigating to `/checkout` on **Buy Now**.
  2. `CheckoutPage.tsx` calls `closeDrawer()` on mount via `useEffect` as a defensive guard.
  3. Enabled `trace: 'retain-on-failure'` in `frontend/playwright.config.ts` for future diagnostics.

## 2. Product Image Upload on Product Creation Page
- **Location**: `frontend/src/admin/AdminCataloguePage.tsx`
- **Issue**: Previously, product photography could only be uploaded in edit mode after creating the product.
- **Fix**: Added a dedicated **Product Photography** fieldset directly inside the **Add Product** modal with:
  - **1 Mandatory Primary Product Image** (validated for JPG/PNG/WebP and <= 5 MB, live thumbnail preview, blocks submission if missing).
  - **Additional Gallery Images (Optional)** supporting multi-file selection, live previews, and individual removal.
  - Automatic sequential upload immediately after `POST /api/v1/admin/products/` succeeds (`is_featured='true'` for the primary image, `'false'` for additional images).

## 3. Client Private Pickup Details, 3-Mode Shipping & COD Default
- **Backend**:
  - `backend/apps/shipping/models.py`: Added private admin-only `ShippingSettings` singleton (storing client pickup details privately in DB—never exposed in public frontend or public APIs), `per_kg_rate` on `ShippingZone`, and manual shipment tracking fields (`provider`, `shipment_status`, `shipping_charge_actual`, `weight_grams`, `length_cm`, `breadth_cm`, `height_cm`, `shipment_date`, `label_file`) on `Shipment`.
  - `backend/apps/shipping/views.py` & `backend/config/urls.py`: Added `/api/v1/admin/settings/shipping/`, `/api/v1/admin/shipping/shipments/` (8 status counts), `/api/v1/admin/shipping/manual/<order_id>/` (with unpaid-order block, duplicate AWB prevention, strict `http(s)://` tracking URL validation, automatic Delhivery tracking URL generation, label file upload, and audit logging), and `/api/v1/admin/shipping/shiprocket/test-connection/`.
  - `backend/apps/payments/models.py` & `backend/apps/orders/services.py`: Disabled COD by default (`cod_enabled=False`, toggle preserved in Admin Payment Settings), rejected COD orders on the backend when disabled, and rejected `UPI_QR` checkout if `merchant_upi_id` is unconfigured.
- **Frontend**:
  - `frontend/src/admin/AdminShippingDashboardPage.tsx` wired to `/admin/shipping` in `frontend/src/App.tsx`: Full 3-tab Shipping & Logistics Studio (Shipments Management + Manual Shipment modal with Delhivery/Shiprocket portal links, Private Pickup & 3-Mode Settings, and Pincode Rules).
  - `frontend/src/pages/CheckoutPage.tsx`: Hides Cash on Delivery when `cod_enabled` is false.
  - `frontend/src/pages/TrackOrderPage.tsx`: Displays courier, AWB/tracking number, shipment status, dispatch date, estimated delivery date, and validated `https://` **Track Shipment** link.
