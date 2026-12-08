# Production Readiness Report — Mrida Living India

## Executive Summary
The Mrida Living India platform has undergone a full-stack audit, demonstration-data cleanup (with database backup preserved), Admin Catalogue & resource CRUD upgrade, strict order/payment/Shiprocket state-machine hardening, and automated regression testing.

## Database Cleanup & Backup
- **Pre-cleanup backup**: `backend/backups/db_backup_20261208_pre_cleanup.sqlite3`
- **Removed demonstration data**: 8 seeded demo products, 13 demo variants, 8 demo product images, 14 demo hamper components, 2 local test orders & 1 test customer record created against demo products, 2 demo coupons (`MRIDA10`, `FESTIVE500`), 1 sample testimonial placeholder, test unserviceable pincode `799999`, and placeholder `mridaliving.demo@upi`.
- **Preserved production data**: 1 `AdminUser` superuser account, 4 `StaffRole` definitions, 7 product categories, 6 occasions, 3 gift packaging options, 3 hamper box sizes, 2 shipping zones, 9 real Indian pincodes, 4 homepage banners, 7 editable legal/content pages, WebsiteSettings, and all 8 optimised WebP homepage photographs (`frontend/public/images/*.webp`) plus all 8 original PNGs (`requiredimg/`).
- **Production seed guard**: `python manage.py seed_demo` now refuses to run when `DEBUG=False` unless `--force` is explicitly passed.

## Remaining Launch Blockers (Client Action Required)
1. **Merchant UPI Configuration**: Enter real Merchant UPI ID and upload official Static UPI QR image in Admin Studio -> System -> Payment Settings.
2. **Real Product Catalogue**: Add actual products and photography via Admin Studio -> Catalogue -> Products (and hamper components under Catalogue -> Hamper Builder).
3. **Live Shiprocket Credentials & Hosting**: Add `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION`, `SHIPROCKET_PICKUP_PINCODE`, `SHIPROCKET_WEBHOOK_TOKEN`, and set `SHIPROCKET_MOCK_MODE=False`. Note that PythonAnywhere Free blocks outbound HTTPS to Shiprocket; live Shiprocket requires a paid PythonAnywhere plan or Render/Railway/AWS EC2.
4. **Business Contact & Legal Review**: Update phone, WhatsApp, email, address, optional GSTIN, and review the editable legal policy drafts before commercial launch.
