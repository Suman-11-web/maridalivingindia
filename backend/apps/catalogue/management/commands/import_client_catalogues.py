"""
Idempotent management command to import the client's official Wedding (6) and
Corporate (8) catalogue collections into the database in safe draft status.

Safety guarantees:
- Defaults to --dry-run (reads only, writes nothing).
- Requires explicit --execute flag to write records.
- Idempotent by catalogue_source_key, slug, or sku: never creates duplicates and
  never overwrites existing merchant-edited records.
- Wedding items keep exact verified catalogue prices (₹999, ₹799, ₹899, ₹499, ₹699, ₹899)
  and start in draft (is_active=False, stock_quantity=0) until merchant confirms stock
  and shipping dimensions.
- Corporate items are quotation-only (is_quotation_only=True, regular_price=None — NEVER ₹0)
  and start in draft (is_active=False, stock_quantity=0).
"""
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q
from apps.catalogue.models import Category, Product, ProductImage

WEDDING_ITEMS = [
    {
        "source_key": "wedding-the-bridesmaid-box",
        "title": "The Bridesmaid Box",
        "slug": "the-bridesmaid-box",
        "sku": "MLI-WCAT-001",
        "price": Decimal("999.00"),
        "short_description": "Curated bridesmaid keepsake box featuring a tumbler, satin scrunchie, scented candle, chocolate, flower hair clip, and personalized note.",
        "description": (
            "A thoughtful, photo-ready bridesmaid box from the Mrida Living Wedding Collection. "
            "Customizable to match your wedding palette, monogram, or couple note for intimate or bulk destination celebrations."
        ),
        "whats_included": [
            "1 Tumbler",
            "1 Satin Scrunchie",
            "1 Personalized Note",
            "1 Scented Candle",
            "1 Chocolate",
            "1 Flower Hair Clip",
        ],
        "image_static_url": "/images/catalogues/wedding/the-bridesmaid-box.webp",
    },
    {
        "source_key": "wedding-welcome-essentials",
        "title": "Welcome Essentials",
        "slug": "welcome-essentials",
        "sku": "MLI-WCAT-002",
        "price": Decimal("799.00"),
        "short_description": "Warm hotel-room welcome hamper with a glass sipper, scented candle, mini honey jar, and chocolate.",
        "description": (
            "Designed to greet out-of-town and destination wedding guests with understated warmth. "
            "Available with custom welcome cards, itineraries, and ribbon colours matched to your celebration."
        ),
        "whats_included": [
            "1 Glass Sipper",
            "1 Scented Candle",
            "1 Mini Honey Jar",
            "1 Chocolate",
        ],
        "image_static_url": "/images/catalogues/wedding/welcome-essentials.webp",
    },
    {
        "source_key": "wedding-golden-bloom",
        "title": "Golden Bloom",
        "slug": "golden-bloom",
        "sku": "MLI-WCAT-003",
        "price": Decimal("899.00"),
        "short_description": "Botanical celebration hamper with scented candle, honey jar, dry fruits, handmade soap, and flower hair clip.",
        "description": (
            "An earthy, artisanal hamper pairing warm golden tones with everyday indulgences — "
            "ideal for sangeet, reception, and family return gifting."
        ),
        "whats_included": [
            "1 Scented Candle",
            "1 Honey Jar",
            "1 Pack of Dry Fruits",
            "1 Handmade Soap",
            "1 Flower Hair Clip",
        ],
        "image_static_url": "/images/catalogues/wedding/golden-bloom.webp",
    },
    {
        "source_key": "wedding-the-wedding-guest-box",
        "title": "The Wedding Guest Box",
        "slug": "the-wedding-guest-box",
        "sku": "MLI-WCAT-004",
        "price": Decimal("499.00"),
        "short_description": "Compact, refined wedding return favour featuring a candle, honey jar, chocolate, and handmade soap.",
        "description": (
            "A graceful return favour crafted for large guest lists without compromising on presentation. "
            "Flexible quantities from 10 to 500+ with personalised couple tags."
        ),
        "whats_included": [
            "1 Candle",
            "1 Honey Jar",
            "1 Chocolate",
            "1 Handmade Soap",
        ],
        "image_static_url": "/images/catalogues/wedding/the-wedding-guest-box.webp",
    },
    {
        "source_key": "wedding-the-haldi-and-mehendi-box",
        "title": "The Haldi & Mehendi Box",
        "slug": "the-haldi-and-mehendi-box",
        "sku": "MLI-WCAT-005",
        "price": Decimal("699.00"),
        "short_description": "Vibrant daytime-ceremony favour with glass sipper, scented candle, dry fruits, flower hair clip, and chocolate.",
        "description": (
            "Curated specifically for sunlit Haldi and Mehendi festivities, blending joyful floral accents "
            "with practical keepsakes guests will genuinely use."
        ),
        "whats_included": [
            "1 Glass Sipper",
            "1 Scented Candle",
            "1 Pack of Dry Fruits",
            "1 Flower Hair Clip",
            "1 Chocolate",
        ],
        "image_static_url": "/images/catalogues/wedding/the-haldi-and-mehendi-box.webp",
    },
    {
        "source_key": "wedding-heart-and-honey",
        "title": "Heart & Honey",
        "slug": "heart-and-honey",
        "sku": "MLI-WCAT-006",
        "price": Decimal("899.00"),
        "short_description": "Romantic keepsake hamper with a heart mug, scented candle, mini honey jar, and chocolate.",
        "description": (
            "A charming keepsake hamper celebrating warmth and togetherness — "
            "tailored for bridal showers, intimate dinners, and close-family wedding favours."
        ),
        "whats_included": [
            "1 Heart Mug",
            "1 Scented Candle",
            "1 Mini Honey Jar",
            "1 Chocolate",
        ],
        "image_static_url": "/images/catalogues/wedding/heart-and-honey.webp",
    },
]

CORPORATE_ITEMS = [
    {
        "source_key": "corporate-signature-everyday-set",
        "title": "Signature Everyday Set",
        "slug": "signature-everyday-set",
        "sku": "MLI-CORP-001",
        "short_description": "Classic. Minimal. Timeless. Ideal for employee onboarding, client gifting and executive kits.",
        "description": (
            "A refined everyday executive kit combining a structured notebook, metal pen, vacuum bottle, "
            "and ceramic mug in custom-branded box packaging. Pricing and branding tailored on request."
        ),
        "whats_included": [
            "Structured Notebook",
            "Metal Pen",
            "Vacuum Bottle",
            "Ceramic Mug",
            "Custom Box Packaging",
        ],
        "image_static_url": "/images/catalogues/corporate/signature-everyday-set.webp",
    },
    {
        "source_key": "corporate-executive-desk-daily-ritual-set",
        "title": "Executive Desk & Daily Ritual Set",
        "slug": "executive-desk-daily-ritual-set",
        "sku": "MLI-CORP-002",
        "short_description": "Practical elegance for everyday workdays — diary, sipper bottle, ceramic mug, and wooden coaster.",
        "description": (
            "Elevated desk essentials crafted for leadership onboarding, milestone recognition, and partner gifting. "
            "Available with bespoke logo embossing, custom sleeve colours, and note cards."
        ),
        "whats_included": [
            "Diary",
            "Sipper Bottle",
            "Ceramic Mug",
            "Wooden Coaster",
            "Signature Packaging",
        ],
        "image_static_url": "/images/catalogues/corporate/executive-desk-daily-ritual-set.webp",
    },
    {
        "source_key": "corporate-keepsake-glassware-set",
        "title": "Keepsake Glassware Set",
        "slug": "keepsake-glassware-set",
        "sku": "MLI-CORP-003",
        "short_description": "Minimal, refined and effortless — glass tumbler, glass sipper, coaster, and signature box.",
        "description": (
            "A modern glassware curation suited for client appreciation, annual offsites, and boutique corporate events. "
            "Optional scented candles or snacks can be added on request."
        ),
        "whats_included": [
            "Glass Tumbler",
            "Glass Sipper",
            "Coaster",
            "Signature Box",
        ],
        "image_static_url": "/images/catalogues/corporate/keepsake-glassware-set.webp",
    },
    {
        "source_key": "corporate-coffee-and-cocoa-duo",
        "title": "Coffee & Cocoa Duo",
        "slug": "coffee-and-cocoa-duo",
        "sku": "MLI-CORP-004",
        "short_description": "Warm, indulgent and universally loved — ceramic mug, coffee powder, Ferrero Rocher, and ribbon-tied box.",
        "description": (
            "A crowd-pleasing corporate gift pairing artisanal coffee and fine chocolates with a keepsake ceramic mug. "
            "Custom branding, quantities, and pricing discussed based on your requirements."
        ),
        "whats_included": [
            "Ceramic Mug",
            "Coffee Powder",
            "Ferrero Rocher",
            "Ribbon-Tied Box",
        ],
        "image_static_url": "/images/catalogues/corporate/coffee-and-cocoa-duo.webp",
    },
    {
        "source_key": "corporate-festive-cocoa-box",
        "title": "Festive Cocoa Box",
        "slug": "festive-cocoa-box",
        "sku": "MLI-CORP-005",
        "short_description": "Celebratory gifting with a warm, timeless feel — festive ribbon box, Ferrero Rocher, and assorted treats.",
        "description": (
            "Crafted for Diwali, New Year, and milestone corporate celebrations. "
            "Includes custom branding note and optional scented candle or gourmet snack add-ons."
        ),
        "whats_included": [
            "Festive Ribbon Box",
            "Ferrero Rocher Chocolates",
            "Assorted Treats",
            "Custom Branding Note",
        ],
        "image_static_url": "/images/catalogues/corporate/festive-cocoa-box.webp",
    },
    {
        "source_key": "corporate-honey-and-glow-hamper",
        "title": "Honey & Glow Hamper",
        "slug": "honey-and-glow-hamper",
        "sku": "MLI-CORP-006",
        "short_description": "A thoughtful blend of everyday wellness and warmth — scented candle, artisan honey jar, and handmade soap.",
        "description": (
            "A restorative wellness hamper suited for employee care packages, Women's Day, and boutique client gifting. "
            "Available in custom quantities with branded sleeves and personalised cards."
        ),
        "whats_included": [
            "Scented Candle",
            "Artisan Honey Jar",
            "Handmade Soap",
            "Curated Gift Box",
        ],
        "image_static_url": "/images/catalogues/corporate/honey-and-glow-hamper.webp",
    },
    {
        "source_key": "corporate-bloom-and-comfort-hamper",
        "title": "Bloom & Comfort Hamper",
        "slug": "bloom-and-comfort-hamper",
        "sku": "MLI-CORP-007",
        "short_description": "Warmth, comfort and understated elegance — ceramic mug, scented candle, and floral accent.",
        "description": (
            "An inviting, calming hamper designed for work-from-home kits, client thank-yous, and festive corporate hampers. "
            "Quotation prepared based on quantity, branding, and custom add-ons."
        ),
        "whats_included": [
            "Ceramic Mug",
            "Scented Candle",
            "Floral Accent",
            "Curated Gift Box",
        ],
        "image_static_url": "/images/catalogues/corporate/bloom-and-comfort-hamper.webp",
    },
    {
        "source_key": "corporate-donut-glow-hamper",
        "title": "Donut Glow Hamper",
        "slug": "donut-glow-hamper",
        "sku": "MLI-CORP-008",
        "short_description": "Playful elegance with an artisanal touch — ceramic mug, sculptural candle, and artisan treats.",
        "description": (
            "A contemporary desk-and-home hamper combining a ceramic mug and sculptural candle with signature packaging. "
            "Customisable with company logos, colour themes, and optional snacks."
        ),
        "whats_included": [
            "Ceramic Mug",
            "Sculptural Candle",
            "Artisan Treats",
            "Signature Packaging",
        ],
        "image_static_url": "/images/catalogues/corporate/donut-glow-hamper.webp",
    },
]


class Command(BaseCommand):
    help = (
        "Idempotently import the 6 Wedding and 8 Corporate client catalogue collections as drafts. "
        "Runs in --dry-run mode by default; pass --execute to persist changes."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--execute",
            action="store_true",
            help="Persist missing catalogue draft records to the database (default is dry-run).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Explicitly preview what would be created without modifying the database.",
        )

    def handle(self, *args, **options):
        execute = bool(options.get("execute")) and not bool(options.get("dry_run"))
        mode_label = "EXECUTE" if execute else "DRY-RUN"
        self.stdout.write(f"[import_client_catalogues] Running in {mode_label} mode.")

        created_count = 0
        skipped_count = 0

        def _find_existing(item):
            return Product.objects.filter(
                Q(catalogue_source_key=item["source_key"])
                | Q(slug=item["slug"])
                | Q(sku=item["sku"])
            ).first()

        if not execute:
            for segment, items in (("WEDDING", WEDDING_ITEMS), ("CORPORATE", CORPORATE_ITEMS)):
                for item in items:
                    existing = _find_existing(item)
                    if existing:
                        skipped_count += 1
                        self.stdout.write(
                            f"  SKIP ({segment}): {item['title']} already exists (id={existing.id}, sku={existing.sku})"
                        )
                    else:
                        created_count += 1
                        price_str = f"₹{item['price']}" if segment == "WEDDING" else "Quotation Only (None)"
                        self.stdout.write(
                            f"  WOULD CREATE ({segment}, draft): {item['title']} [{item['sku']}] — {price_str}"
                        )
            self.stdout.write(
                f"[import_client_catalogues] DRY-RUN summary: {created_count} would be created, {skipped_count} skipped."
            )
            return

        with transaction.atomic():
            wedding_cat, _ = Category.objects.get_or_create(
                slug="wedding-gifting",
                defaults={
                    "name": "Wedding Gifting",
                    "subtitle": "Curated wedding favours, bridesmaid boxes, and welcome hampers.",
                    "display_order": 10,
                    "is_active": True,
                },
            )
            corporate_cat, _ = Category.objects.get_or_create(
                slug="corporate-gifting",
                defaults={
                    "name": "Corporate Gifting",
                    "subtitle": "Bespoke branded hampers for teams, clients, and executive occasions.",
                    "display_order": 11,
                    "is_active": True,
                },
            )

            for segment, cat, items in (
                ("WEDDING", wedding_cat, WEDDING_ITEMS),
                ("CORPORATE", corporate_cat, CORPORATE_ITEMS),
            ):
                for item in items:
                    existing = _find_existing(item)
                    if existing:
                        skipped_count += 1
                        self.stdout.write(
                            f"  SKIP ({segment}): {item['title']} already exists (id={existing.id}, sku={existing.sku})"
                        )
                        continue

                    is_corp = segment == "CORPORATE"
                    product = Product.objects.create(
                        title=item["title"],
                        slug=item["slug"],
                        sku=item["sku"],
                        category=cat,
                        short_description=item["short_description"],
                        description=item["description"],
                        whats_included=item["whats_included"],
                        regular_price=None if is_corp else item["price"],
                        discount_price=None,
                        is_quotation_only=is_corp,
                        catalogue_segment=segment,
                        catalogue_source_key=item["source_key"],
                        stock_quantity=0,
                        is_active=False,
                        is_archived=False,
                        is_customizable=True,
                        is_demo=False,
                    )
                    ProductImage.objects.create(
                        product=product,
                        static_url=item["image_static_url"],
                        alt_text=f"{item['title']} — Mrida Living",
                        is_featured=True,
                        display_order=0,
                    )
                    created_count += 1
                    self.stdout.write(
                        f"  CREATED ({segment}, draft): {product.title} [id={product.id}, sku={product.sku}]"
                    )

        self.stdout.write(
            f"[import_client_catalogues] EXECUTE summary: {created_count} created as drafts, {skipped_count} skipped."
        )
