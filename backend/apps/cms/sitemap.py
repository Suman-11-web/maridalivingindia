import os
from django.http import HttpResponse
from django.template.loader import render_to_string
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.catalogue.models import Category, Product
from apps.cms.models import ContentPage, WebsiteSettings


class PublicSitemapXMLView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        site_base = (os.environ.get("FRONTEND_BASE_URL") or "https://maridalivingindia.vercel.app").rstrip("/")
        ws = WebsiteSettings.get_solo()
        urlset = []
        seen = set()

        def add_url(path, lastmod=None, changefreq="weekly", priority="0.7"):
            loc = f"{site_base}{path}" if path.startswith("/") else f"{site_base}/{path}"
            if loc in seen:
                return
            seen.add(loc)
            urlset.append({
                "location": loc,
                "lastmod": lastmod,
                "changefreq": changefreq,
                "priority": priority,
            })

        ws_mod = ws.updated_at
        add_url("/", ws_mod, "daily", "1.0")
        add_url("/shop", ws_mod, "daily", "0.9")
        add_url("/wedding-gifting", ws_mod, "weekly", "0.9")
        add_url("/corporate-gifting", ws_mod, "weekly", "0.9")
        add_url("/build-your-hamper", ws_mod, "weekly", "0.9")
        if ws.show_event_hospitality_segment:
            add_url("/event-hospitality-gifting", ws_mod, "weekly", "0.8")
        add_url("/about", ws_mod, "monthly", "0.7")
        add_url("/contact", ws_mod, "monthly", "0.7")
        add_url("/faq", ws_mod, "monthly", "0.6")

        for page in ContentPage.objects.filter(is_published=True).order_by("slug"):
            if page.slug in ("about", "faq"):
                continue
            add_url(f"/legal/{page.slug}", page.updated_at, "monthly", "0.4")

        for cat in Category.objects.filter(is_active=True).order_by("display_order", "slug"):
            add_url(f"/category/{cat.slug}", cat.updated_at, "weekly", "0.8")

        prod_qs = Product.objects.filter(is_active=True, is_archived=False).order_by("-updated_at")
        if not ws.show_event_hospitality_segment:
            prod_qs = prod_qs.exclude(catalogue_segment="EVENT_HOSPITALITY")
        for prod in prod_qs.only("slug", "updated_at"):
            add_url(f"/product/{prod.slug}", prod.updated_at, "weekly", "0.8")

        xml_body = render_to_string("sitemap.xml", {"urlset": urlset})
        resp = HttpResponse(xml_body, content_type="application/xml; charset=utf-8")
        resp["Cache-Control"] = "public, max-age=300, stale-while-revalidate=600"
        return resp
