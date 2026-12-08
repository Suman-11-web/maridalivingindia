# Architecture — Mrida Living India

## System Overview
- **Storefront & Admin SPA (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4, deployed to Vercel with SPA rewrites (`vercel.json`) and route-level code splitting (Admin Studio and Recharts load lazily only when visiting `/admin/*`).
- **REST API Backend (`backend/`)**: Django 5.2 LTS + Django REST Framework under `/api/v1/`, deployed to PythonAnywhere WSGI free tier with zero dependency on Redis, Celery, Docker, or WebSockets.
- **Database**: SQLite3 by default for initial demonstration; environment-switchable (`DB_ENGINE=mysql|postgres`) with zero model changes for commercial scaling.

## 14 Domain Apps
`accounts`, `customers`, `catalogue`, `inventory`, `hampers`, `orders`, `payments`, `shipping`, `coupons`, `invoices`, `enquiries`, `analytics`, `cms`, `audit`.

## Key Architectural Decisions
1. **Guest-First Commerce**: Customers shop without creating accounts. Guest order tracking and PDF invoice access are protected by cryptographically random `access_token` values paired with `order_number`.
2. **Server-Authoritative Pricing & Stock**: Cart validation, custom hamper pricing, coupon discounts, pincode shipping, COD charges, and tax are computed exclusively on the backend inside `@transaction.atomic` blocks with `select_for_update` stock reservations.
3. **Request-Time Reservation Cleanup**: Because PythonAnywhere free tier does not support always-on Celery workers, expired `PAYMENT_PENDING` stock reservations are released deterministically at request time via `release_expired_reservations()`.
4. **HttpOnly Cookie Admin Auth**: Staff authenticate via Django session cookies (`HttpOnly`, `SameSite=None; Secure` in cross-origin production) + CSRF header (`X-CSRFToken`). Zero admin tokens are stored in `localStorage`.
5. **SEO & Prerendering Note**: As a client-rendered Vite SPA, dynamic `<title>`, meta descriptions, and `robots.txt` are implemented on every route. For full crawler HTML snapshots on launch, enable Vercel's prerender/edge caching or migrate public marketing/product routes to SSR when scaling.
