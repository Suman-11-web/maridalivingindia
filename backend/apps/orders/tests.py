from decimal import Decimal
from io import BytesIO
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase
from PIL import Image
from rest_framework.test import APIClient
from apps.accounts.models import AdminUser, StaffRole
from apps.catalogue.models import Category, Product
from apps.hampers.models import HamperBoxSize, HamperComponent
from apps.orders.models import Order
from apps.payments.models import Payment, PaymentSettings, PaymentSubmission
from apps.shipping.models import ShippingSettings


def make_test_image(name="proof.png", fmt="PNG", size=(200, 200), color=(57, 69, 31)):
    buf = BytesIO()
    Image.new("RGB", size, color).save(buf, format=fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type=f"image/{fmt.lower()}")


class MridaEndToEndAPITestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", force=True)
        cls.super_role = StaffRole.objects.get(slug="super-admin")
        cls.merch_role = StaffRole.objects.get(slug="merchandising")
        cls.admin = AdminUser.objects.create_superuser(
            username="admin_test",
            email="admin@mridatest.local",
            password="StrongTestPassword!2026",
            role=cls.super_role,
        )
        cls.merch_user = AdminUser.objects.create_user(
            username="merch_test",
            email="merch@mridatest.local",
            password="StrongTestPassword!2026",
            is_staff=True,
            role=cls.merch_role,
        )

    def setUp(self):
        self.client = APIClient()
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin)

    def test_public_catalogue_and_category_filtering(self):
        res = self.client.get("/api/v1/products/?category=wedding-hampers")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.data["count"], 1)
        for item in res.data["results"]:
            self.assertEqual(item["category_slug"], "wedding-hampers")

    def test_pincode_shipping_calculation(self):
        ok = self.client.get("/api/v1/shipping/check/?pincode=560038&subtotal=1500")
        self.assertEqual(ok.status_code, 200)
        self.assertTrue(ok.data["serviceable"])
        self.assertEqual(Decimal(ok.data["shipping_charge"]), Decimal("99.00"))

        free = self.client.get("/api/v1/shipping/check/?pincode=560038&subtotal=3000")
        self.assertEqual(Decimal(free.data["shipping_charge"]), Decimal("0.00"))

        unserv = self.client.get("/api/v1/shipping/check/?pincode=799999&subtotal=2000")
        self.assertFalse(unserv.data["serviceable"])

    def test_custom_hamper_validation_and_server_pricing(self):
        box = HamperBoxSize.objects.get(slug="petite-keepsake")
        comps = list(HamperComponent.objects.all()[:2])
        # Under min_items fails
        bad = self.client.post("/api/v1/hampers/validate/", {
            "box_size_id": box.id,
            "items": [{"component_id": comps[0].id, "quantity": 1}],
        }, format="json")
        self.assertEqual(bad.status_code, 400)

        # Valid hamper calculates exact server price
        good = self.client.post("/api/v1/hampers/validate/", {
            "box_size_id": box.id,
            "items": [
                {"component_id": comps[0].id, "quantity": 1},
                {"component_id": comps[1].id, "quantity": 1},
            ],
        }, format="json")
        self.assertEqual(good.status_code, 200)
        expected = box.base_price + comps[0].price + comps[1].price
        self.assertEqual(Decimal(good.data["total_price"]), expected)

    def test_coupon_validation(self):
        res = self.client.post("/api/v1/coupons/validate/", {"code": "MRIDA10", "subtotal": "3000"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Decimal(res.data["discount"]), Decimal("300.00"))

        low = self.client.post("/api/v1/coupons/validate/", {"code": "MRIDA10", "subtotal": "500"}, format="json")
        self.assertEqual(low.status_code, 400)

    def test_full_upi_checkout_verification_duplicate_utr_and_invoice(self):
        product = Product.objects.get(slug="royal-ivory-wedding-trousseau-hamper")
        initial_stock = product.stock_quantity

        # Client attempts price manipulation by passing fake unit_price=1 — server must ignore it!
        checkout_payload = {
            "idempotency_key": "idem-upi-test-001",
            "customer_name": "Ananya Rao",
            "customer_email": "ananya@example.com",
            "customer_phone": "9845012345",
            "shipping_house_number": "14B",
            "shipping_street": "100 Feet Road, Indiranagar",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "UPI_QR",
            "coupon_code": "MRIDA10",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1, "unit_price": "1.00"}],
        }
        res = self.client.post("/api/v1/checkout/", checkout_payload, format="json")
        self.assertEqual(res.status_code, 201)
        order_number = res.data["order_number"]
        token = res.data["access_token"]
        # Verify server ignored tampered price (4450 - 10% = 4005, free shipping >= 2500)
        self.assertEqual(Decimal(res.data["subtotal"]), Decimal("4450.00"))
        self.assertEqual(Decimal(res.data["discount_amount"]), Decimal("445.00"))
        self.assertEqual(Decimal(res.data["total_amount"]), Decimal("4005.00"))
        self.assertEqual(res.data["payment_status"], "PAYMENT_PENDING")

        # Duplicate checkout with same idempotency_key returns existing order without double-reserving stock
        dup = self.client.post("/api/v1/checkout/", checkout_payload, format="json")
        self.assertEqual(dup.status_code, 201)
        self.assertEqual(dup.data["order_number"], order_number)
        product.refresh_from_db()
        self.assertEqual(product.stock_quantity, initial_stock - 1)

        # Guest order tracking blocked without token, allowed with token
        blocked = self.client.get(f"/api/v1/orders/{order_number}/")
        self.assertEqual(blocked.status_code, 403)
        allowed = self.client.get(f"/api/v1/orders/{order_number}/?token={token}")
        self.assertEqual(allowed.status_code, 200)

        # Malicious non-image screenshot upload is rejected
        bad_file = SimpleUploadedFile("shell.php", b"<?php echo 1; ?>", content_type="image/png")
        bad_sub = self.client.post("/api/v1/payments/submit/", {
            "order_number": order_number,
            "access_token": token,
            "utr_number": "UTR409876543210",
            "screenshot": bad_file,
        })
        self.assertEqual(bad_sub.status_code, 400)

        # Valid UTR + screenshot moves status to PAYMENT_UNDER_REVIEW (never PAID automatically)
        good_sub = self.client.post("/api/v1/payments/submit/", {
            "order_number": order_number,
            "access_token": token,
            "utr_number": "UTR409876543210",
            "screenshot": make_test_image(),
        })
        self.assertEqual(good_sub.status_code, 201)
        self.assertEqual(good_sub.data["payment_status"], "PAYMENT_UNDER_REVIEW")

        sub_obj = PaymentSubmission.objects.first()
        # Private screenshot blocked for anonymous and merchandising role without payment permission
        self.assertEqual(
            self.client.get(f"/api/v1/admin/payments/submissions/{sub_obj.id}/screenshot/").status_code, 403
        )
        merch_client = APIClient()
        merch_client.force_authenticate(user=self.merch_user)
        self.assertEqual(
            merch_client.get(f"/api/v1/admin/payments/submissions/{sub_obj.id}/screenshot/").status_code, 403
        )
        # Allowed for authorized payment verifier admin
        self.assertEqual(
            self.admin_client.get(f"/api/v1/admin/payments/submissions/{sub_obj.id}/screenshot/").status_code, 200
        )

        # Admin approves payment
        payment = Payment.objects.get(order__order_number=order_number)
        approve = self.admin_client.post(f"/api/v1/admin/payments/{payment.id}/approve/", {
            "received_amount": "4005.00",
            "verified_utr": "UTR409876543210",
            "notes": "Verified on HDFC statement",
        }, format="json")
        self.assertEqual(approve.status_code, 200)
        self.assertEqual(approve.data["status"], "PAID")

        # Invoice PDF generation works for guest with token
        inv = self.client.get(f"/api/v1/orders/{order_number}/invoice/?token={token}")
        self.assertEqual(inv.status_code, 200)
        self.assertTrue(inv.content.startswith(b"%PDF-"))

        # Second order attempting to reuse already-approved UTR must be rejected
        checkout2 = dict(checkout_payload, idempotency_key="idem-upi-test-002", coupon_code="")
        res2 = self.client.post("/api/v1/checkout/", checkout2, format="json")
        self.assertEqual(res2.status_code, 201)
        reuse = self.client.post("/api/v1/payments/submit/", {
            "order_number": res2.data["order_number"],
            "access_token": res2.data["access_token"],
            "utr_number": "UTR409876543210",
        }, format="json")
        self.assertEqual(reuse.status_code, 400)

        # Payment rejection workflow on second order
        payment2 = Payment.objects.get(order__order_number=res2.data["order_number"])
        rej = self.admin_client.post(f"/api/v1/admin/payments/{payment2.id}/reject/", {
            "reason": "UTR not found in bank statement",
        }, format="json")
        self.assertEqual(rej.status_code, 200)
        self.assertEqual(rej.data["status"], "PAYMENT_REJECTED")

        # Order cancellation releases reserved stock
        order2 = Order.objects.get(order_number=res2.data["order_number"])
        stock_before_cancel = Product.objects.get(pk=product.pk).stock_quantity
        cancel_res = self.admin_client.post(f"/api/v1/admin/orders/{order2.id}/fulfilment/", {
            "fulfilment_status": "CANCELLED",
            "note": "Customer requested cancellation",
        }, format="json")
        self.assertEqual(cancel_res.status_code, 200)
        self.assertEqual(Product.objects.get(pk=product.pk).stock_quantity, stock_before_cancel + 1)

        # Manual refund recording on paid order1
        order1 = Order.objects.get(order_number=order_number)
        ref = self.admin_client.post(f"/api/v1/admin/orders/{order1.id}/refund/", {
            "amount": "4005.00",
            "refund_reference": "REF-UPI-998877",
            "reason": "Damaged in transit replacement declined",
        }, format="json")
        self.assertEqual(ref.status_code, 200)
        self.assertEqual(ref.data["payment_status"], "REFUNDED")

    def test_cod_order_and_collection_plus_admin_permissions(self):
        # By default COD is disabled -> checkout with COD must be rejected
        product = Product.objects.get(slug="botanical-hearth-artisanal-candle-trio")
        disabled_cod = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-cod-disabled-001",
            "customer_name": "Rohan Kulkarni",
            "customer_email": "rohan@example.com",
            "customer_phone": "9880011223",
            "shipping_house_number": "42",
            "shipping_street": "Koramangala 4th Block",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560034",
            "payment_method": "COD",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1}],
        }, format="json")
        self.assertEqual(disabled_cod.status_code, 400)

        # Admin enables COD explicitly -> COD checkout succeeds
        ps = PaymentSettings.get_solo()
        ps.cod_enabled = True
        ps.save()
        self.addCleanup(lambda: PaymentSettings.objects.filter(pk=ps.pk).update(cod_enabled=False))
        res = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-cod-001",
            "customer_name": "Rohan Kulkarni",
            "customer_email": "rohan@example.com",
            "customer_phone": "9880011223",
            "shipping_house_number": "42",
            "shipping_street": "Koramangala 4th Block",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560034",
            "payment_method": "COD",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1}],
        }, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["payment_status"], "COD_PENDING")
        self.assertEqual(Decimal(res.data["cod_charge"]), Decimal("99.00"))

        # Unauthorized access to admin dashboard blocked
        self.assertEqual(self.client.get("/api/v1/admin/dashboard/").status_code, 403)

        # Admin confirms COD collection
        payment = Payment.objects.get(order__order_number=res.data["order_number"])
        cod_res = self.admin_client.post(f"/api/v1/admin/payments/{payment.id}/collect-cod/", {
            "collected_amount": res.data["total_amount"],
            "notes": "Collected by delivery partner",
        }, format="json")
        self.assertEqual(cod_res.status_code, 200)
        self.assertEqual(cod_res.data["status"], "COD_COLLECTED")

        # Admin product creation + image upload
        cat = Category.objects.first()
        prod_res = self.admin_client.post("/api/v1/admin/products/", {
            "title": "Test Heritage Brass Box",
            "slug": "test-heritage-brass-box",
            "sku": "MLI-TST-999",
            "category": cat.id,
            "description": "Test description",
            "regular_price": "2500.00",
            "stock_quantity": 10,
        }, format="json")
        self.assertEqual(prod_res.status_code, 201)
        img_res = self.admin_client.post(f"/api/v1/admin/products/{prod_res.data['id']}/images/", {
            "image": make_test_image("box.webp", fmt="WEBP"),
            "alt_text": "Heritage box",
            "is_featured": True,
        })
        self.assertEqual(img_res.status_code, 201)

    def test_shiprocket_mock_lifecycle_and_duplicate_prevention(self):
        ps = PaymentSettings.get_solo()
        ps.cod_enabled = True
        ps.save()
        self.addCleanup(lambda: PaymentSettings.objects.filter(pk=ps.pk).update(cod_enabled=False))
        product = Product.objects.get(slug="botanical-hearth-artisanal-candle-trio")
        checkout_res = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-sr-001",
            "customer_name": "Kavya Nair",
            "customer_email": "kavya@example.com",
            "customer_phone": "9845099887",
            "shipping_house_number": "7A",
            "shipping_street": "Indiranagar 12th Main",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "COD",
            "preferred_delivery_date": "2026-12-20",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1}],
        }, format="json")
        self.assertEqual(checkout_res.status_code, 201)
        order = Order.objects.get(order_number=checkout_res.data["order_number"])
        self.assertEqual(str(order.preferred_delivery_date), "2026-12-20")

        # 1. COD order must be confirmed before Shiprocket shipment creation
        unconfirmed = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/create/")
        self.assertEqual(unconfirmed.status_code, 400)

        # Confirm COD order first
        conf = self.admin_client.post(f"/api/v1/admin/orders/{order.id}/fulfilment/", {
            "fulfilment_status": "CONFIRMED",
        }, format="json")
        self.assertEqual(conf.status_code, 200)

        # 2. Serviceability check (mock mode)
        serv = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/serviceability/")
        self.assertEqual(serv.status_code, 200)
        self.assertTrue(serv.data["serviceable"])

        # 3. Create shipment -> AWB assigned & flagged is_mock=True
        created = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/create/")
        self.assertEqual(created.status_code, 200)
        self.assertEqual(created.data["provider"], "SHIPROCKET")
        self.assertTrue(created.data["is_mock"])
        self.assertTrue(created.data["awb_code"].startswith("AWB"))

        # 4. Duplicate shipment creation must be blocked
        dup = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/create/")
        self.assertEqual(dup.status_code, 400)

        # 5. Generate label, schedule pickup, sync tracking, webhook idempotency, cancel
        self.assertEqual(self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/label/").status_code, 200)
        pickup = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/pickup/")
        self.assertEqual(pickup.status_code, 200)
        self.assertEqual(pickup.data["shiprocket_status"], "PICKUP_SCHEDULED")
        track = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/track/")
        self.assertEqual(track.status_code, 200)
        self.assertEqual(track.data["shiprocket_status"], "IN_TRANSIT")

        # Duplicate webhook ignored safely
        wh1 = self.client.post("/api/v1/shipping/shiprocket/webhook/", {
            "awb": created.data["awb_code"], "current_status": "IN_TRANSIT",
        }, format="json")
        self.assertEqual(wh1.status_code, 200)
        self.assertTrue(wh1.data.get("duplicate_ignored"))

        cancel = self.admin_client.post(f"/api/v1/admin/shipping/shiprocket/{order.id}/cancel/")
        self.assertEqual(cancel.status_code, 200)
        self.assertEqual(cancel.data["shiprocket_status"], "CANCELLED")

    def test_complete_product_crud_safe_delete_state_machine_and_health(self):
        # Health check
        h = self.client.get("/api/v1/health/")
        self.assertEqual(h.status_code, 200)
        self.assertEqual(h.json()["status"], "ok")

        # Create, Edit, Duplicate, Publish/Unpublish, Image Upload & Delete, Safe Delete
        cat = Category.objects.first()
        create = self.admin_client.post("/api/v1/admin/products/", {
            "title": "Artisanal Mysore Candle Box",
            "slug": "artisanal-mysore-candle-box",
            "sku": "MLI-CRUD-01",
            "category": cat.id,
            "description": "Hand-poured soy candle set.",
            "regular_price": "2200.00",
            "discount_price": "1890.00",
            "stock_quantity": 15,
            "weight_grams": 900,
            "length_cm": "28.00",
            "breadth_cm": "22.00",
            "height_cm": "10.00",
            "is_active": True,
        }, format="json")
        self.assertEqual(create.status_code, 201)
        pid = create.data["id"]

        # Edit
        edit = self.admin_client.patch(f"/api/v1/admin/products/{pid}/", {
            "title": "Artisanal Mysore Candle Box (Updated)",
            "stock_quantity": 20,
        }, format="json")
        self.assertEqual(edit.status_code, 200)
        self.assertEqual(edit.data["stock_quantity"], 20)

        # Upload image, verify it is served at /media/... even with DEBUG=False, & delete image
        img_up = self.admin_client.post(f"/api/v1/admin/products/{pid}/images/", {
            "image": make_test_image("c.webp", fmt="WEBP"),
            "is_featured": True,
        })
        self.assertEqual(img_up.status_code, 201)
        media_path = img_up.data["image"]
        self.assertTrue("/media/" in media_path)
        rel_media = media_path[media_path.index("/media/"):]
        served_img = self.client.get(rel_media)
        self.assertEqual(served_img.status_code, 200)
        img_del = self.admin_client.delete(f"/api/v1/admin/products/{pid}/images/{img_up.data['id']}/")
        self.assertEqual(img_del.status_code, 200)

        # Duplicate & Unpublish/Publish
        dup = self.admin_client.post(f"/api/v1/admin/products/{pid}/duplicate/")
        self.assertEqual(dup.status_code, 201)
        self.assertFalse(dup.data["is_active"])
        pub = self.admin_client.post(f"/api/v1/admin/products/{dup.data['id']}/publish/")
        self.assertTrue(pub.data["is_active"])

        # Safe delete unreferenced clone -> permanently deleted
        del_unref = self.admin_client.delete(f"/api/v1/admin/products/{dup.data['id']}/")
        self.assertEqual(del_unref.status_code, 200)
        self.assertTrue(del_unref.data["deleted"])

        # Place unverified UPI order on original product -> verify cannot ship unverified UPI order & safe delete archives instead of hard delete
        ord_res = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-crud-guard-01",
            "customer_name": "Priya Menon",
            "customer_email": "priya@example.com",
            "customer_phone": "9845055443",
            "shipping_house_number": "12",
            "shipping_street": "Jayanagar",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "UPI_QR",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": pid, "quantity": 1}],
        }, format="json")
        self.assertEqual(ord_res.status_code, 201)
        order_obj = Order.objects.get(order_number=ord_res.data["order_number"])

        # Unverified prepaid UPI order cannot be packed/shipped
        self.admin_client.post(f"/api/v1/admin/orders/{order_obj.id}/fulfilment/", {"fulfilment_status": "CONFIRMED"}, format="json")
        self.admin_client.post(f"/api/v1/admin/orders/{order_obj.id}/fulfilment/", {"fulfilment_status": "PROCESSING"}, format="json")
        blocked_pack = self.admin_client.post(f"/api/v1/admin/orders/{order_obj.id}/fulfilment/", {"fulfilment_status": "PACKED"}, format="json")
        self.assertEqual(blocked_pack.status_code, 400)

        # Safe delete on referenced product -> soft archived, NOT hard deleted
        del_ref = self.admin_client.delete(f"/api/v1/admin/products/{pid}/")
        self.assertEqual(del_ref.status_code, 200)
        self.assertFalse(del_ref.data["deleted"])
        self.assertTrue(del_ref.data["archived"])
        self.assertTrue(Product.objects.filter(pk=pid, is_archived=True).exists())

    def test_manual_delhivery_and_shiprocket_shipments_private_pickup_and_upi_guard(self):
        # 1. Private pickup settings are admin-only and never exposed in public website-settings
        self.assertEqual(self.client.get("/api/v1/admin/settings/shipping/").status_code, 403)
        adm_set = self.admin_client.patch("/api/v1/admin/settings/shipping/", {
            "pickup_contact_name": "Test Studio Manager",
            "pickup_contact_phone": "9000000001",
            "pickup_address": "101 Sample Studio Lane, Test Layout",
            "pickup_city": "Bangalore",
            "pickup_state": "Karnataka",
            "pickup_pincode": "560064",
            "shipping_mode": "MANUAL_DIRECT_COURIER",
            "preferred_courier": "Delhivery",
        }, format="json")
        pub_settings = self.client.get("/api/v1/website-settings/")
        self.assertEqual(pub_settings.status_code, 200)
        self.assertNotIn("Sample Studio Lane", str(pub_settings.data))
        self.assertNotIn("Test Studio Manager", str(pub_settings.data))
        self.assertEqual(adm_set.status_code, 200)
        self.assertEqual(adm_set.data["preferred_courier"], "Delhivery")

        # 2. Unconfigured UPI ID rejects payable UPI checkout
        ps = PaymentSettings.get_solo()
        orig_upi = ps.merchant_upi_id
        ps.merchant_upi_id = ""
        ps.save()
        product = Product.objects.get(slug="botanical-hearth-artisanal-candle-trio")
        no_upi = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-no-upi-001",
            "customer_name": "Meera Iyer",
            "customer_email": "meera@example.com",
            "customer_phone": "9845011999",
            "shipping_house_number": "9",
            "shipping_street": "MG Road",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "UPI_QR",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1}],
        }, format="json")
        self.assertEqual(no_upi.status_code, 400)
        ps.merchant_upi_id = orig_upi
        ps.save()

        # 3. Create two UPI orders, verify unpaid order cannot be dispatched manually
        def create_paid_order(idem):
            r = self.client.post("/api/v1/checkout/", {
                "idempotency_key": idem,
                "customer_name": "Divya Shetty",
                "customer_email": "divya@example.com",
                "customer_phone": "9845022334",
                "shipping_house_number": "18",
                "shipping_street": "Whitefield",
                "shipping_city": "Bengaluru",
                "shipping_state": "Karnataka",
                "shipping_pincode": "560038",
                "payment_method": "UPI_QR",
                "terms_accepted": True,
                "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1}],
            }, format="json")
            self.assertEqual(r.status_code, 201)
            return Order.objects.get(order_number=r.data["order_number"]), r.data["access_token"]

        order1, token1 = create_paid_order("idem-manual-ship-001")
        # Unpaid UPI order blocked from manual dispatch
        unpaid_ship = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order1.id}/", {
            "provider": "MANUAL_DIRECT_COURIER",
            "courier_name": "Delhivery",
            "tracking_number": "DLV9988776655",
            "shipment_status": "SHIPPED",
        }, format="json")
        self.assertEqual(unpaid_ship.status_code, 400)

        # Approve payment for order1
        pay1 = Payment.objects.get(order=order1)
        self.admin_client.post(f"/api/v1/admin/payments/{pay1.id}/approve/", {
            "received_amount": str(order1.total_amount),
            "verified_utr": "UTR112233445566",
        }, format="json")

        # Reject invalid tracking URL scheme (javascript:/http)
        bad_url = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order1.id}/", {
            "provider": "MANUAL_DIRECT_COURIER",
            "courier_name": "Delhivery",
            "tracking_number": "DLV9988776655",
            "tracking_url": "javascript:alert(1)",
            "shipment_status": "SHIPPED",
        }, format="json")
        self.assertEqual(bad_url.status_code, 400)

        # Valid manual Delhivery shipment auto-generates HTTPS tracking URL and updates customer tracking
        ok_ship = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order1.id}/", {
            "provider": "MANUAL_DIRECT_COURIER",
            "courier_name": "Delhivery",
            "tracking_number": "DLV9988776655",
            "shipping_charge_actual": "120.00",
            "shipment_date": "2026-12-09",
            "estimated_delivery_date": "2026-12-12",
            "shipment_status": "SHIPPED",
        }, format="json")
        self.assertEqual(ok_ship.status_code, 200)
        self.assertEqual(ok_ship.data["courier_name"], "Delhivery")
        self.assertTrue(ok_ship.data["tracking_url"].startswith("https://www.delhivery.com/"))

        # Customer tracking endpoint returns new shipment fields
        track_view = self.client.get(f"/api/v1/orders/{order1.order_number}/?token={token1}")
        self.assertEqual(track_view.status_code, 200)
        self.assertEqual(track_view.data["shipment"]["tracking_number"], "DLV9988776655")
        self.assertEqual(track_view.data["shipment"]["shipment_status"], "SHIPPED")

        # Duplicate AWB across another paid order must be rejected
        order2, _ = create_paid_order("idem-manual-ship-002")
        pay2 = Payment.objects.get(order=order2)
        self.admin_client.post(f"/api/v1/admin/payments/{pay2.id}/approve/", {
            "received_amount": str(order2.total_amount),
            "verified_utr": "UTR223344556677",
        }, format="json")
        dup_awb = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order2.id}/", {
            "provider": "MANUAL_SHIPROCKET",
            "courier_name": "Delhivery",
            "tracking_number": "DLV9988776655",
            "shipment_status": "SHIPPED",
        }, format="json")
        self.assertEqual(dup_awb.status_code, 400)

        # Unique AWB for Manual Shiprocket succeeds
        sr_manual = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order2.id}/", {
            "provider": "MANUAL_SHIPROCKET",
            "courier_name": "Delhivery",
            "tracking_number": "SRM5544332211",
            "shiprocket_order_id": "SR-ORD-8899",
            "shipment_status": "IN_TRANSIT",
        }, format="json")
        self.assertEqual(sr_manual.status_code, 200)
        self.assertEqual(sr_manual.data["provider"], "MANUAL_SHIPROCKET")

        # Admin shipments dashboard returns overview counts
        dash = self.admin_client.get("/api/v1/admin/shipping/shipments/")
        self.assertEqual(dash.status_code, 200)
        self.assertIn("counts", dash.data)
        self.assertGreaterEqual(dash.data["counts"]["IN_TRANSIT"], 1)

    def test_security_hardening_image_optimization_docs_lock_and_password_change(self):
        # 1. OpenAPI schema & Swagger UI are locked to authenticated admin staff
        self.assertEqual(self.client.get("/api/v1/schema/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/docs/").status_code, 403)
        self.assertEqual(self.admin_client.get("/api/v1/schema/").status_code, 200)

        # 2. Malicious non-image file uploaded to product images endpoint is rejected (400)
        product = Product.objects.first()
        fake_script = SimpleUploadedFile("exploit.php", b"<?php system('id'); ?>", content_type="image/jpeg")
        bad_img = self.admin_client.post(f"/api/v1/admin/products/{product.id}/images/", {"image": fake_script})
        self.assertEqual(bad_img.status_code, 400)

        # 3. Valid PNG upload is optimized and converted to safe randomized .webp filename
        good_img = self.admin_client.post(f"/api/v1/admin/products/{product.id}/images/", {
            "image": make_test_image("camera_photo.png", fmt="PNG", size=(400, 300)),
            "alt_text": "Clean product photo",
        })
        self.assertEqual(good_img.status_code, 201)
        self.assertTrue(good_img.data["image"].endswith(".webp"))
        self.assertNotIn("camera_photo", good_img.data["image"])

        # 4. Admin password change enforces current password & strength validation
        bad_curr = self.admin_client.post("/api/v1/admin/auth/change-password/", {
            "current_password": "WrongPassword!123",
            "new_password": "NewStrongPassword!2026",
        }, format="json")
        self.assertEqual(bad_curr.status_code, 400)

        weak_new = self.admin_client.post("/api/v1/admin/auth/change-password/", {
            "current_password": "StrongTestPassword!2026",
            "new_password": "short",
        }, format="json")
        self.assertEqual(weak_new.status_code, 400)

        ok_change = self.admin_client.post("/api/v1/admin/auth/change-password/", {
            "current_password": "StrongTestPassword!2026",
            "new_password": "RotatedLuxuryPass!2027",
        }, format="json")
        self.assertEqual(ok_change.status_code, 200)
        self.assertTrue(ok_change.data.get("success"))
        self.assertIn("csrfToken", ok_change.data)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.check_password("RotatedLuxuryPass!2027"))
        # Restore original password for test isolation
        self.admin.set_password("StrongTestPassword!2026")
        self.admin.save(update_fields=["password"])

        # 5. Oversized image (>5 MB) is rejected with 400
        oversized = SimpleUploadedFile("huge.png", b"0" * (5 * 1024 * 1024 + 64), content_type="image/png")
        big_res = self.admin_client.post(f"/api/v1/admin/products/{product.id}/images/", {"image": oversized})
        self.assertEqual(big_res.status_code, 400)

        # 6. Private shipping label is stored in PRIVATE_MEDIA_ROOT, blocked publicly, allowed for admin
        order = Order.objects.first()
        if not order:
            chk = self.client.post("/api/v1/checkout/", {
                "idempotency_key": "idem-label-sec-01",
                "customer_name": "Label Guest",
                "customer_email": "label@example.com",
                "customer_phone": "9845000011",
                "shipping_house_number": "1",
                "shipping_street": "Main Road",
                "shipping_city": "Bengaluru",
                "shipping_state": "Karnataka",
                "shipping_pincode": "560038",
                "payment_method": "UPI_QR",
                "terms_accepted": True,
                "items": [{"item_type": "PRODUCT", "product_id": product.id, "quantity": 1}],
            }, format="json")
            order = Order.objects.get(order_number=chk.data["order_number"])
            pay = Payment.objects.get(order=order)
            self.admin_client.post(f"/api/v1/admin/payments/{pay.id}/approve/", {
                "received_amount": str(order.total_amount), "verified_utr": "UTRLABEL998877",
            }, format="json")
        lbl_pdf = SimpleUploadedFile("label.pdf", b"%PDF-1.4\n%test", content_type="application/pdf")
        ship_lbl = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order.id}/", {
            "provider": "MANUAL_DIRECT_COURIER",
            "courier_name": "Delhivery",
            "tracking_number": "DLVLABEL0001",
            "shipment_status": "SHIPPED",
            "label_file": lbl_pdf,
        })
        self.assertEqual(ship_lbl.status_code, 200)
        lbl_url = ship_lbl.data["label_file_url"]
        self.assertIn("/api/v1/admin/shipping/shipments/", lbl_url)
        rel_lbl = lbl_url[lbl_url.index("/api/v1/"):]
        self.assertEqual(self.client.get(rel_lbl).status_code, 403)
        self.assertEqual(self.admin_client.get(rel_lbl).status_code, 200)

        # 7. Login brute-force lockout triggers 429 after 6 failed attempts
        for _ in range(6):
            r = self.client.post("/api/v1/admin/auth/login/", {
                "email": "lockout_probe@mridatest.local", "password": "wrongpass",
            }, format="json")
            self.assertEqual(r.status_code, 401)
        locked = self.client.post("/api/v1/admin/auth/login/", {
            "email": "lockout_probe@mridatest.local", "password": "wrongpass",
        }, format="json")
        self.assertEqual(locked.status_code, 429)

    def test_effective_price_sort_bounded_queries_manual_shipment_400_and_refund_state_machine(self):
        from datetime import timedelta
        from django.db import connection
        from django.test.utils import CaptureQueriesContext
        from django.utils import timezone
        from apps.inventory.models import StockReservation
        from apps.inventory.services import release_expired_reservations
        from apps.orders.services import cancel_order
        from apps.payments.services import approve_upi_payment, record_manual_refund

        # 1. Mixed regular/discounted effective-price ascending sort
        cat = Category.objects.first()
        p_reg = Product.objects.create(
            title="Regular High Price Box", slug="regular-high-price-box", sku="MLI-SORT-HI",
            category=cat, description="Regular only", regular_price=Decimal("4000.00"),
            discount_price=None, stock_quantity=5, is_active=True,
        )
        p_disc = Product.objects.create(
            title="Discounted Low Price Box", slug="discounted-low-price-box", sku="MLI-SORT-LO",
            category=cat, description="Discounted", regular_price=Decimal("1500.00"),
            discount_price=Decimal("990.00"), stock_quantity=5, is_active=True,
        )
        res_asc = self.client.get(f"/api/v1/products/?ids={p_reg.id},{p_disc.id}&sort=price_asc")
        self.assertEqual(res_asc.status_code, 200)
        ids_asc = [r["id"] for r in res_asc.data["results"]]
        self.assertEqual(ids_asc, [p_disc.id, p_reg.id])

        # 2. Bounded query count for catalogue list (no per-product N+1 queries)
        with CaptureQueriesContext(connection) as ctx:
            cat_res = self.client.get("/api/v1/products/")
        self.assertEqual(cat_res.status_code, 200)
        self.assertLessEqual(len(ctx), 10, f"Too many queries for catalogue list: {len(ctx)}")

        # 3. Malformed manual shipment charge/weight/date returns 400 (never 500)
        chk = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-state-machine-01",
            "customer_name": "State Machine Guest",
            "customer_email": "sm@example.com",
            "customer_phone": "9845099001",
            "shipping_house_number": "5",
            "shipping_street": "Lavelle Road",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "UPI_QR",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": p_disc.id, "quantity": 1}],
        }, format="json")
        self.assertEqual(chk.status_code, 201)
        order = Order.objects.get(order_number=chk.data["order_number"])
        payment = Payment.objects.get(order=order)
        # Invoice snapshot created idempotently at checkout
        self.assertTrue(hasattr(order, "invoice"))

        # Simulate expired reservation, then late payment approval reconciles stock cleanly
        StockReservation.objects.filter(order=order).update(expires_at=timezone.now() - timedelta(minutes=5))
        released = release_expired_reservations()
        self.assertGreaterEqual(released, 1)
        p_disc.refresh_from_db()
        self.assertEqual(p_disc.stock_quantity, 5)
        approve_upi_payment(payment, self.admin, order.total_amount, "UTRLATEPAY001")
        p_disc.refresh_from_db()
        self.assertEqual(p_disc.stock_quantity, 4)

        # Malformed manual shipment fields return field-level 400
        bad_ship = self.admin_client.post(f"/api/v1/admin/shipping/manual/{order.id}/", {
            "provider": "MANUAL_DIRECT_COURIER",
            "shipping_charge_actual": "not-a-number",
            "weight_grams": "-50",
            "shipment_date": "12-31-2026",
        }, format="json")
        self.assertEqual(bad_ship.status_code, 400)
        self.assertIn("errors", bad_ship.data)

        # 4. Partial refund -> PARTIALLY_REFUNDED, allows second refund up to remaining balance, blocks over-refund
        half = Decimal("500.00")
        record_manual_refund(order, self.admin, half, "REF-PART-1", "Partial damage credit")
        payment.refresh_from_db()
        order.refresh_from_db()
        self.assertEqual(payment.status, "PARTIALLY_REFUNDED")
        self.assertEqual(order.payment_status, "PARTIALLY_REFUNDED")

        # Over-refund beyond remaining balance blocked
        with self.assertRaises(ValueError):
            record_manual_refund(order, self.admin, order.total_amount, "REF-OVER", "Too much")

        # Remaining balance refund completes to REFUNDED
        remaining = order.total_amount - half
        record_manual_refund(order, self.admin, remaining, "REF-PART-2", "Balance refunded")
        payment.refresh_from_db()
        self.assertEqual(payment.status, "REFUNDED")

        # Cancelled order cannot be approved later
        chk2 = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-state-machine-02",
            "customer_name": "Cancel Guard Guest",
            "customer_email": "cg@example.com",
            "customer_phone": "9845099002",
            "shipping_house_number": "6",
            "shipping_street": "Church Street",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "UPI_QR",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": p_disc.id, "quantity": 1}],
        }, format="json")
        order2 = Order.objects.get(order_number=chk2.data["order_number"])
        pay2 = Payment.objects.get(order=order2)
        cancel_order(order2, actor=self.admin)
        with self.assertRaises(ValueError):
            approve_upi_payment(pay2, self.admin, order2.total_amount, "UTRCANCELLED01")

        # 5. Legacy shipping label migration dry-run works cleanly
        call_command("migrate_legacy_shipping_labels")

    def test_client_catalogues_importer_quotation_guard_pdfs_and_n_plus_1(self):
        from django.core.cache import cache
        from django.db import connection
        from django.test.utils import CaptureQueriesContext
        from apps.cms.models import WebsiteSettings

        # 1. Dry-run importer makes zero DB writes
        before_count = Product.objects.count()
        call_command("import_client_catalogues")
        self.assertEqual(Product.objects.count(), before_count)

        # 2. Execute importer creates 6 Wedding + 8 Corporate drafts (14 total)
        call_command("import_client_catalogues", execute=True)
        wedding_qs = Product.objects.filter(catalogue_segment="WEDDING", catalogue_source_key__startswith="wedding-")
        corp_qs = Product.objects.filter(catalogue_segment="CORPORATE", catalogue_source_key__startswith="corporate-")
        self.assertEqual(wedding_qs.count(), 6)
        self.assertEqual(corp_qs.count(), 8)
        self.assertTrue(all(not p.is_active for p in wedding_qs))
        self.assertTrue(all(not p.is_active and p.is_quotation_only and p.regular_price is None for p in corp_qs))

        # Verify exact Wedding catalogue prices
        bridesmaid = Product.objects.get(catalogue_source_key="wedding-the-bridesmaid-box")
        self.assertEqual(bridesmaid.regular_price, Decimal("999.00"))
        guest_box = Product.objects.get(catalogue_source_key="wedding-the-wedding-guest-box")
        self.assertEqual(guest_box.regular_price, Decimal("499.00"))

        # 3. Idempotency: re-running --execute never duplicates or overwrites merchant edits
        bridesmaid.title = "Custom Edited Bridesmaid Box"
        bridesmaid.save(update_fields=["title"])
        call_command("import_client_catalogues", execute=True)
        self.assertEqual(Product.objects.filter(catalogue_source_key="wedding-the-bridesmaid-box").count(), 1)
        bridesmaid.refresh_from_db()
        self.assertEqual(bridesmaid.title, "Custom Edited Bridesmaid Box")

        # 4. Quotation-only product cannot be added to checkout even if published
        corp_item = corp_qs.first()
        corp_item.is_active = True
        corp_item.stock_quantity = 10
        corp_item.save(update_fields=["is_active", "stock_quantity"])
        blocked = self.client.post("/api/v1/checkout/", {
            "idempotency_key": "idem-quote-only-001",
            "customer_name": "Quote Guard",
            "customer_email": "quote@example.com",
            "customer_phone": "9845011000",
            "shipping_house_number": "1",
            "shipping_street": "Main St",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "UPI_QR",
            "terms_accepted": True,
            "items": [{"item_type": "PRODUCT", "product_id": corp_item.id, "quantity": 1}],
        }, format="json")
        self.assertEqual(blocked.status_code, 400)

        # 5. On-demand PDF catalogue streaming & visibility toggle
        ws = WebsiteSettings.get_solo()
        ws.show_wedding_catalogue = True
        ws.show_corporate_catalogue = True
        ws.save()
        wed_pdf = self.client.get("/api/v1/catalogues/wedding/")
        self.assertEqual(wed_pdf.status_code, 200)
        self.assertEqual(wed_pdf["Content-Type"], "application/pdf")
        corp_dl = self.client.get("/api/v1/catalogues/corporate/?download=1")
        self.assertEqual(corp_dl.status_code, 200)
        self.assertIn("attachment", corp_dl["Content-Disposition"])

        ws.show_wedding_catalogue = False
        ws.save()
        self.assertEqual(self.client.get("/api/v1/catalogues/wedding/").status_code, 404)
        ws.show_wedding_catalogue = True
        ws.save()

        # 6. /api/v1/categories/ N+1 eliminated (<= 2 SQL queries uncached)
        cache.clear()
        with CaptureQueriesContext(connection) as ctx:
            cat_res = self.client.get("/api/v1/categories/")
        self.assertEqual(cat_res.status_code, 200)
        self.assertLessEqual(len(ctx), 2, f"Expected <= 2 queries for /api/v1/categories/, got {len(ctx)}")

        # 7. Expanded Wedding & Corporate enquiry fields persist cleanly
        we = self.client.post("/api/v1/enquiries/wedding/", {
            "customer_name": "Aditi Sharma",
            "email": "aditi@example.com",
            "phone": "9845077889",
            "event_city": "Jaipur",
            "required_quantity": 50,
            "estimated_budget": "₹50,000 - ₹75,000",
            "selected_collection": "The Bridesmaid Box (₹999)",
            "preferred_color_theme": "Ivory & Sage",
            "packaging_preferences": "Satin ribbon + wax seal",
            "greeting_card_requirements": "Gold foil monogram",
        }, format="json")
        self.assertEqual(we.status_code, 201)
        self.assertEqual(we.data["selected_collection"], "The Bridesmaid Box (₹999)")

        ce = self.client.post("/api/v1/enquiries/corporate/", {
            "customer_name": "Raghav Nair",
            "company_name": "Kaveri Tech",
            "email": "raghav@kaveri.example",
            "phone": "9845077880",
            "required_quantity": 100,
            "estimated_budget": "Custom quotation",
            "gifting_occasion": "Annual Executive Offsite",
            "selected_collection": "A Signature Everyday Set",
        }, format="json")
        self.assertEqual(ce.status_code, 201)
        self.assertEqual(ce.data["selected_collection"], "A Signature Everyday Set")

    def test_verified_catalogue_contents_sync_corrections_and_admin_edit_live_storefront(self):
        from apps.catalogue.management.commands.import_client_catalogues import (
            CORPORATE_ITEMS,
            LEGACY_INCORRECT_SNAPSHOTS,
            WEDDING_ITEMS,
        )

        # 1. Import all 14 catalogue items and verify exact contents against official PDFs
        call_command("import_client_catalogues", execute=True)

        expected_wedding = {
            "wedding-the-bridesmaid-box": (
                "The Bridesmaid Box",
                Decimal("999.00"),
                ["Satin scrunchie", "Compact mirror", "Mini scented candle", "Chocolate", "Personalised bridesmaid note"],
            ),
            "wedding-welcome-essentials": (
                "Welcome Essentials",
                Decimal("799.00"),
                ["Travel pouch", "Mini personal care essentials", "Chocolates", "Snack pack", "Wedding welcome note"],
            ),
            "wedding-golden-bloom": (
                "Golden Bloom",
                Decimal("899.00"),
                ["Mrida handcrafted candle", "Honey bottle", "Premium tea sachets", "Gourmet cookies", "Personalised tag"],
            ),
            "wedding-the-wedding-guest-box": (
                "The Wedding Guest Box",
                Decimal("499.00"),
                ["Mini scented candle", "Wedding keepsake magnet", "Chocolate", "Personalised thank-you tag"],
            ),
            "wedding-the-haldi-and-mehendi-box": (
                "The Haldi & Mehendi Box",
                Decimal("699.00"),
                ["Traditional bangles", "Floral hair accessory", "Mini scented candle", "Chocolates", "Occasion-themed packaging"],
            ),
            "wedding-heart-and-honey": (
                "Heart & Honey",
                Decimal("899.00"),
                ["Mrida scented candle", "Honey bottle", "Premium chocolates", "Gourmet cookies", "Couple greeting card"],
            ),
        }
        self.assertEqual(len(WEDDING_ITEMS), 6)
        for key, (title, price, items) in expected_wedding.items():
            p = Product.objects.get(catalogue_source_key=key)
            self.assertEqual(p.title, title)
            self.assertEqual(p.regular_price, price)
            self.assertEqual(p.whats_included, items)
            self.assertFalse(p.is_quotation_only)

        expected_corporate = {
            "corporate-signature-everyday-set": (
                "A Signature Everyday Set",
                ["Branded canvas tote", "Journal", "Pen", "Drinkware", "Matching key accessory"],
            ),
            "corporate-executive-desk-daily-ritual-set": (
                "The Executive Desk & Daily Ritual Set",
                ["Reusable bottle", "Notebook", "Pen", "Hot chocolate", "Refined presentation box"],
            ),
            "corporate-keepsake-glassware-set": (
                "The Keepsake Glassware Set",
                ["Decorative glassware", "Rich, fabric-lined keepsake case"],
            ),
            "corporate-coffee-and-cocoa-duo": (
                "The Coffee & Cocoa Duo",
                ["Two textured ceramic mugs", "80 g hot chocolate pack", "Festive greeting card"],
            ),
            "corporate-festive-cocoa-box": (
                "The Festive Cocoa Box",
                ["Statement mug", "Hot chocolate", "Seasonal message card", "Festive presentation box"],
            ),
            "corporate-honey-and-glow-hamper": (
                "The Honey & Glow Hamper",
                ["Handcrafted floral candle", "Honey", "Sweet treats", "Nut pouch"],
            ),
            "corporate-bloom-and-comfort-hamper": (
                "The Bloom & Comfort Hamper",
                ["Decorative candle", "Petite vase with floral accents", "Honey", "Treats", "Premium gift box"],
            ),
            "corporate-donut-glow-hamper": (
                "The Donut Glow Hamper",
                ["Sculptural donut-style décor piece", "Floral candle", "Honey", "Treats"],
            ),
        }
        self.assertEqual(len(CORPORATE_ITEMS), 8)
        for key, (title, items) in expected_corporate.items():
            p = Product.objects.get(catalogue_source_key=key)
            self.assertEqual(p.title, title)
            self.assertTrue(p.is_quotation_only)
            self.assertIsNone(p.regular_price)
            self.assertEqual(p.whats_included, items)

        # 2. --sync-corrections updates unedited legacy wrong records while preserving manual merchant edits
        bridesmaid = Product.objects.get(catalogue_source_key="wedding-the-bridesmaid-box")
        bridesmaid.whats_included = LEGACY_INCORRECT_SNAPSHOTS["wedding-the-bridesmaid-box"]["whats_included"]
        bridesmaid.title = "Merchant Custom Title"
        bridesmaid.save(update_fields=["whats_included", "title"])
        call_command("import_client_catalogues", sync_corrections=True, execute=True)
        bridesmaid.refresh_from_db()
        self.assertEqual(bridesmaid.whats_included, expected_wedding["wedding-the-bridesmaid-box"][2])
        self.assertEqual(bridesmaid.title, "Merchant Custom Title")

        # 3. Publishing & editing a product through Admin immediately updates public catalogue API (cache invalidated)
        golden = Product.objects.get(catalogue_source_key="wedding-golden-bloom")
        pub_res = self.admin_client.post(f"/api/v1/admin/products/{golden.id}/publish/")
        self.assertEqual(pub_res.status_code, 200)
        self.assertTrue(pub_res.data["is_active"])

        # Prime public catalogue cache
        first_pub = self.client.get("/api/v1/products/?catalogue_segment=WEDDING")
        self.assertEqual(first_pub.status_code, 200)
        self.assertTrue(any(r["slug"] == "golden-bloom" for r in first_pub.data["results"]))

        # Edit title, price, and whats_included via Admin PATCH
        patch_res = self.admin_client.patch(
            f"/api/v1/admin/products/{golden.id}/",
            {
                "title": "Golden Bloom Festive Edition",
                "regular_price": "949.00",
                "whats_included": ["Mrida handcrafted candle", "Artisan honey jar", "Custom gold tag"],
            },
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)

        # Public API must reflect changes immediately without stale cache
        second_pub = self.client.get("/api/v1/products/?catalogue_segment=WEDDING")
        self.assertEqual(second_pub.status_code, 200)
        updated_row = next(r for r in second_pub.data["results"] if r["slug"] == "golden-bloom")
        self.assertEqual(updated_row["title"], "Golden Bloom Festive Edition")
        self.assertEqual(Decimal(updated_row["effective_price"]), Decimal("949.00"))
        self.assertEqual(
            updated_row["whats_included"],
            ["Mrida handcrafted candle", "Artisan honey jar", "Custom gold tag"],
        )

    def test_catalogue_pdf_upload_replacement_streaming_headers_and_private_media_isolation(self):
        from pathlib import Path
        from django.conf import settings
        from apps.cms.models import WebsiteSettings

        sample_wedding_v1 = SimpleUploadedFile(
            "wedding_v1.pdf",
            b"%PDF-1.4\n%Wedding Catalogue v1\n%%EOF\n",
            content_type="application/pdf",
        )
        sample_wedding_v2 = SimpleUploadedFile(
            "wedding_v2.pdf",
            b"%PDF-1.4\n%Wedding Catalogue v2\n%%EOF\n",
            content_type="application/pdf",
        )
        sample_corporate_v1 = SimpleUploadedFile(
            "corporate_v1.pdf",
            b"%PDF-1.4\n%Corporate Catalogue v1\n%%EOF\n",
            content_type="application/pdf",
        )

        # 1. Spoofed non-PDF files must be rejected with 400
        fake_pdf = SimpleUploadedFile("fake.pdf", b"NOT A PDF HEADER", content_type="application/pdf")
        bad_res = self.admin_client.patch(
            "/api/v1/admin/settings/website/",
            {"wedding_catalogue_pdf": fake_pdf},
            format="multipart",
        )
        self.assertEqual(bad_res.status_code, 400)

        # 2. Admin uploads valid Wedding & Corporate PDFs -> .pdf extension preserved & status reported as uploaded
        up_res = self.admin_client.patch(
            "/api/v1/admin/settings/website/",
            {
                "show_wedding_catalogue": "true",
                "show_corporate_catalogue": "true",
                "wedding_catalogue_pdf": sample_wedding_v1,
                "corporate_catalogue_pdf": sample_corporate_v1,
            },
            format="multipart",
        )
        self.assertEqual(up_res.status_code, 200)
        self.assertTrue(up_res.data["wedding_catalogue_status"]["available"])
        self.assertEqual(up_res.data["wedding_catalogue_status"]["source"], "uploaded")
        self.assertTrue(up_res.data["wedding_catalogue_status"]["storage_name"].endswith(".pdf"))
        self.assertTrue(up_res.data["corporate_catalogue_status"]["available"])
        self.assertEqual(up_res.data["corporate_catalogue_status"]["source"], "uploaded")
        self.assertTrue(up_res.data["corporate_catalogue_status"]["storage_name"].endswith(".pdf"))
        first_wedding_storage = up_res.data["wedding_catalogue_status"]["storage_name"]
        first_corp_storage = up_res.data["corporate_catalogue_status"]["storage_name"]

        # 3. Replacing Wedding PDF cleans up previous file from storage
        rep_res = self.admin_client.patch(
            "/api/v1/admin/settings/website/",
            {"wedding_catalogue_pdf": sample_wedding_v2},
            format="multipart",
        )
        self.assertEqual(rep_res.status_code, 200)
        second_wedding_storage = rep_res.data["wedding_catalogue_status"]["storage_name"]
        self.assertNotEqual(first_wedding_storage, second_wedding_storage)
        ws = WebsiteSettings.get_solo()
        self.assertFalse(ws.wedding_catalogue_pdf.storage.exists(first_wedding_storage))
        self.assertTrue(ws.wedding_catalogue_pdf.storage.exists(second_wedding_storage))

        # Cleanup uploaded test files after test finishes
        def _cleanup_uploaded():
            for fname in (second_wedding_storage, first_corp_storage):
                try:
                    ws.wedding_catalogue_pdf.storage.delete(fname)
                except OSError:
                    pass
        self.addCleanup(_cleanup_uploaded)

        # 4. Inline view and attachment download headers + streamed PDF bytes for both segments
        for seg, expected_name, expected_marker in (
            ("wedding", "Mrida-Living-Wedding-Catalogue.pdf", b"%Wedding Catalogue v2"),
            ("corporate", "Mrida-Living-Corporate-Gifting-Catalogue.pdf", b"%Corporate Catalogue v1"),
        ):
            inline_res = self.client.get(f"/api/v1/catalogues/{seg}/")
            self.assertEqual(inline_res.status_code, 200)
            self.assertEqual(inline_res["Content-Type"], "application/pdf")
            self.assertEqual(inline_res["Content-Disposition"], f'inline; filename="{expected_name}"')
            self.assertEqual(inline_res["X-Content-Type-Options"], "nosniff")
            inline_bytes = b"".join(inline_res.streaming_content)
            self.assertTrue(inline_bytes.startswith(b"%PDF-"))
            self.assertIn(expected_marker, inline_bytes)

            dl_res = self.client.get(f"/api/v1/catalogues/{seg}/?download=1")
            self.assertEqual(dl_res.status_code, 200)
            self.assertEqual(dl_res["Content-Type"], "application/pdf")
            self.assertEqual(dl_res["Content-Disposition"], f'attachment; filename="{expected_name}"')
            dl_bytes = b"".join(dl_res.streaming_content)
            self.assertIn(expected_marker, dl_bytes)

        # 5. Disabling visibility hides each catalogue (HTTP 404)
        self.admin_client.patch(
            "/api/v1/admin/settings/website/",
            {"show_wedding_catalogue": False, "show_corporate_catalogue": False},
            format="json",
        )
        self.assertEqual(self.client.get("/api/v1/catalogues/wedding/").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/catalogues/corporate/").status_code, 404)

        # 6. Private media directory remains isolated outside MEDIA_ROOT and never served publicly
        media_root = Path(settings.MEDIA_ROOT).resolve()
        private_root = Path(settings.PRIVATE_MEDIA_ROOT).resolve()
        self.assertFalse(private_root.is_relative_to(media_root))
        self.assertEqual(self.client.get("/private_media/test.pdf").status_code, 404)

    def test_bulk_enquiries_validation_admin_management_and_hidden_event_hospitality_segment(self):
        from datetime import date, timedelta
        from apps.cms.models import WebsiteSettings

        # 1. Event & Hospitality segment is configurable in DB & admin, but strictly hidden publicly by default
        ws = WebsiteSettings.get_solo()
        self.assertFalse(ws.show_event_hospitality_segment)
        cat = Category.objects.first()
        eh_prod = Product.objects.create(
            title="Prepared Hospitality Welcome Kit",
            slug="prepared-hospitality-welcome-kit",
            sku="MLI-EH-PREP-01",
            category=cat,
            catalogue_segment="EVENT_HOSPITALITY",
            description="Prepared draft for future hospitality catalogue.",
            is_quotation_only=True,
            is_active=True,
        )
        # Public list & detail MUST NOT expose EVENT_HOSPITALITY while disabled
        pub_eh_list = self.client.get("/api/v1/products/?catalogue_segment=EVENT_HOSPITALITY")
        self.assertEqual(pub_eh_list.status_code, 200)
        self.assertEqual(pub_eh_list.data["count"], 0)
        pub_all = self.client.get("/api/v1/products/")
        self.assertFalse(any(r["slug"] == eh_prod.slug for r in pub_all.data["results"]))
        self.assertEqual(self.client.get(f"/api/v1/products/{eh_prod.slug}/").status_code, 404)

        # Admin CAN filter EVENT_HOSPITALITY products
        adm_eh = self.admin_client.get("/api/v1/admin/products/?catalogue_segment=EVENT_HOSPITALITY")
        self.assertEqual(adm_eh.status_code, 200)
        self.assertTrue(any(r["slug"] == eh_prod.slug for r in adm_eh.data["results"]))

        # 2. segment_managed_in_db is True once DB has items for WEDDING (even if unpublished)
        wed_draft = Product.objects.create(
            title="Unpublished Wedding Test Box",
            slug="unpublished-wedding-test-box",
            sku="MLI-WED-UNPUB-01",
            category=cat,
            catalogue_segment="WEDDING",
            description="Draft wedding item",
            regular_price=Decimal("899.00"),
            is_active=False,
        )
        pub_wed = self.client.get("/api/v1/products/?catalogue_segment=WEDDING")
        self.assertEqual(pub_wed.status_code, 200)
        self.assertTrue(pub_wed.data["segment_managed_in_db"])
        self.assertFalse(any(r["slug"] == wed_draft.slug for r in pub_wed.data["results"]))

        # 3. Bulk enquiry validation rejects invalid quantity, budget, phone, or past delivery date
        past_date = (date.today() - timedelta(days=2)).isoformat()
        future_date = (date.today() + timedelta(days=30)).isoformat()
        bad_corp = self.client.post("/api/v1/enquiries/corporate/", {
            "customer_name": "Invalid Bulk",
            "company_name": "Test Corp",
            "email": "bad@corp.example",
            "phone": "123",
            "required_quantity": 2,
            "budget_per_hamper": "50.00",
            "required_delivery_date": past_date,
        }, format="json")
        self.assertEqual(bad_corp.status_code, 400)
        errs = bad_corp.data.get("errors", bad_corp.data)
        self.assertIn("required_quantity", errs)
        self.assertIn("budget_per_hamper", errs)
        self.assertIn("required_delivery_date", errs)
        self.assertIn("phone", errs)

        # 4. Valid Corporate & Wedding bulk enquiries compute estimated_total_budget and never create Orders
        orders_before = Order.objects.count()
        ok_corp = self.client.post("/api/v1/enquiries/corporate/", {
            "customer_name": "Siddharth Verma",
            "company_name": "Nandi Ventures",
            "email": "siddharth@nandi.example",
            "phone": "9845012399",
            "required_quantity": 100,
            "budget_per_hamper": "1250.00",
            "required_delivery_date": future_date,
            "selected_collection": "A Signature Everyday Set",
            "logo_customization_requirements": "Gold foil company logo on lid",
            "packaging_preferences": "Rigid olive magnetic box",
        }, format="json")
        self.assertEqual(ok_corp.status_code, 201)
        self.assertEqual(Decimal(ok_corp.data["estimated_total_budget"]), Decimal("125000.00"))

        ok_wed = self.client.post("/api/v1/enquiries/wedding/", {
            "customer_name": "Meghna Reddy",
            "email": "meghna@example.com",
            "phone": "9845012388",
            "event_city": "Mysuru",
            "event_date": future_date,
            "required_delivery_date": future_date,
            "required_quantity": 60,
            "budget_per_hamper": "999.00",
            "selected_collection": "The Bridesmaid Box (₹999)",
            "preferred_color_theme": "Ivory & Gold",
            "packaging_preferences": "Satin ribbon & personalised tag",
        }, format="json")
        self.assertEqual(ok_wed.status_code, 201)
        self.assertEqual(Decimal(ok_wed.data["estimated_total_budget"]), Decimal("59940.00"))
        self.assertEqual(Order.objects.count(), orders_before)

        # 5. Unified Admin Bulk Enquiry list, filtering, status update, and CSV export
        self.assertEqual(self.client.get("/api/v1/admin/enquiries/bulk/").status_code, 403)
        bulk_list = self.admin_client.get("/api/v1/admin/enquiries/bulk/")
        self.assertEqual(bulk_list.status_code, 200)
        self.assertGreaterEqual(bulk_list.data["counts"]["total"], 2)

        corp_only = self.admin_client.get("/api/v1/admin/enquiries/bulk/?segment=CORPORATE&search=Nandi")
        self.assertEqual(corp_only.status_code, 200)
        self.assertEqual(corp_only.data["counts"]["total"], 1)
        self.assertEqual(corp_only.data["results"][0]["company_or_family"], "Nandi Ventures")

        # Update status & internal notes
        upd = self.admin_client.patch(
            f"/api/v1/admin/enquiries/corporate/{ok_corp.data['id']}/",
            {"status": "QUOTATION_SENT", "admin_notes": "Sent tiered quote PDF", "quotation_amount": "120000.00"},
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data["status"], "QUOTATION_SENT")
        self.assertEqual(upd.data["admin_notes"], "Sent tiered quote PDF")
        self.assertEqual(Order.objects.count(), orders_before)

        # CSV export
        csv_res = self.admin_client.get("/api/v1/admin/enquiries/bulk/export-csv/")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn("text/csv", csv_res["Content-Type"])
        csv_text = csv_res.content.decode("utf-8")
        self.assertIn("Nandi Ventures", csv_text)
        self.assertIn("Meghna Reddy", csv_text)


