import smtplib
from datetime import date, timedelta
from unittest.mock import patch
from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from apps.accounts.models import AdminUser, StaffRole
from apps.audit.models import AdminActivityLog
from apps.enquiries.models import CorporateEnquiry, WeddingEnquiry
from apps.notifications.crypto import (
    CredentialEncryptionError,
    decrypt_secret,
    encrypt_secret,
)
from apps.notifications.models import EmailNotificationLog, EmailNotificationSettings
from apps.notifications.services import notify_wedding_enquiry


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class EmailNotificationSystemTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", force=True)
        cls.super_role = StaffRole.objects.get(slug="super-admin")
        cls.merch_role = StaffRole.objects.get(slug="merchandising")
        cls.admin_password = "SuperAdminStrongPass!2026"
        cls.admin = AdminUser.objects.create_superuser(
            username="email_super_admin",
            email="super@mrida.local",
            password=cls.admin_password,
            role=cls.super_role,
        )
        cls.merch_user = AdminUser.objects.create_user(
            username="email_merch_staff",
            email="merch@mrida.local",
            password="MerchStrongPass!2026",
            is_staff=True,
            role=cls.merch_role,
        )

    def setUp(self):
        mail.outbox.clear()
        self.anon_client = APIClient()
        self.merch_client = APIClient()
        self.merch_client.force_authenticate(user=self.merch_user)
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin)

    def _configure_smtp_for_tests(self, enabled=True, additional_recipients=""):
        res = self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {
                "enabled": enabled,
                "sender_name": "Mrida Living India",
                "sender_email": "mridaliving11@gmail.com",
                "app_password": "abcd efgh ijkl mnop",
                "recipient_email": "mridaliving11@gmail.com",
                "additional_recipients": additional_recipients,
                "reply_to_email": "mridaliving11@gmail.com",
                "current_admin_password": self.admin_password,
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        return res

    def test_permissions_reauth_encryption_replacement_removal_and_no_secret_leak(self):
        # 1. Anonymous & non-super-admin staff are blocked (403)
        self.assertEqual(self.anon_client.get("/api/v1/admin/notifications/settings/").status_code, 403)
        self.assertEqual(self.merch_client.get("/api/v1/admin/notifications/settings/").status_code, 403)
        self.assertEqual(self.merch_client.post("/api/v1/admin/notifications/test-email/").status_code, 403)

        # 2. Super admin can read defaults; optional order notifications are OFF by default
        get_res = self.admin_client.get("/api/v1/admin/notifications/settings/")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.data["recipient_email"], "mridaliving11@gmail.com")
        self.assertFalse(get_res.data["has_app_password"])
        self.assertFalse(get_res.data["notify_merchant_new_order"])
        self.assertFalse(get_res.data["notify_customer_order_confirmed"])
        self.assertNotIn("encrypted_app_password", get_res.data)
        self.assertNotIn("app_password", get_res.data)

        # 3. Credential change without current_admin_password -> 400; wrong password -> 403
        no_reauth = self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {"sender_email": "mridaliving11@gmail.com", "app_password": "abcd efgh ijkl mnop"},
            format="json",
        )
        self.assertEqual(no_reauth.status_code, 400)

        wrong_reauth = self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {
                "sender_email": "mridaliving11@gmail.com",
                "app_password": "abcd efgh ijkl mnop",
                "current_admin_password": "WrongPassword!999",
            },
            format="json",
        )
        self.assertEqual(wrong_reauth.status_code, 403)

        # 4. Valid reauth encrypts password at rest, never returns it in API or audit logs
        saved = self._configure_smtp_for_tests(enabled=True)
        self.assertTrue(saved.data["has_app_password"])
        self.assertNotIn("abcdefghijklmnop", str(saved.data))
        self.assertNotIn("encrypted_app_password", saved.data)

        cfg = EmailNotificationSettings.get_solo()
        self.assertTrue(cfg.encrypted_app_password.startswith("enc:"))
        self.assertNotIn("abcdefghijklmnop", cfg.encrypted_app_password)
        self.assertEqual(decrypt_secret(cfg.encrypted_app_password), "abcdefghijklmnop")

        # Tampering ciphertext fails authenticated decryption
        tampered = cfg.encrypted_app_password[:-4] + "XXXX"
        with self.assertRaises(CredentialEncryptionError):
            decrypt_secret(tampered)

        # Audit log records update without secret values
        audit_entry = AdminActivityLog.objects.filter(action="EMAIL_SETTINGS_UPDATED").first()
        self.assertIsNotNone(audit_entry)
        self.assertNotIn("abcdefghijklmnop", audit_entry.summary)
        self.assertNotIn("abcdefghijklmnop", str(audit_entry.metadata))

        # 5. Saving non-credential fields with blank app_password preserves existing encrypted password
        prev_cipher = cfg.encrypted_app_password
        pref_res = self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {"sender_name": "Mrida Concierge", "app_password": ""},
            format="json",
        )
        self.assertEqual(pref_res.status_code, 200)
        cfg.refresh_from_db()
        self.assertEqual(cfg.encrypted_app_password, prev_cipher)
        self.assertEqual(decrypt_secret(cfg.encrypted_app_password), "abcdefghijklmnop")

        # 6. Replacing password updates stored ciphertext
        rep_res = self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {"app_password": "wxyz 1234 5678 qwer", "current_admin_password": self.admin_password},
            format="json",
        )
        self.assertEqual(rep_res.status_code, 200)
        cfg.refresh_from_db()
        self.assertEqual(decrypt_secret(cfg.encrypted_app_password), "wxyz12345678qwer")

        # 7. Removing password clears encrypted_app_password
        rem_res = self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {"remove_app_password": True, "current_admin_password": self.admin_password},
            format="json",
        )
        self.assertEqual(rem_res.status_code, 200)
        self.assertFalse(rem_res.data["has_app_password"])
        cfg.refresh_from_db()
        self.assertEqual(cfg.encrypted_app_password, "")

    def test_wedding_and_corporate_enquiry_notifications_content_reply_to_escaping_and_dedupe(self):
        self._configure_smtp_for_tests(enabled=True, additional_recipients="concierge@mrida.example")
        future_date = (date.today() + timedelta(days=25)).isoformat()

        # 1. Wedding enquiry sends rich branded email with all required fields & HTML escaping
        wed_res = self.anon_client.post(
            "/api/v1/enquiries/wedding/",
            {
                "customer_name": "Ananya <script>alert(1)</script> Rao",
                "couple_or_family_name": "Ananya & Rohan",
                "email": "ananya.wedding@example.com",
                "phone": "9845011223",
                "event_type": "Destination Wedding",
                "event_city": "Udaipur",
                "required_delivery_date": future_date,
                "required_quantity": 80,
                "budget_per_hamper": "999.00",
                "selected_collection": "The Bridesmaid Box (₹999)",
                "preferred_color_theme": "Ivory & Sage",
                "packaging_preferences": "Satin ribbon & gold seal",
                "additional_message": "Need sample box next week.",
            },
            format="json",
        )
        self.assertEqual(wed_res.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        wed_mail = mail.outbox[0]
        self.assertIn("mridaliving11@gmail.com", wed_mail.to)
        self.assertIn("concierge@mrida.example", wed_mail.to)
        self.assertEqual(wed_mail.reply_to, ["ananya.wedding@example.com"])
        self.assertIn("WED-", wed_mail.subject)
        self.assertIn("ananya.wedding@example.com", wed_mail.body)
        self.assertIn("9845011223", wed_mail.body)
        self.assertIn("The Bridesmaid Box", wed_mail.body)
        self.assertIn("80 hampers", wed_mail.body)
        self.assertIn("79,920", wed_mail.body)
        self.assertIn("Need sample box next week.", wed_mail.body)
        self.assertIn("/admin/enquiries/wedding", wed_mail.body)

        # Verify HTML alternative exists and escapes <script>
        self.assertEqual(len(wed_mail.alternatives), 1)
        html_content, mime_type = wed_mail.alternatives[0]
        self.assertEqual(mime_type, "text/html")
        self.assertNotIn("<script>alert(1)</script>", html_content)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", html_content)

        # Duplicate prevention: calling notify_wedding_enquiry again does NOT send a 2nd email
        wed_obj = WeddingEnquiry.objects.get(pk=wed_res.data["id"])
        notify_wedding_enquiry(wed_obj)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(EmailNotificationLog.objects.filter(dedupe_key=f"wedding_enquiry:{wed_obj.id}").count(), 1)

        # 2. Corporate enquiry sends complete details & Reply-To
        corp_res = self.anon_client.post(
            "/api/v1/enquiries/corporate/",
            {
                "customer_name": "Vikram Kulkarni",
                "company_name": "Kaveri Innovations",
                "email": "vikram@kaveri.example",
                "phone": "9880077665",
                "required_quantity": 120,
                "budget_per_hamper": "1500.00",
                "required_delivery_date": future_date,
                "selected_collection": "A Signature Everyday Set",
                "logo_customization_requirements": "Embossed gold logo on lid",
                "additional_message": "Annual leadership summit gifting.",
            },
            format="json",
        )
        self.assertEqual(corp_res.status_code, 201)
        self.assertEqual(len(mail.outbox), 2)
        corp_mail = mail.outbox[1]
        self.assertEqual(corp_mail.reply_to, ["vikram@kaveri.example"])
        self.assertIn("CORP-", corp_mail.subject)
        self.assertIn("Kaveri Innovations", corp_mail.body)
        self.assertIn("vikram@kaveri.example", corp_mail.body)
        self.assertIn("9880077665", corp_mail.body)
        self.assertIn("1,80,000", corp_mail.body)
        self.assertIn("Embossed gold logo on lid", corp_mail.body)

        # 3. Respects notification preferences: disabling wedding enquiries suppresses email
        self.admin_client.patch(
            "/api/v1/admin/notifications/settings/",
            {"notify_wedding_enquiries": False},
            format="json",
        )
        wed_res2 = self.anon_client.post(
            "/api/v1/enquiries/wedding/",
            {
                "customer_name": "Suppressed Guest",
                "email": "suppressed@example.com",
                "phone": "9845000999",
                "event_city": "Bengaluru",
                "required_quantity": 25,
                "budget_per_hamper": "799.00",
            },
            format="json",
        )
        self.assertEqual(wed_res2.status_code, 201)
        self.assertEqual(len(mail.outbox), 2)

    def test_smtp_failure_does_not_block_enquiry_and_supports_manual_retry_and_test_email(self):
        self._configure_smtp_for_tests(enabled=True)

        # 1. Simulate SMTPAuthenticationError during customer enquiry submission
        with patch(
            "apps.notifications.services._get_mail_connection",
            side_effect=smtplib.SMTPAuthenticationError(535, b"5.7.8 Username and Password not accepted"),
        ):
            res = self.anon_client.post(
                "/api/v1/enquiries/corporate/",
                {
                    "customer_name": "Resilient Client",
                    "company_name": "Mysuru Exports",
                    "email": "resilient@mysuru.example",
                    "phone": "9845099881",
                    "required_quantity": 50,
                    "budget_per_hamper": "1200.00",
                },
                format="json",
            )
        # Enquiry MUST succeed (201) and persist in DB even when SMTP fails!
        self.assertEqual(res.status_code, 201)
        self.assertTrue(CorporateEnquiry.objects.filter(pk=res.data["id"]).exists())

        # Failed delivery log is persisted with sanitized error (no raw SMTP password/traceback)
        log = EmailNotificationLog.objects.get(dedupe_key=f"corporate_enquiry:{res.data['id']}")
        self.assertEqual(log.status, "FAILED")
        self.assertEqual(log.attempt_count, 1)
        self.assertIn("Authentication failed", log.sanitized_error)
        self.assertNotIn("5.7.8", log.sanitized_error)

        # 2. Admin delivery logs API lists the failed entry & manual retry succeeds once SMTP recovers
        logs_res = self.admin_client.get("/api/v1/admin/notifications/logs/?status=FAILED")
        self.assertEqual(logs_res.status_code, 200)
        self.assertTrue(any(r["id"] == log.id and r["can_retry"] for r in logs_res.data["results"]))

        retry_res = self.admin_client.post(f"/api/v1/admin/notifications/logs/{log.id}/retry/")
        self.assertEqual(retry_res.status_code, 200)
        self.assertTrue(retry_res.data["success"])
        log.refresh_from_db()
        self.assertEqual(log.status, "SENT")
        self.assertEqual(log.attempt_count, 2)
        self.assertEqual(len(mail.outbox), 1)

        # 3. Admin Send Test Email succeeds & updates last_test_status
        test_res = self.admin_client.post("/api/v1/admin/notifications/test-email/", {}, format="json")
        self.assertEqual(test_res.status_code, 200)
        self.assertEqual(test_res.data["status_code"], "TEST_ACCEPTED")
        self.assertEqual(len(mail.outbox), 2)
