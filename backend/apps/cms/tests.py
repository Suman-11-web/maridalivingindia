from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.catalogue.models import Category, Product, ProductImage
from apps.cms.models import ContentPage, WebsiteSettings

User = get_user_model()


class SEOSitemapAndSettingsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create(
            username="seoadmin",
            email="seo@mrida.local",
            is_staff=True,
            is_superuser=True,
            is_active=True,
        )
        self.settings_obj = WebsiteSettings.get_solo()
        self.settings_obj.show_event_hospitality_segment = False
        self.settings_obj.save()

        self.cat_active = Category.objects.create(
            name="Wedding Hampers",
            slug="wedding-hampers",
            description="Luxury wedding gift hampers curated in Bengaluru.",
            is_active=True,
        )
        self.cat_inactive = Category.objects.create(
            name="Hidden Category",
            slug="hidden-category",
            is_active=False,
        )
        self.prod_active = Product.objects.create(
            title="Royal Wedding Hamper",
            slug="royal-wedding-hamper",
            sku="MLI-SEO-001",
            category=self.cat_active,
            regular_price="4500.00",
            catalogue_segment="WEDDING",
            is_active=True,
            is_archived=False,
            seo_title="Royal Wedding Hamper | Luxury Wedding Gift Box",
            seo_description="Curated wedding gift hamper in Bengaluru with pan-India delivery.",
        )
        self.prod_hidden_event = Product.objects.create(
            title="Event Hospitality Kit",
            slug="event-hospitality-kit",
            sku="MLI-SEO-002",
            category=self.cat_active,
            regular_price="3000.00",
            catalogue_segment="EVENT_HOSPITALITY",
            is_active=True,
            is_archived=False,
        )
        self.prod_draft = Product.objects.create(
            title="Draft Unlisted Hamper",
            slug="draft-unlisted-hamper",
            sku="MLI-SEO-003",
            category=self.cat_active,
            regular_price="2000.00",
            is_active=False,
            is_archived=False,
        )
        self.legal_pub = ContentPage.objects.create(
            title="Privacy Policy",
            slug="privacy-policy",
            sections=[{"heading": "Overview", "body": "Privacy policy content."}],
            is_published=True,
        )

    def test_dynamic_sitemap_includes_public_and_excludes_private_or_hidden(self):
        for path in ("/sitemap.xml", "/api/v1/sitemap.xml"):
            resp = self.client.get(path)
            self.assertEqual(resp.status_code, 200)
            self.assertIn("application/xml", resp["Content-Type"])
            body = resp.content.decode("utf-8")

            self.assertIn("/shop", body)
            self.assertIn("/wedding-gifting", body)
            self.assertIn("/corporate-gifting", body)
            self.assertIn("/build-your-hamper", body)
            self.assertIn("/category/wedding-hampers", body)
            self.assertIn("/product/royal-wedding-hamper", body)
            self.assertIn("/legal/privacy-policy", body)

            self.assertNotIn("/admin", body)
            self.assertNotIn("/cart", body)
            self.assertNotIn("/checkout", body)
            self.assertNotIn("/track-order", body)
            self.assertNotIn("/category/hidden-category", body)
            self.assertNotIn("/product/draft-unlisted-hamper", body)
            self.assertNotIn("/product/event-hospitality-kit", body)
            self.assertNotIn("/event-hospitality-gifting", body)

    def test_sitemap_updates_when_product_published_or_unpublished(self):
        self.prod_draft.is_active = True
        self.prod_draft.save(update_fields=["is_active"])
        resp = self.client.get("/sitemap.xml")
        self.assertIn("/product/draft-unlisted-hamper", resp.content.decode("utf-8"))

        self.prod_draft.is_archived = True
        self.prod_draft.save(update_fields=["is_archived"])
        resp_after = self.client.get("/sitemap.xml")
        self.assertNotIn("/product/draft-unlisted-hamper", resp_after.content.decode("utf-8"))

    def test_admin_seo_settings_and_product_image_alt_text(self):
        anon = self.client.patch(
            "/api/v1/admin/settings/website/",
            {"google_site_verification": "unauthorized-token"},
            format="json",
        )
        self.assertIn(anon.status_code, (401, 403))

        self.client.force_authenticate(user=self.admin)
        update = self.client.patch(
            "/api/v1/admin/settings/website/",
            {
                "default_seo_title": "Mrida Living India | Luxury Gift Hampers Bengaluru",
                "default_seo_description": "Curated wedding and corporate gift hampers in Bengaluru.",
                "google_site_verification": "test-gsc-token-12345",
            },
            format="json",
        )
        self.assertEqual(update.status_code, 200)

        pub = self.client.get("/api/v1/website-settings/")
        self.assertEqual(pub.status_code, 200)
        settings_data = pub.data["settings"]
        self.assertEqual(
            settings_data["default_seo_title"],
            "Mrida Living India | Luxury Gift Hampers Bengaluru",
        )
        self.assertEqual(settings_data["google_site_verification"], "test-gsc-token-12345")

        img = ProductImage.objects.create(
            product=self.prod_active,
            static_url="/images/wedding-hampers.webp",
            alt_text="Old alt",
            is_featured=True,
        )
        patch_img = self.client.patch(
            f"/api/v1/admin/products/{self.prod_active.id}/images/{img.id}/",
            {"alt_text": "Royal Wedding Gift Hamper by Mrida Living India"},
            format="json",
        )
        self.assertEqual(patch_img.status_code, 200)
        img.refresh_from_db()
        self.assertEqual(img.alt_text, "Royal Wedding Gift Hamper by Mrida Living India")
