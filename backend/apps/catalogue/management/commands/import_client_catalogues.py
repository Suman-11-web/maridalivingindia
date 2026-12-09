"""
Idempotent management command to import and safely sync corrections for the client's
official Wedding (6) and Corporate (8) catalogue collections.

Safety guarantees:
- Defaults to --dry-run (reads only, writes nothing).
- Requires explicit --execute flag to persist changes.
- Idempotent by catalogue_source_key, slug, or sku: never creates duplicates and
  never overwrites unrelated merchant-edited records.
- --sync-corrections diffs existing imported catalogue records (matched by
  catalogue_source_key / catalogue SKU) against the verified catalogue values,
  prints a complete old-vs-new dry-run report, and updates ONLY fields whose
  current value still matches the previous incorrect import (preserving any
  manual merchant edits).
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
from apps.catalogue.views import invalidate_catalogue_cache

WEDDING_ITEMS = [
    {
        "source_key": "wedding-the-bridesmaid-box",
        "title": "The Bridesmaid Box",
        "slug": "the-bridesmaid-box",
        "sku": "MLI-WCAT-001",
        "price": Decimal("999.00"),
        "short_description": "Curated bridesmaid keepsake box featuring a satin scrunchie, compact mirror, mini scented candle, chocolate, and personalised bridesmaid note.",
        "description": (
            "A thoughtful, photo-ready bridesmaid box from the Mrida Living Wedding Collection. "
            "Customizable to match your wedding palette, monogram, or couple note for intimate or bulk destination celebrations."
        ),
        "whats_included": [
            "Satin scrunchie",
            "Compact mirror",
            "Mini scented candle",
            "Chocolate",
            "Personalised bridesmaid note",
        ],
        "image_static_url": "/images/catalogues/wedding/the-bridesmaid-box.webp",
    },
    {
        "source_key": "wedding-welcome-essentials",
        "title": "Welcome Essentials",
        "slug": "welcome-essentials",
        "sku": "MLI-WCAT-002",
        "price": Decimal("799.00"),
        "short_description": "Warm hotel-room welcome hamper with a travel pouch, mini personal care essentials, chocolates, snack pack, and wedding welcome note.",
        "description": (
            "Designed to greet out-of-town and destination wedding guests with understated warmth. "
            "Available with custom welcome cards, itineraries, and ribbon colours matched to your celebration."
        ),
        "whats_included": [
            "Travel pouch",
            "Mini personal care essentials",
            "Chocolates",
            "Snack pack",
            "Wedding welcome note",
        ],
        "image_static_url": "/images/catalogues/wedding/welcome-essentials.webp",
    },
    {
        "source_key": "wedding-golden-bloom",
        "title": "Golden Bloom",
        "slug": "golden-bloom",
        "sku": "MLI-WCAT-003",
        "price": Decimal("899.00"),
        "short_description": "Botanical celebration hamper with a Mrida handcrafted candle, honey bottle, premium tea sachets, gourmet cookies, and personalised tag.",
        "description": (
            "An earthy, artisanal hamper pairing warm golden tones with everyday indulgences — "
            "ideal for sangeet, reception, and family return gifting."
        ),
        "whats_included": [
            "Mrida handcrafted candle",
            "Honey bottle",
            "Premium tea sachets",
            "Gourmet cookies",
            "Personalised tag",
        ],
        "image_static_url": "/images/catalogues/wedding/golden-bloom.webp",
    },
    {
        "source_key": "wedding-the-wedding-guest-box",
        "title": "The Wedding Guest Box",
        "slug": "the-wedding-guest-box",
        "sku": "MLI-WCAT-004",
        "price": Decimal("499.00"),
        "short_description": "Compact, refined wedding return favour featuring a mini scented candle, wedding keepsake magnet, chocolate, and personalised thank-you tag.",
        "description": (
            "A graceful return favour crafted for large guest lists without compromising on presentation. "
            "Flexible quantities from 10 to 500+ with personalised couple tags."
        ),
        "whats_included": [
            "Mini scented candle",
            "Wedding keepsake magnet",
            "Chocolate",
            "Personalised thank-you tag",
        ],
        "image_static_url": "/images/catalogues/wedding/the-wedding-guest-box.webp",
    },
    {
        "source_key": "wedding-the-haldi-and-mehendi-box",
        "title": "The Haldi & Mehendi Box",
        "slug": "the-haldi-and-mehendi-box",
        "sku": "MLI-WCAT-005",
        "price": Decimal("699.00"),
        "short_description": "Vibrant daytime-ceremony favour with traditional bangles, floral hair accessory, mini scented candle, chocolates, and occasion-themed packaging.",
        "description": (
            "Curated specifically for sunlit Haldi and Mehendi festivities, blending joyful floral accents "
            "with practical keepsakes guests will genuinely use."
        ),
        "whats_included": [
            "Traditional bangles",
            "Floral hair accessory",
            "Mini scented candle",
            "Chocolates",
            "Occasion-themed packaging",
        ],
        "image_static_url": "/images/catalogues/wedding/the-haldi-and-mehendi-box.webp",
    },
    {
        "source_key": "wedding-heart-and-honey",
        "title": "Heart & Honey",
        "slug": "heart-and-honey",
        "sku": "MLI-WCAT-006",
        "price": Decimal("899.00"),
        "short_description": "Romantic keepsake hamper with a Mrida scented candle, honey bottle, premium chocolates, gourmet cookies, and couple greeting card.",
        "description": (
            "A charming keepsake hamper celebrating warmth and togetherness — "
            "tailored for bridal showers, intimate dinners, and close-family wedding favours."
        ),
        "whats_included": [
            "Mrida scented candle",
            "Honey bottle",
            "Premium chocolates",
            "Gourmet cookies",
            "Couple greeting card",
        ],
        "image_static_url": "/images/catalogues/wedding/heart-and-honey.webp",
    },
]

CORPORATE_ITEMS = [
    {
        "source_key": "corporate-signature-everyday-set",
        "title": "A Signature Everyday Set",
        "slug": "signature-everyday-set",
        "sku": "MLI-CORP-001",
        "short_description": "A coordinated collection featuring a branded canvas tote, journal, pen, drinkware and a matching key accessory.",
        "description": (
            "A coordinated collection featuring a branded canvas tote, journal, pen, drinkware and a matching key accessory. "
            "A versatile choice for employee welcome kits, milestone gifts and client appreciation. "
            "Custom branding, quantities and pricing can be discussed based on your requirements."
        ),
        "whats_included": [
            "Branded canvas tote",
            "Journal",
            "Pen",
            "Drinkware",
            "Matching key accessory",
        ],
        "image_static_url": "/images/catalogues/corporate/signature-everyday-set.webp",
    },
    {
        "source_key": "corporate-executive-desk-daily-ritual-set",
        "title": "The Executive Desk & Daily Ritual Set",
        "slug": "executive-desk-daily-ritual-set",
        "sku": "MLI-CORP-002",
        "short_description": "A reusable bottle, notebook, pen and hot chocolate in a refined presentation box.",
        "description": (
            "A reusable bottle, notebook, pen and hot chocolate in a refined presentation box. "
            "A thoughtful option for onboarding, team milestones and year-end appreciation. "
            "Custom branding, quantities and pricing can be discussed based on your requirements."
        ),
        "whats_included": [
            "Reusable bottle",
            "Notebook",
            "Pen",
            "Hot chocolate",
            "Refined presentation box",
        ],
        "image_static_url": "/images/catalogues/corporate/executive-desk-daily-ritual-set.webp",
    },
    {
        "source_key": "corporate-keepsake-glassware-set",
        "title": "The Keepsake Glassware Set",
        "slug": "keepsake-glassware-set",
        "sku": "MLI-CORP-003",
        "short_description": "Decorative glassware presented in a rich, fabric-lined keepsake case—ideal for premium client and leadership gifting.",
        "description": (
            "Decorative glassware presented in a rich, fabric-lined keepsake case—ideal for premium client and leadership gifting. "
            "Optional add-ons such as scented candles or snacks, plus custom branding and pricing, can be tailored on request."
        ),
        "whats_included": [
            "Decorative glassware",
            "Rich, fabric-lined keepsake case",
        ],
        "image_static_url": "/images/catalogues/corporate/keepsake-glassware-set.webp",
    },
    {
        "source_key": "corporate-coffee-and-cocoa-duo",
        "title": "The Coffee & Cocoa Duo",
        "slug": "coffee-and-cocoa-duo",
        "sku": "MLI-CORP-004",
        "short_description": "Two textured ceramic mugs paired with an 80 g hot chocolate pack and a festive greeting card. A cosy gift designed for sharing.",
        "description": (
            "Two textured ceramic mugs paired with an 80 g hot chocolate pack and a festive greeting card. "
            "A cosy gift designed for sharing during festive gifting, team celebrations and seasonal gestures. "
            "Custom branding, quantities and pricing can be discussed based on your requirements."
        ),
        "whats_included": [
            "Two textured ceramic mugs",
            "80 g hot chocolate pack",
            "Festive greeting card",
        ],
        "image_static_url": "/images/catalogues/corporate/coffee-and-cocoa-duo.webp",
    },
    {
        "source_key": "corporate-festive-cocoa-box",
        "title": "The Festive Cocoa Box",
        "slug": "festive-cocoa-box",
        "sku": "MLI-CORP-005",
        "short_description": "A statement mug, hot chocolate and seasonal message, styled in a festive presentation box.",
        "description": (
            "A statement mug, hot chocolate and seasonal message, styled in a festive presentation box. "
            "Branding and greeting cards can be tailored. Optional add-ons include scented candles and snacks."
        ),
        "whats_included": [
            "Statement mug",
            "Hot chocolate",
            "Seasonal message card",
            "Festive presentation box",
        ],
        "image_static_url": "/images/catalogues/corporate/festive-cocoa-box.webp",
    },
    {
        "source_key": "corporate-honey-and-glow-hamper",
        "title": "The Honey & Glow Hamper",
        "slug": "honey-and-glow-hamper",
        "sku": "MLI-CORP-006",
        "short_description": "A handcrafted floral candle, honey, sweet treats and a nut pouch—curated for a comforting gifting moment.",
        "description": (
            "A handcrafted floral candle, honey, sweet treats and a nut pouch—curated for a comforting gifting moment. "
            "Available in custom quantities with branded sleeves, personalised cards, and optional scented candle or snack add-ons."
        ),
        "whats_included": [
            "Handcrafted floral candle",
            "Honey",
            "Sweet treats",
            "Nut pouch",
        ],
        "image_static_url": "/images/catalogues/corporate/honey-and-glow-hamper.webp",
    },
    {
        "source_key": "corporate-bloom-and-comfort-hamper",
        "title": "The Bloom & Comfort Hamper",
        "slug": "bloom-and-comfort-hamper",
        "sku": "MLI-CORP-007",
        "short_description": "A decorative candle, petite vase with floral accents, honey and treats, arranged in a premium gift box.",
        "description": (
            "A decorative candle, petite vase with floral accents, honey and treats, arranged in a premium gift box. "
            "Quotation prepared based on quantity, branding, and custom add-ons."
        ),
        "whats_included": [
            "Decorative candle",
            "Petite vase with floral accents",
            "Honey",
            "Treats",
            "Premium gift box",
        ],
        "image_static_url": "/images/catalogues/corporate/bloom-and-comfort-hamper.webp",
    },
    {
        "source_key": "corporate-donut-glow-hamper",
        "title": "The Donut Glow Hamper",
        "slug": "donut-glow-hamper",
        "sku": "MLI-CORP-008",
        "short_description": "A sculptural donut-style décor piece paired with a floral candle, honey and treats for a distinctive keepsake gift.",
        "description": (
            "A sculptural donut-style décor piece paired with a floral candle, honey and treats for a distinctive keepsake gift. "
            "Customisable with company logos, colour themes, and optional scented candles or snacks."
        ),
        "whats_included": [
            "Sculptural donut-style décor piece",
            "Floral candle",
            "Honey",
            "Treats",
        ],
        "image_static_url": "/images/catalogues/corporate/donut-glow-hamper.webp",
    },
]

# Snapshot of the previous incorrect initial import values so --sync-corrections
# ONLY updates unedited imported fields and NEVER overwrites manual merchant edits.
LEGACY_INCORRECT_SNAPSHOTS = {
    "wedding-the-bridesmaid-box": {
        "short_description": "Curated bridesmaid keepsake box featuring a tumbler, satin scrunchie, scented candle, chocolate, flower hair clip, and personalized note.",
        "whats_included": [
            "1 Tumbler",
            "1 Satin Scrunchie",
            "1 Personalized Note",
            "1 Scented Candle",
            "1 Chocolate",
            "1 Flower Hair Clip",
        ],
    },
    "wedding-welcome-essentials": {
        "short_description": "Warm hotel-room welcome hamper with a glass sipper, scented candle, mini honey jar, and chocolate.",
        "whats_included": [
            "1 Glass Sipper",
            "1 Scented Candle",
            "1 Mini Honey Jar",
            "1 Chocolate",
        ],
    },
    "wedding-golden-bloom": {
        "short_description": "Botanical celebration hamper with scented candle, honey jar, dry fruits, handmade soap, and flower hair clip.",
        "whats_included": [
            "1 Scented Candle",
            "1 Honey Jar",
            "1 Pack of Dry Fruits",
            "1 Handmade Soap",
            "1 Flower Hair Clip",
        ],
    },
    "wedding-the-wedding-guest-box": {
        "short_description": "Compact, refined wedding return favour featuring a candle, honey jar, chocolate, and handmade soap.",
        "whats_included": [
            "1 Candle",
            "1 Honey Jar",
            "1 Chocolate",
            "1 Handmade Soap",
        ],
    },
    "wedding-the-haldi-and-mehendi-box": {
        "short_description": "Vibrant daytime-ceremony favour with glass sipper, scented candle, dry fruits, flower hair clip, and chocolate.",
        "whats_included": [
            "1 Glass Sipper",
            "1 Scented Candle",
            "1 Pack of Dry Fruits",
            "1 Flower Hair Clip",
            "1 Chocolate",
        ],
    },
    "wedding-heart-and-honey": {
        "short_description": "Romantic keepsake hamper with a heart mug, scented candle, mini honey jar, and chocolate.",
        "whats_included": [
            "1 Heart Mug",
            "1 Scented Candle",
            "1 Mini Honey Jar",
            "1 Chocolate",
        ],
    },
    "corporate-signature-everyday-set": {
        "title": "Signature Everyday Set",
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
    },
    "corporate-executive-desk-daily-ritual-set": {
        "title": "Executive Desk & Daily Ritual Set",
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
    },
    "corporate-keepsake-glassware-set": {
        "title": "Keepsake Glassware Set",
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
    },
    "corporate-coffee-and-cocoa-duo": {
        "title": "Coffee & Cocoa Duo",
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
    },
    "corporate-festive-cocoa-box": {
        "title": "Festive Cocoa Box",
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
    },
    "corporate-honey-and-glow-hamper": {
        "title": "Honey & Glow Hamper",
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
    },
    "corporate-bloom-and-comfort-hamper": {
        "title": "Bloom & Comfort Hamper",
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
    },
    "corporate-donut-glow-hamper": {
        "title": "Donut Glow Hamper",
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
    },
}


class Command(BaseCommand):
    help = (
        "Idempotently import or safely sync verified corrections for the 6 Wedding and 8 Corporate "
        "client catalogue collections. Runs in --dry-run mode by default; pass --execute to persist."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--execute",
            action="store_true",
            help="Persist changes to the database (default is dry-run).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Explicitly preview changes without modifying the database.",
        )
        parser.add_argument(
            "--sync-corrections",
            action="store_true",
            help=(
                "Diff existing imported catalogue records against verified PDF data and update ONLY "
                "unedited legacy fields (preserves manual merchant edits and unrelated products)."
            ),
        )

    def _find_existing(self, item):
        return Product.objects.filter(
            Q(catalogue_source_key=item["source_key"])
            | Q(slug=item["slug"])
            | Q(sku=item["sku"])
        ).first()

    def _compute_safe_updates(self, product: Product, item: dict):
        """
        Return (updates_dict, skipped_merchant_edits) for fields where the DB still holds
        the known legacy incorrect imported value and differs from the verified catalogue value.
        """
        legacy = LEGACY_INCORRECT_SNAPSHOTS.get(item["source_key"], {})
        updates = {}
        skipped_merchant = []
        for field in ("title", "short_description", "description", "whats_included"):
            verified_val = item[field]
            current_val = getattr(product, field)
            if current_val == verified_val:
                continue
            if field in legacy and current_val == legacy[field]:
                updates[field] = (current_val, verified_val)
            else:
                skipped_merchant.append((field, current_val, verified_val))
        return updates, skipped_merchant

    def handle(self, *args, **options):
        execute = bool(options.get("execute")) and not bool(options.get("dry_run"))
        sync_corrections = bool(options.get("sync_corrections"))
        mode_label = "EXECUTE" if execute else "DRY-RUN"
        self.stdout.write(
            f"[import_client_catalogues] Mode={mode_label}, sync_corrections={sync_corrections}"
        )

        created_count = 0
        updated_count = 0
        skipped_count = 0
        merchant_preserved_count = 0

        if not execute:
            for segment, items in (("WEDDING", WEDDING_ITEMS), ("CORPORATE", CORPORATE_ITEMS)):
                for item in items:
                    existing = self._find_existing(item)
                    if existing:
                        if sync_corrections:
                            updates, skipped_merchant = self._compute_safe_updates(existing, item)
                            if updates:
                                updated_count += 1
                                self.stdout.write(
                                    f"  WOULD UPDATE ({segment}) id={existing.id} sku={existing.sku} ({existing.title}):"
                                )
                                for field, (old_val, new_val) in updates.items():
                                    self.stdout.write(f"    - {field}:")
                                    self.stdout.write(f"        OLD: {old_val!r}")
                                    self.stdout.write(f"        NEW: {new_val!r}")
                            else:
                                skipped_count += 1
                                self.stdout.write(
                                    f"  OK ({segment}): id={existing.id} sku={existing.sku} already matches verified catalogue."
                                )
                            for field, cur_val, _ in skipped_merchant:
                                merchant_preserved_count += 1
                                self.stdout.write(
                                    f"    ! PRESERVED merchant edit on id={existing.id}.{field}: {cur_val!r}"
                                )
                        else:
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
                f"[import_client_catalogues] DRY-RUN summary: {created_count} would be created, "
                f"{updated_count} would be corrected, {skipped_count} unchanged/skipped, "
                f"{merchant_preserved_count} merchant-edited field(s) preserved."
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
                    existing = self._find_existing(item)
                    if existing:
                        if sync_corrections:
                            updates, skipped_merchant = self._compute_safe_updates(existing, item)
                            if updates:
                                update_fields = ["updated_at"]
                                for field, (_, new_val) in updates.items():
                                    setattr(existing, field, new_val)
                                    update_fields.append(field)
                                existing.save(update_fields=update_fields)
                                updated_count += 1
                                self.stdout.write(
                                    f"  UPDATED ({segment}) id={existing.id} sku={existing.sku} "
                                    f"fields={list(updates.keys())}"
                                )
                            else:
                                skipped_count += 1
                            for field, _, _ in skipped_merchant:
                                merchant_preserved_count += 1
                                self.stdout.write(
                                    f"  PRESERVED merchant edit on id={existing.id}.{field}"
                                )
                        else:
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

        invalidate_catalogue_cache()
        self.stdout.write(
            f"[import_client_catalogues] EXECUTE summary: {created_count} created as drafts, "
            f"{updated_count} corrected, {skipped_count} unchanged/skipped, "
            f"{merchant_preserved_count} merchant-edited field(s) preserved."
        )
