# REST API Reference (`/api/v1/`)

Interactive OpenAPI Swagger UI is available at `/api/v1/docs/` and raw OpenAPI schema at `/api/v1/schema/`.

## Public Endpoints
- `GET /api/v1/products/` — Paginated, searchable, filterable product catalogue (`category`, `occasion`, `featured`, `bestseller`, `seasonal`, `in_stock`, `min_price`, `max_price`, `sort`)
- `GET /api/v1/products/<slug>/` — Product detail with images, variants, packaging options, and related products
- `GET /api/v1/categories/` & `/api/v1/categories/<slug>/` — Active categories
- `GET /api/v1/occasions/` & `/api/v1/packaging/` — Occasions and gift packaging options
- `GET /api/v1/banners/`, `GET /api/v1/website-settings/`, `GET /api/v1/pages/<slug>/` — Storefront CMS
- `GET|POST /api/v1/shipping/check/` — Pincode serviceability, shipping fee, COD eligibility, delivery timeline
- `POST /api/v1/coupons/validate/` — Server-side coupon validation
- `POST /api/v1/cart/validate/` — Full server-side cart & total verification
- `GET /api/v1/hampers/options/` & `POST /api/v1/hampers/validate/` — Custom hamper builder options and server pricing
- `POST /api/v1/checkout/` — Transactional, idempotent guest checkout
- `GET /api/v1/orders/<order_number>/?token=<access_token>` — Secure guest order tracking
- `GET /api/v1/orders/<order_number>/invoice/?token=<access_token>` — ReportLab PDF invoice download
- `GET /api/v1/orders/<order_number>/payment/?token=<access_token>` — UPI QR, merchant VPA & deep-link intent
- `POST /api/v1/payments/submit/` — Submit UTR & optional private screenshot (`multipart/form-data`)
- `POST /api/v1/enquiries/corporate/`, `/enquiries/wedding/`, `/contact/` — Lead & enquiry capture

## Protected Admin Endpoints (`/api/v1/admin/*`)
Require `HttpOnly` Django session cookie + `X-CSRFToken` header + staff RBAC capability:
- Auth: `GET /admin/auth/csrf/`, `POST /admin/auth/login/`, `POST /admin/auth/logout/`, `GET /admin/auth/me/`
- Analytics & Reports: `GET /admin/dashboard/`, `GET /admin/reports/export/?type=sales|payments|inventory`
- Catalogue: `/admin/products/` (incl. `/archive/`, `/images/`, `/images/reorder/`, `/export-csv/`, `/import-csv/`), `/admin/categories/`, `/admin/variants/`, `/admin/packaging/`, `/admin/inventory/`, `/admin/hamper-boxes/`, `/admin/hamper-components/`
- Orders & Payments: `/admin/orders/` (incl. `/fulfilment/`, `/tracking/`, `/refund/`, `/invoice/`, `/export-csv/`), `/admin/payments/` (incl. `/approve/`, `/reject/`, `/collect-cod/`), `GET /admin/payments/submissions/<id>/screenshot/`
- Customers, Marketing, Business, CMS & System: `/admin/customers/` (incl. `/anonymize/`), `/admin/coupons/`, `/admin/banners/`, `/admin/sections/`, `/admin/pages/`, `/admin/testimonials/`, `/admin/enquiries/corporate|wedding|contact/`, `/admin/shipping/zones|pincodes/`, `/admin/settings/payment/`, `/admin/settings/website/`, `/admin/staff/roles|users/`, `/admin/activity-logs/`
