# Database Schema, Admin Guide, Payment Workflow, Testing & Client Handover

## 1. Database Models (`DATABASE.md` Summary)
34 normalized Django models across 14 apps with decimal monetary fields, indexes on frequently filtered status/date/lookup columns, unique constraints (`approved_utr`, `order_number`, `access_token`, `idempotency_key`, `sku`, `slug`), and price/name snapshots on `OrderItem`, `HamperConfiguration`, `HamperConfigurationItem`, and `Invoice`.

## 2. Admin Guide (`ADMIN_GUIDE.md` Summary)
1. Create your first superuser via `python manage.py createsuperuser` (never share or hardcode default passwords).
2. Sign in at `/admin/login`.
3. Configure your live **Merchant UPI ID**, **Merchant Display Name**, and upload your official **Static UPI QR image** under **System -> Payment Settings**.
4. Update **Storefront Branding, Contact Email/Phone, WhatsApp Number, Studio Address, and GST/Tax settings** under **Website -> Branding & Colours**.
5. Replace all demonstration products (`is_demo=True`) with approved client products and photography under **Catalogue -> Products**.
6. Review and update legal policy drafts under **Website -> Legal & Pages**.

## 3. Manual UPI Verification Workflow (`PAYMENT_WORKFLOW.md` Summary)
1. Customer places order -> `PAYMENT_PENDING` (stock reserved for 30 minutes).
2. Customer scans official UPI QR or taps UPI app intent -> submits 12-digit UTR & optional screenshot -> `PAYMENT_UNDER_REVIEW`.
3. Staff opens **Workspace -> Payments**, checks actual credit in Mrida's bank account, inspects private screenshot if uploaded, and clicks **Approve Paid** (or **Reject** with reason).
4. Approved orders transition to `PAID` and `CONFIRMED` with an immutable `PaymentAudit` record. Approved UTRs cannot be reused.

## 4. Testing (`TESTING.md` Summary)
- Backend test suite (`backend/apps/orders/tests.py`) validates catalogue filtering, pincode shipping, hamper pricing, coupons, price-manipulation resistance, checkout idempotency, guest token enforcement, malicious upload rejection, private screenshot RBAC, UPI approval/rejection, duplicate UTR blocking, COD collection, cancellation stock release, manual refund recording, and ReportLab PDF generation.
- Frontend verification runs `npm run typecheck` (`tsc --noEmit`) and `npm run build` (Vite production bundle).

## 5. Client Handover & AI Image Asset Mapping (`CLIENT_HANDOVER.md`)
Before commercial launch, the client must supply:
- Real Merchant UPI ID & official static UPI QR image
- Real contact phone, WhatsApp number, email, and Bengaluru studio address
- Legal business name & GSTIN (only if GST-registered)
- Approved legal policies (Privacy, Terms, Shipping, Cancellation, Refund)
- Verified customer testimonials (replace the editable CMS placeholder)
- Final client-approved product photographs (replacing the demonstration WebP files in `frontend/public/images/`). The 14 bespoke AI-generated luxury studio images produced during this build can be saved directly into `frontend/public/images/` matching these exact paths:
  - `hero/hero-olive-hamper.webp` & `hero/hero-mobile-portrait.webp`
  - `categories/wedding-hampers.webp`, `bridesmaid-hampers.webp`, `corporate-gifting.webp`, `return-gifts.webp`, `candle-collections.webp`, `festive-hampers.webp`, `customised-gifts.webp`
  - `products/wedding-trousseau.webp`, `bridesmaid-blush.webp`, `corporate-executive.webp`, `candle-trio.webp`, `return-gift-ensemble.webp`, `festive-grand.webp`, `wellness-truffle.webp`
  - `backgrounds/hamper-builder-flatlay.webp`, `banners/wedding-hero.webp`, `banners/corporate-hero.webp`, `branding/luxury-packaging.webp`, `branding/about-atelier.webp`
