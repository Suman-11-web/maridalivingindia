from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.models import StaffRole
from apps.audit.models import AdminActivityLog
from apps.enquiries.models import CustomerFeedback
from apps.notifications.crypto import encrypt_secret
from apps.notifications.models import EmailNotificationLog, EmailNotificationSettings

User = get_user_model()


class CustomerFeedbackAPITests(TestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.client = APIClient()

        self.admin = User.objects.create(
            username="feedback_admin",
            email="feedback_admin@mrida.local",
            is_staff=True,
            is_superuser=True,
            is_active=True,
        )

        self.limited_role = StaffRole.objects.create(
            name="Read Only Viewer",
            can_manage_orders=False,
            can_manage_catalogue=False,
            can_manage_cms=False,
            can_manage_settings=False,
        )
        self.limited_staff = User.objects.create(
            username="limited_staff",
            email="limited@mrida.local",
            role=self.limited_role,
            is_staff=True,
            is_superuser=False,
            is_active=True,
        )

    def test_public_feedback_submission_persists_and_sanitizes(self):
        payload = {
            "customer_name": "  <b>Ananya</b> Rao  ",
            "phone": "+91 98765 43210",
            "rating": 5,
            "category": "PRODUCT",
            "message": "Loved the <script>alert(1)</script> wedding hampers and ribbon finish!",
            "website": "",
        }
        res = self.client.post("/api/v1/feedback/", payload, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(CustomerFeedback.objects.count(), 1)
        fb = CustomerFeedback.objects.first()
        self.assertEqual(fb.customer_name, "Ananya Rao")
        self.assertEqual(fb.phone, "+91 98765 43210")
        self.assertEqual(fb.rating, 5)
        self.assertEqual(fb.category, "PRODUCT")
        self.assertFalse(fb.is_public)
        self.assertNotIn("<script>", fb.message)
        self.assertNotIn("<b>", fb.customer_name)

        # Optional phone omitted works cleanly
        res2 = self.client.post(
            "/api/v1/feedback/",
            {
                "customer_name": "Karthik",
                "rating": 4,
                "category": "DELIVERY",
                "message": "Delivered on time in Bengaluru with sturdy packaging.",
            },
            format="json",
        )
        self.assertEqual(res2.status_code, 201, res2.content)
        self.assertEqual(CustomerFeedback.objects.count(), 2)

    def test_validation_honeypot_and_duplicate_abuse_prevention(self):
        # Invalid rating (0 and 6)
        r_low = self.client.post(
            "/api/v1/feedback/",
            {"customer_name": "Meera", "rating": 0, "category": "WEBSITE", "message": "Testing invalid low rating."},
            format="json",
        )
        self.assertEqual(r_low.status_code, 400)

        r_high = self.client.post(
            "/api/v1/feedback/",
            {"customer_name": "Meera", "rating": 6, "category": "WEBSITE", "message": "Testing invalid high rating."},
            format="json",
        )
        self.assertEqual(r_high.status_code, 400)

        # Too short message
        r_short = self.client.post(
            "/api/v1/feedback/",
            {"customer_name": "Meera", "rating": 4, "category": "WEBSITE", "message": "Nice"},
            format="json",
        )
        self.assertEqual(r_short.status_code, 400)

        # Invalid phone when provided
        r_phone = self.client.post(
            "/api/v1/feedback/",
            {"customer_name": "Meera", "phone": "123", "rating": 4, "category": "WEBSITE", "message": "Phone validation check message."},
            format="json",
        )
        self.assertEqual(r_phone.status_code, 400)

        # Honeypot filled by spam bot
        r_bot = self.client.post(
            "/api/v1/feedback/",
            {
                "customer_name": "Spam Bot",
                "rating": 5,
                "category": "OTHER",
                "message": "Buy cheap links now at spam-site.example",
                "website": "http://spam-site.example",
            },
            format="json",
        )
        self.assertEqual(r_bot.status_code, 400)
        self.assertEqual(CustomerFeedback.objects.count(), 0)

        # Duplicate submission guard
        valid_payload = {
            "customer_name": "Rohan Nair",
            "rating": 5,
            "category": "CUSTOMER_SERVICE",
            "message": "Very helpful WhatsApp concierge for our corporate order.",
        }
        first = self.client.post("/api/v1/feedback/", valid_payload, format="json")
        self.assertEqual(first.status_code, 201)
        dup = self.client.post("/api/v1/feedback/", valid_payload, format="json")
        self.assertEqual(dup.status_code, 400)
        self.assertEqual(CustomerFeedback.objects.count(), 1)

    def test_admin_permissions_filtering_summary_and_delete(self):
        fb1 = CustomerFeedback.objects.create(
            customer_name="Priya",
            phone="+91 99001 12233",
            rating=5,
            category="PRODUCT",
            message="Beautiful festive candle hamper and handwritten note.",
        )
        fb2 = CustomerFeedback.objects.create(
            customer_name="Arjun",
            rating=3,
            category="DELIVERY",
            message="Courier arrived a day later than expected, box was intact.",
        )

        # Unauthenticated blocked
        unauth = self.client.get("/api/v1/admin/feedback/")
        self.assertEqual(unauth.status_code, 403)

        # Staff without can_manage_orders blocked
        self.client.force_authenticate(user=self.limited_staff)
        limited_res = self.client.get("/api/v1/admin/feedback/")
        self.assertEqual(limited_res.status_code, 403)
        limited_del = self.client.delete(f"/api/v1/admin/feedback/{fb1.id}/")
        self.assertEqual(limited_del.status_code, 403)

        # Authorized admin gets full list + summary
        self.client.force_authenticate(user=self.admin)
        res = self.client.get("/api/v1/admin/feedback/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["summary"]["total_count"], 2)
        self.assertEqual(res.data["summary"]["average_rating"], 4.0)
        self.assertEqual(res.data["summary"]["public_count"], 0)
        self.assertEqual(len(res.data["results"]), 2)

        # Filter by rating and category
        res_filtered = self.client.get("/api/v1/admin/feedback/?rating=3&category=DELIVERY")
        self.assertEqual(res_filtered.status_code, 200)
        self.assertEqual(len(res_filtered.data["results"]), 1)
        self.assertEqual(res_filtered.data["results"][0]["customer_name"], "Arjun")

        # Delete feedback and verify audit log + recalculated metrics
        del_res = self.client.delete(f"/api/v1/admin/feedback/{fb2.id}/")
        self.assertEqual(del_res.status_code, 204)
        self.assertFalse(CustomerFeedback.objects.filter(id=fb2.id).exists())
        self.assertTrue(
            AdminActivityLog.objects.filter(action="CUSTOMER_FEEDBACK_DELETED", entity_id=str(fb2.id)).exists()
        )

        after = self.client.get("/api/v1/admin/feedback/")
        self.assertEqual(after.data["summary"]["total_count"], 1)
        self.assertEqual(after.data["summary"]["average_rating"], 5.0)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_feedback_email_notification_and_public_visibility_moderation(self):
        cfg = EmailNotificationSettings.get_solo()
        cfg.enabled = True
        cfg.sender_email = "mridaliving11@gmail.com"
        cfg.recipient_email = "mridaliving11@gmail.com"
        cfg.encrypted_app_password = encrypt_secret("abcdefghijklmnop")
        cfg.notify_customer_feedback = True
        cfg.save()

        # 1. Submitting feedback triggers instant email alert and stays PRIVATE by default
        res = self.client.post(
            "/api/v1/feedback/",
            {
                "customer_name": "Divya Menon",
                "phone": "+91 98450 55566",
                "rating": 5,
                "category": "PRODUCT",
                "message": "The customized corporate gift hampers exceeded all expectations!",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        fb_id = res.data["id"]

        self.assertEqual(len(mail.outbox), 1)
        alert = mail.outbox[0]
        self.assertIn("mridaliving11@gmail.com", alert.to)
        self.assertIn("Divya Menon", alert.body)
        self.assertIn("5 / 5", alert.body)
        self.assertIn("FB-", alert.subject)
        self.assertTrue(
            EmailNotificationLog.objects.filter(
                notification_type="CUSTOMER_FEEDBACK",
                dedupe_key=f"customer_feedback:{fb_id}",
                status="SENT",
            ).exists()
        )

        # 2. Public endpoint does NOT show private feedback
        pub_before = self.client.get("/api/v1/feedback/public/")
        self.assertEqual(pub_before.status_code, 200)
        self.assertEqual(pub_before.data["summary"]["total_count"], 0)
        self.assertEqual(pub_before.data["results"], [])

        # 3. Admin publishes feedback via PATCH -> visible publicly WITHOUT phone number
        self.client.force_authenticate(user=self.admin)
        patch_res = self.client.patch(
            f"/api/v1/admin/feedback/{fb_id}/",
            {"is_public": True},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertTrue(patch_res.data["is_public"])
        self.assertTrue(
            AdminActivityLog.objects.filter(
                action="CUSTOMER_FEEDBACK_VISIBILITY_UPDATED",
                entity_id=str(fb_id),
            ).exists()
        )

        self.client.force_authenticate(user=None)
        pub_after = self.client.get("/api/v1/feedback/public/")
        self.assertEqual(pub_after.status_code, 200)
        self.assertEqual(pub_after.data["summary"]["total_count"], 1)
        self.assertEqual(pub_after.data["summary"]["average_rating"], 5.0)
        self.assertEqual(len(pub_after.data["results"]), 1)
        published_item = pub_after.data["results"][0]
        self.assertEqual(published_item["customer_name"], "Divya Menon")
        self.assertNotIn("phone", published_item)
