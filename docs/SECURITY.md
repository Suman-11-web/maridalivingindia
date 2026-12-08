# Security Architecture & Payment Verification Rules

## Core Security Controls
- **No `localStorage` Admin Tokens**: Admin authentication uses Django `HttpOnly` session cookies + CSRF double-submit protection (`X-CSRFToken`) + brute-force lockout (6 failed attempts -> 15-minute cooldown) + DRF `ScopedRateThrottle` (`10/minute` on login, `20/minute` on checkout, `15/minute` on payment proof submission & enquiries).
- **Role-Based Access Control (RBAC)**: Every `/api/v1/admin/*` view enforces `IsAdminStaff` plus granular capability checks (`can_manage_catalogue`, `can_manage_orders`, `can_verify_payments`, `can_manage_customers`, `can_manage_cms`, `can_manage_settings`, `can_view_reports`).
- **Guest Order Privacy**: Guest tracking and PDF invoice endpoints require both `order_number` and a 32-byte URL-safe cryptographic `access_token`. Predictable numeric IDs are never exposed publicly.
- **Server-Side Pricing & Idempotency**: Checkout ignores all client-submitted prices, recomputes totals from database records, prevents duplicate order creation via `idempotency_key`, and reserves stock atomically (`select_for_update`).
- **Upload Hardening**: Product images and payment proofs are validated via Pillow (`img.verify()`, format allowlist JPEG/PNG/WebP, 5 MB max size, 4500px max dimension) and saved with randomized UUID filenames.
- **Private Payment Evidence**: Payment screenshots are saved in `PRIVATE_MEDIA_ROOT` outside `/media/` and streamed only via `/api/v1/admin/payments/submissions/<id>/screenshot/` to staff with `can_verify_payments`.
- **CSV Formula Injection Protection**: All exported CSV cells pass through `sanitize_csv_cell()` to neutralize leading `=`, `+`, `-`, `@` payloads.
- **No Unsafe CMS HTML/JS**: CMS legal and content pages store structured plain-text JSON sections rather than raw HTML or JavaScript.

## Manual UPI Payment Workflow Rules
1. Guest creates order -> `PAYMENT_PENDING`.
2. Guest pays via configured static UPI QR or `upi://pay?...` deep link -> submits UTR + optional screenshot -> `PAYMENT_UNDER_REVIEW`.
3. System **never** marks an order `PAID` automatically upon opening a UPI app or submitting a UTR/screenshot.
4. Authorized staff verifies the actual credit in the business bank statement, checks exact received amount, and approves -> `PAID` (with immutable `PaymentAudit` record storing staff email, timestamp, UTR, and received amount).
5. Approved UTRs are enforced unique (`approved_utr` unique DB constraint) so a verified UTR can never be reused on another order.
6. Manual refunds are recorded only after the business executes the real bank/UPI refund transaction.
