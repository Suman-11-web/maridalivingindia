from datetime import timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.accounts.models import StaffRole
from apps.catalogue.models import Category, GiftPackaging, Occasion, Product, ProductImage, ProductVariant
from apps.cms.models import Banner, ContentPage, HomepageSection, Testimonial, WebsiteSettings
from apps.coupons.models import Coupon
from apps.hampers.models import HamperBoxSize, HamperComponent
from apps.payments.models import PaymentSettings
from apps.shipping.models import PincodeRule, ShippingZone


class Command(BaseCommand):
    help = "Seed realistic demonstration data for local development only (blocked in production unless --force)."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow seeding even when DEBUG is False.")

    def handle(self, *args, **options):
        from django.conf import settings
        if not settings.DEBUG and not options.get("force"):
            self.stderr.write(self.style.ERROR("Refusing to seed demonstration data when DEBUG=False. Pass --force only in staging."))
            return
        self.stdout.write("Seeding Mrida Living India demonstration data...")

        # 1. Staff Roles (no default admin password created; use createsuperuser)
        roles = [
            ("Super Administrator", "super-admin", True, True, True, True, True, True, True),
            ("Operations & Fulfilment", "operations", True, True, False, True, False, False, True),
            ("Finance & Payment Verifier", "finance", False, True, True, False, False, False, True),
            ("Content & Merchandising", "merchandising", True, False, False, False, True, False, False),
        ]
        for name, slug, cat, ord_m, pay, cust, cms, sett, rep in roles:
            StaffRole.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "can_manage_catalogue": cat,
                    "can_manage_orders": ord_m,
                    "can_verify_payments": pay,
                    "can_manage_customers": cust,
                    "can_manage_cms": cms,
                    "can_manage_settings": sett,
                    "can_view_reports": rep,
                },
            )

        # 2. Website & Payment Settings
        ws = WebsiteSettings.get_solo()
        ws.brand_name = "Mrida Living India"
        ws.tagline = "Your Vision, Beautifully Curated."
        ws.navigation_links = [
            {"label": "Shop All", "path": "/shop"},
            {"label": "Wedding Hampers", "path": "/category/wedding-hampers"},
            {"label": "Corporate Gifting", "path": "/corporate-gifting"},
            {"label": "Candles", "path": "/category/candle-collections"},
            {"label": "Build Your Hamper", "path": "/build-your-hamper"},
            {"label": "About", "path": "/about"},
        ]
        ws.save()

        ps = PaymentSettings.get_solo()
        if not ps.merchant_upi_id:
            ps.merchant_upi_id = "mridaliving.demo@upi"
            ps.merchant_display_name = "Mrida Living India"
            ps.static_qr_fallback_url = "/images/branding/demo-upi-qr.webp"
            ps.save()

        # 3. Categories
        cat_specs = [
            ("Wedding Hampers", "wedding-hampers", "Heirloom ivory & gold hampers crafted for royal celebrations", "/images/categories/wedding-hampers.webp", 1, True),
            ("Bridesmaid Hampers", "bridesmaid-hampers", "Soft botanical keepsakes for your bridal tribe", "/images/categories/bridesmaid-hampers.webp", 2, True),
            ("Corporate Gifting", "corporate-gifting", "Refined executive ensembles with bespoke monogramming", "/images/categories/corporate-gifting.webp", 3, True),
            ("Return Gifts", "return-gifts", "Memorable favours wrapped in signature olive & satin", "/images/categories/return-gifts.webp", 4, True),
            ("Candle Collections", "candle-collections", "Small-batch hand-poured soy candles in ribbed glass & ceramic", "/images/categories/candle-collections.webp", 5, True),
            ("Festive Hampers", "festive-hampers", "Opulent Diwali, Sankranti & seasonal celebration boxes", "/images/categories/festive-hampers.webp", 6, True),
            ("Customised Gifts", "customised-gifts", "Personalised keepsakes tailored to your exact occasion", "/images/categories/customised-gifts.webp", 7, True),
        ]
        cat_map = {}
        for name, slug, sub, img, order_idx, feat in cat_specs:
            cat, _ = Category.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "subtitle": sub,
                    "description": f"Explore Mrida Living India's curated {name.lower()}—handcrafted in Bengaluru with bespoke packaging and artisanal Indian makers.",
                    "banner_static_url": img,
                    "display_order": order_idx,
                    "is_featured": feat,
                    "is_active": True,
                    "seo_title": f"{name} | Mrida Living India Bengaluru",
                    "seo_description": sub,
                },
            )
            cat_map[slug] = cat

        # 4. Occasions
        occ_specs = [
            ("Weddings & Trousseau", "weddings", "/images/categories/wedding-hampers.webp", 1),
            ("Bridal Shower", "bridal-shower", "/images/categories/bridesmaid-hampers.webp", 2),
            ("Corporate Milestones", "corporate", "/images/categories/corporate-gifting.webp", 3),
            ("Diwali & Festivals", "festive", "/images/categories/festive-hampers.webp", 4),
            ("Housewarming", "housewarming", "/images/categories/candle-collections.webp", 5),
            ("Baby Shower & Naming", "baby-shower", "/images/categories/return-gifts.webp", 6),
        ]
        occ_map = {}
        for name, slug, img, idx in occ_specs:
            occ, _ = Occasion.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "image_static_url": img, "display_order": idx, "is_active": True},
            )
            occ_map[slug] = occ

        # 5. Gift Packaging Options
        pkg_specs = [
            ("Signature Olive Rigid Box", "signature-olive-box", Decimal("0.00"), "Olive & Champagne Gold", "Champagne Satin Bow", "/images/branding/luxury-packaging.webp", 1),
            ("Ivory Linen Keepsake Chest", "ivory-linen-chest", Decimal("350.00"), "Warm Ivory & Gold", "Silk Ribbon + Wax Seal", "/images/categories/wedding-hampers.webp", 2),
            ("Forest Velvet Heirloom Trunk", "forest-velvet-trunk", Decimal("650.00"), "Deep Forest & Brass", "Brass Clasp + Monogram Tag", "/images/categories/festive-hampers.webp", 3),
        ]
        pkg_objs = []
        for name, slug, price, theme, ribbon, img, idx in pkg_specs:
            p, _ = GiftPackaging.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "description": f"{theme} presentation finished with {ribbon}.",
                    "price": price,
                    "color_theme": theme,
                    "ribbon_style": ribbon,
                    "image_static_url": img,
                    "display_order": idx,
                    "is_active": True,
                },
            )
            pkg_objs.append(p)

        # 6. Demonstration Products (clearly flagged is_demo=True)
        product_specs = [
            {
                "title": "The Royal Ivory Wedding Trousseau Hamper",
                "slug": "royal-ivory-wedding-trousseau-hamper",
                "sku": "MLI-WED-001",
                "cat": "wedding-hampers",
                "occs": ["weddings"],
                "price": Decimal("4850.00"),
                "discount": Decimal("4450.00"),
                "stock": 24,
                "featured": True,
                "bestseller": True,
                "seasonal": False,
                "img": "/images/products/wedding-trousseau.webp",
                "short": "Ivory & champagne-gold heirloom box with twin ribbed pillar candles, Kashmiri saffron, cardamom jar, mithai box, and brass diya.",
                "included": ["2 Hand-poured Ivory Pillar Candles", "Kashmiri Saffron Glass Jar (2g)", "Green Cardamom Reserve Jar (100g)", "Artisanal Mithai Gift Box", "Handcrafted Brass Diya", "Dried Botanical Bouquet & Wax-Sealed Card"],
                "variants": [("Classic Edition", "MLI-WED-001-C", "12 x 10 in", Decimal("4850.00"), Decimal("4450.00"), 16), ("Grand Heirloom Edition", "MLI-WED-001-G", "15 x 12 in", Decimal("6400.00"), Decimal("5950.00"), 8)],
            },
            {
                "title": "Blush Rose Bridesmaid Proposal Box",
                "slug": "blush-rose-bridesmaid-proposal-box",
                "sku": "MLI-BRM-002",
                "cat": "bridesmaid-hampers",
                "occs": ["bridal-shower", "weddings"],
                "price": Decimal("2950.00"),
                "discount": Decimal("2650.00"),
                "stock": 32,
                "featured": True,
                "bestseller": True,
                "seasonal": False,
                "img": "/images/products/bridesmaid-blush.webp",
                "short": "Pastel blush keepsake box curated with rose soy candle, mulberry silk scrunchie, Himalayan floral bath salts, and rose quartz gua sha.",
                "included": ["Rose & Peony Soy Glass Candle (180g)", "100% Mulberry Silk Scrunchie", "Botanical Himalayan Bath Salts Jar", "Genuine Rose Quartz Gua Sha", "Dried Blush Rose Posy & Personalised Name Card"],
                "variants": [("Standard Proposal Box", "MLI-BRM-002-S", "10 x 8 in", Decimal("2950.00"), Decimal("2650.00"), 20), ("Luxe Spa Edition", "MLI-BRM-002-L", "12 x 10 in", Decimal("3850.00"), Decimal("3500.00"), 12)],
            },
            {
                "title": "The Executive Noir & Brass Corporate Box",
                "slug": "executive-noir-brass-corporate-box",
                "sku": "MLI-CRP-003",
                "cat": "corporate-gifting",
                "occs": ["corporate"],
                "price": Decimal("3600.00"),
                "discount": Decimal("3250.00"),
                "stock": 60,
                "featured": True,
                "bestseller": True,
                "seasonal": False,
                "img": "/images/products/corporate-executive.webp",
                "short": "Matte charcoal & brushed gold executive presentation featuring a pebble-leather journal, insulated tumbler, brass pen, dark chocolate & single-origin coffee.",
                "included": ["Textured Vegan Leather Journal", "Matte Black Vacuum Insulated Tumbler (350ml)", "Solid Brushed Brass Rollerball Pen", "70% Single-Origin Dark Chocolate Bar", "Chikmagalur Estate Coffee Tin (125g)"],
                "variants": [("Individual Gift", "MLI-CRP-003-I", "Single Box", Decimal("3600.00"), Decimal("3250.00"), 40), ("Monogrammed Executive", "MLI-CRP-003-M", "Custom Foil Logo", Decimal("3950.00"), None, 20)],
            },
            {
                "title": "Botanical Hearth Artisanal Candle Trio",
                "slug": "botanical-hearth-artisanal-candle-trio",
                "sku": "MLI-CND-004",
                "cat": "candle-collections",
                "occs": ["housewarming", "festive"],
                "price": Decimal("2450.00"),
                "discount": Decimal("2190.00"),
                "stock": 45,
                "featured": True,
                "bestseller": True,
                "seasonal": False,
                "img": "/images/products/candle-trio.webp",
                "short": "Three small-batch soy wax candles in amber ribbed glass, matte olive ceramic, and brushed champagne tin — scented with cardamom, Mysore sandalwood, and vetiver.",
                "included": ["Amber Ribbed Glass Candle — Spiced Cardamom (220g)", "Olive Ceramic Vessel — Mysore Sandalwood (200g)", "Champagne Travel Tin — Rain & Vetiver (100g)", "Brass Wick Trimmer Care Card"],
                "variants": [("Complete Trio", "MLI-CND-004-T", "Set of 3", Decimal("2450.00"), Decimal("2190.00"), 30), ("Single Amber Jar", "MLI-CND-004-A", "220g Jar", Decimal("950.00"), None, 15)],
            },
            {
                "title": "Signature Olive & Brass Return Gift Ensemble",
                "slug": "signature-olive-brass-return-gift-ensemble",
                "sku": "MLI-RET-005",
                "cat": "return-gifts",
                "occs": ["weddings", "baby-shower"],
                "price": Decimal("1150.00"),
                "discount": Decimal("990.00"),
                "stock": 120,
                "featured": False,
                "bestseller": True,
                "seasonal": False,
                "img": "/images/products/return-gift-ensemble.webp",
                "short": "Thoughtful keepsake favour pairing a filigree brass tealight holder, Coorg raw forest honey jar, and satin-ribboned olive gift box.",
                "included": ["Filigree Brass Tealight Holder + Soy Tealight", "Coorg Wild Forest Honey (100g)", "Signature Olive Ribbon Keepsake Box", "Custom Monogram Thank-You Tag"],
                "variants": [("Single Favour", "MLI-RET-005-1", "1 Unit", Decimal("1150.00"), Decimal("990.00"), 80), ("Set of 10 Favours", "MLI-RET-005-10", "10 Units", Decimal("9800.00"), Decimal("8900.00"), 40)],
            },
            {
                "title": "Deep Forest & Gold Grand Festive Box",
                "slug": "deep-forest-gold-grand-festive-box",
                "sku": "MLI-FST-006",
                "cat": "festive-hampers",
                "occs": ["festive", "corporate"],
                "price": Decimal("5200.00"),
                "discount": Decimal("4790.00"),
                "stock": 28,
                "featured": True,
                "bestseller": False,
                "seasonal": True,
                "img": "/images/products/festive-grand.webp",
                "short": "Velvet-lined deep forest heirloom box with three antique brass diyas, artisanal saffron & pistachio mithai, roasted spiced almonds, and jasmine soy candle.",
                "included": ["3 Handcast Antique Brass Diyas", "Assorted Saffron & Pistachio Artisanal Mithai", "2 Ribbed Glass Jars of Roasted Spiced Nuts", "Night-Blooming Jasmine Glass Candle", "Gold Paisley Velvet Keepsake Box"],
                "variants": [("Festive Classic", "MLI-FST-006-C", "Standard", Decimal("5200.00"), Decimal("4790.00"), 28)],
            },
            {
                "title": "Serene Sanctuary Self-Care & Truffle Box",
                "slug": "serene-sanctuary-self-care-truffle-box",
                "sku": "MLI-CST-007",
                "cat": "customised-gifts",
                "occs": ["bridal-shower", "housewarming"],
                "price": Decimal("3400.00"),
                "discount": Decimal("3100.00"),
                "stock": 35,
                "featured": True,
                "bestseller": False,
                "seasonal": True,
                "img": "/images/products/wellness-truffle.webp",
                "short": "An indulgent evening unwind hamper with 12 hand-tempered dark chocolate truffles, botanical body oil, whipped shea butter, and sage silk eye mask.",
                "included": ["12 Artisanal Sea-Salt & Rose Dark Truffles", "Botanical Neroli Body Oil (50ml)", "Whipped Kokum & Shea Body Butter", "Sage Mulberry Silk Sleep Mask", "Dried Chamomile Posy"],
                "variants": [("Signature Box", "MLI-CST-007-S", "Standard", Decimal("3400.00"), Decimal("3100.00"), 35)],
            },
            {
                "title": "Mrida Signature Olive Luxe Hamper",
                "slug": "mrida-signature-olive-luxe-hamper",
                "sku": "MLI-SIG-008",
                "cat": "customised-gifts",
                "occs": ["weddings", "housewarming", "festive"],
                "price": Decimal("4200.00"),
                "discount": Decimal("3890.00"),
                "stock": 22,
                "featured": True,
                "bestseller": True,
                "seasonal": False,
                "img": "/images/hero/hero-olive-hamper.webp",
                "short": "Our iconic Bengaluru atelier hamper in signature olive-green rigid board with champagne ribbon, amber soy candle, gold-foiled bonbons, and brass incense holder.",
                "included": ["Signature Olive Rigid Box with Champagne Satin Bow", "Amber Ribbed Soy Candle (220g)", "Gold-Foiled Artisanal Chocolate Box", "Handcrafted Brass Incense Holder", "Dried Pampas & Baby's Breath Styling"],
                "variants": [("Signature Medium", "MLI-SIG-008-M", "11 x 9 in", Decimal("4200.00"), Decimal("3890.00"), 22)],
            },
        ]

        for spec in product_specs:
            prod, _ = Product.objects.update_or_create(
                slug=spec["slug"],
                defaults={
                    "title": spec["title"],
                    "sku": spec["sku"],
                    "category": cat_map[spec["cat"]],
                    "short_description": spec["short"],
                    "description": (
                        f"{spec['short']} Every Mrida Living India hamper is hand-assembled in our Bengaluru atelier, "
                        f"wrapped in acid-free ivory tissue, finished with double-faced satin ribbon, and accompanied by "
                        f"a personalised botanical note card. (Demonstration catalogue item — replace with approved client inventory prior to launch.)"
                    ),
                    "whats_included": spec["included"],
                    "regular_price": spec["price"],
                    "discount_price": spec["discount"],
                    "stock_quantity": spec["stock"],
                    "low_stock_threshold": 5,
                    "is_active": True,
                    "is_archived": False,
                    "is_featured": spec["featured"],
                    "is_bestseller": spec["bestseller"],
                    "is_seasonal": spec["seasonal"],
                    "is_customizable": True,
                    "is_demo": True,
                    "popularity_score": 100 if spec["bestseller"] else 60,
                    "seo_title": f"{spec['title']} | Mrida Living India",
                    "seo_description": spec["short"][:155],
                },
            )
            prod.occasions.set([occ_map[o] for o in spec["occs"]])
            prod.packaging_options.set(pkg_objs)
            if not prod.images.exists():
                ProductImage.objects.create(
                    product=prod,
                    static_url=spec["img"],
                    alt_text=spec["title"],
                    is_featured=True,
                    display_order=1,
                )
            for v_name, v_sku, v_size, v_reg, v_disc, v_stock in spec["variants"]:
                ProductVariant.objects.update_or_create(
                    sku=v_sku,
                    defaults={
                        "product": prod,
                        "name": v_name,
                        "size_label": v_size,
                        "regular_price": v_reg,
                        "discount_price": v_disc,
                        "stock_quantity": v_stock,
                        "is_active": True,
                    },
                )

        # 7. Build Your Own Hamper Box Sizes & Components
        boxes = [
            ("Petite Keepsake Box", "petite-keepsake", "Ideal for intimate thank-you notes & return favours.", Decimal("450.00"), 2, 4, "8 x 8 x 4 in", "/images/branding/luxury-packaging.webp", 1),
            ("Signature Olive Box", "signature-olive", "Our bestselling rigid hamper box with champagne ribbon.", Decimal("750.00"), 3, 6, "12 x 10 x 5 in", "/images/hero/hero-olive-hamper.webp", 2),
            ("Grand Heirloom Chest", "grand-heirloom", "Generous presentation for wedding & executive hampers.", Decimal("1250.00"), 4, 10, "16 x 12 x 6 in", "/images/categories/wedding-hampers.webp", 3),
        ]
        for name, slug, desc, price, min_i, max_i, dim, img, idx in boxes:
            HamperBoxSize.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "description": desc,
                    "base_price": price,
                    "min_items": min_i,
                    "max_items": max_i,
                    "dimensions_label": dim,
                    "image_static_url": img,
                    "display_order": idx,
                    "is_active": True,
                },
            )

        components = [
            ("Spiced Cardamom Ribbed Soy Candle (220g)", "comp-cardamom-candle", "HC-CND-01", "CANDLES", Decimal("890.00"), 40, "/images/products/candle-trio.webp"),
            ("Mysore Sandalwood Ceramic Candle (200g)", "comp-sandalwood-candle", "HC-CND-02", "CANDLES", Decimal("950.00"), 35, "/images/products/candle-trio.webp"),
            ("70% Single-Origin Dark Chocolate Truffles (8 pcs)", "comp-dark-truffles", "HC-CHC-01", "CHOCOLATES", Decimal("650.00"), 50, "/images/products/wellness-truffle.webp"),
            ("Gold-Foiled Hazelnut Praline Box", "comp-praline-box", "HC-CHC-02", "CHOCOLATES", Decimal("780.00"), 45, "/images/hero/hero-olive-hamper.webp"),
            ("Roasted Saffron & Sea-Salt Almonds (150g)", "comp-saffron-almonds", "HC-DRF-01", "DRY_FRUITS", Decimal("520.00"), 60, "/images/products/festive-grand.webp"),
            ("Iranian Pistachio & Fig Reserve Jar (150g)", "comp-pistachio-jar", "HC-DRF-02", "DRY_FRUITS", Decimal("680.00"), 55, "/images/products/wedding-trousseau.webp"),
            ("Mulberry Silk Scrunchie & Eye Mask Duo", "comp-silk-duo", "HC-ACC-01", "ACCESSORIES", Decimal("850.00"), 30, "/images/products/bridesmaid-blush.webp"),
            ("Solid Brushed Brass Pen & Leather Notebook", "comp-brass-notebook", "HC-ACC-02", "ACCESSORIES", Decimal("1250.00"), 35, "/images/products/corporate-executive.webp"),
            ("Botanical Neroli Body Oil (50ml)", "comp-neroli-oil", "HC-SLF-01", "SELF_CARE", Decimal("790.00"), 40, "/images/products/wellness-truffle.webp"),
            ("Himalayan Rose Bath Salts Frosted Jar", "comp-rose-salts", "HC-SLF-02", "SELF_CARE", Decimal("540.00"), 45, "/images/products/bridesmaid-blush.webp"),
            ("Handcast Filigree Brass Diya Pair", "comp-brass-diya", "HC-DEC-01", "DECORATIVE", Decimal("620.00"), 50, "/images/products/return-gift-ensemble.webp"),
            ("Handcrafted Brass Incense Holder", "comp-incense-holder", "HC-DEC-02", "DECORATIVE", Decimal("580.00"), 40, "/images/hero/hero-olive-hamper.webp"),
            ("Coorg Raw Wild Forest Honey (150g)", "comp-coorg-honey", "HC-GFT-01", "GIFT_ITEMS", Decimal("420.00"), 65, "/images/products/return-gift-ensemble.webp"),
            ("Chikmagalur Single-Estate Coffee Tin (125g)", "comp-estate-coffee", "HC-GFT-02", "GIFT_ITEMS", Decimal("590.00"), 50, "/images/products/corporate-executive.webp"),
        ]
        for idx, (name, slug, sku, cat_code, price, stock, img) in enumerate(components, start=1):
            HamperComponent.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "sku": sku,
                    "component_category": cat_code,
                    "description": f"Artisanal {name.lower()} curated for bespoke Mrida hampers.",
                    "price": price,
                    "stock_quantity": stock,
                    "max_per_hamper": 3,
                    "image_static_url": img,
                    "is_active": True,
                    "is_demo": True,
                    "display_order": idx,
                },
            )

        # 8. Shipping Zones & Pincodes
        blr_zone, _ = ShippingZone.objects.update_or_create(
            name="Bengaluru Local Express",
            defaults={
                "description": "Same-day / next-day hand-courier delivery across Bengaluru.",
                "flat_rate": Decimal("99.00"),
                "free_shipping_threshold": Decimal("2500.00"),
                "estimated_days_min": 1,
                "estimated_days_max": 2,
                "cod_available": True,
                "is_default": False,
                "is_active": True,
            },
        )
        pan_zone, _ = ShippingZone.objects.update_or_create(
            name="Pan-India Insured Courier",
            defaults={
                "description": "Protected air & surface courier delivery across India.",
                "flat_rate": Decimal("180.00"),
                "free_shipping_threshold": Decimal("3500.00"),
                "estimated_days_min": 3,
                "estimated_days_max": 6,
                "cod_available": True,
                "is_default": True,
                "is_active": True,
            },
        )
        sample_pins = [
            ("560001", "Bengaluru", "Karnataka", blr_zone, True, True, 1, 2),
            ("560038", "Bengaluru (Indiranagar)", "Karnataka", blr_zone, True, True, 1, 2),
            ("560034", "Bengaluru (Koramangala)", "Karnataka", blr_zone, True, True, 1, 2),
            ("560102", "Bengaluru (HSR Layout)", "Karnataka", blr_zone, True, True, 1, 2),
            ("570001", "Mysuru", "Karnataka", pan_zone, True, True, 2, 3),
            ("400001", "Mumbai", "Maharashtra", pan_zone, True, True, 3, 5),
            ("110001", "New Delhi", "Delhi", pan_zone, True, True, 3, 5),
            ("500001", "Hyderabad", "Telangana", pan_zone, True, True, 2, 4),
            ("600001", "Chennai", "Tamil Nadu", pan_zone, True, True, 2, 4),
            ("799999", "Unserviceable Test Zone", "Remote", pan_zone, False, False, None, None),
        ]
        for pin, city, state, zone, serv, cod, dmin, dmax in sample_pins:
            PincodeRule.objects.update_or_create(
                pincode=pin,
                defaults={
                    "city": city,
                    "state": state,
                    "zone": zone,
                    "is_serviceable": serv,
                    "cod_available": cod,
                    "estimated_days_min": dmin,
                    "estimated_days_max": dmax,
                },
            )

        # 9. Demo Coupons
        Coupon.objects.update_or_create(
            code="MRIDA10",
            defaults={
                "description": "10% welcome privilege on orders above ₹2,000 (up to ₹750 off)",
                "discount_type": "PERCENTAGE",
                "discount_value": Decimal("10.00"),
                "min_order_value": Decimal("2000.00"),
                "max_discount_amount": Decimal("750.00"),
                "expires_at": timezone.now() + timedelta(days=365),
                "usage_limit": 500,
                "is_active": True,
            },
        )
        Coupon.objects.update_or_create(
            code="FESTIVE500",
            defaults={
                "description": "Flat ₹500 off on orders above ₹4,500",
                "discount_type": "FIXED",
                "discount_value": Decimal("500.00"),
                "min_order_value": Decimal("4500.00"),
                "expires_at": timezone.now() + timedelta(days=365),
                "usage_limit": 200,
                "is_active": True,
            },
        )

        # 10. Banners & Homepage Sections
        banners = [
            (
                "HERO",
                "BENGALURU LUXURY GIFTING ATELIER",
                "Your Vision, Beautifully Curated.",
                "Heirloom wedding hampers, bespoke corporate ensembles, and hand-poured botanical candles wrapped in signature olive & champagne gold.",
                "/images/hero/hero-olive-hamper.webp",
                "/images/hero/hero-mobile-portrait.webp",
                "Shop Collections",
                "/shop",
                "Build Your Hamper",
                "/build-your-hamper",
                1,
            ),
            (
                "HAMPER_PROMO",
                "BESPOKE CURATION STUDIO",
                "Craft a Hamper That Speaks Their Language",
                "Choose your rigid keepsake box, hand-pick artisanal candles, chocolates, dry fruits & brass heirlooms, and finish with satin ribbon and a handwritten note.",
                "/images/backgrounds/hamper-builder-flatlay.webp",
                "/images/backgrounds/hamper-builder-flatlay.webp",
                "Start Building",
                "/build-your-hamper",
                "",
                "",
                1,
            ),
            (
                "WEDDING_FEATURE",
                "ROYAL WEDDING & TROUSSEAU CURATION",
                "Timeless Hampers for Every Ceremony",
                "From Haldi and Mehendi welcome baskets to bridesmaid proposal boxes and return favours, tailored to your wedding palette.",
                "/images/banners/wedding-hero.webp",
                "/images/categories/wedding-hampers.webp",
                "Explore Wedding Gifting",
                "/wedding-gifting",
                "Shop Wedding Hampers",
                "/category/wedding-hampers",
                1,
            ),
            (
                "CORPORATE_FEATURE",
                "EXECUTIVE & EMPLOYEE GIFTING",
                "Elevated Corporate Gifting, Monogrammed to Perfection",
                "Boardroom-ready gift boxes with custom foil branding, pan-India multi-address dispatch, and dedicated account curation.",
                "/images/banners/corporate-hero.webp",
                "/images/categories/corporate-gifting.webp",
                "Request Corporate Quote",
                "/corporate-gifting",
                "View Corporate Boxes",
                "/category/corporate-gifting",
                1,
            ),
        ]
        for placement, eyebrow, title, sub, d_img, m_img, c1l, c1u, c2l, c2u, idx in banners:
            Banner.objects.update_or_create(
                placement=placement,
                display_order=idx,
                defaults={
                    "eyebrow": eyebrow,
                    "title": title,
                    "subtitle": sub,
                    "desktop_static_url": d_img,
                    "mobile_static_url": m_img,
                    "cta_primary_label": c1l,
                    "cta_primary_url": c1u,
                    "cta_secondary_label": c2l,
                    "cta_secondary_url": c2u,
                    "is_active": True,
                },
            )

        sections = [
            ("benefits", "THE MRIDA PROMISE", "Crafted with Intention", "Every box is hand-assembled in Bengaluru with sustainable rigid packaging and verified Indian artisans.", 1),
            ("categories", "CURATED COLLECTIONS", "Shop by Category", "Explore our signature gifting houses tailored to weddings, milestones, and everyday rituals.", 2),
            ("featured", "ATELIER EDIT", "Featured Creations", "Hand-picked luxury hampers and botanical candles designed to leave a lasting impression.", 3),
            ("bestsellers", "MOST CHERISHED", "Bestselling Hampers", "Beloved across Bengaluru and beyond for weddings, housewarmings, and executive gifting.", 4),
            ("occasions", "CELEBRATE EVERY CHAPTER", "Shop by Occasion", "Thoughtful curation matched to the emotion and tone of your celebration.", 5),
            ("testimonials", "CLIENT NOTES", "Kind Words from Our Patrons", "Editable client stories managed directly from the Mrida admin studio.", 6),
        ]
        for key, eye, head, sub, idx in sections:
            HomepageSection.objects.update_or_create(
                section_key=key,
                defaults={"eyebrow": eye, "heading": head, "subheading": sub, "display_order": idx, "is_visible": True},
            )

        # 11. Editable sample testimonial placeholders (clearly marked as sample placeholders for client replacement)
        if not Testimonial.objects.exists():
            Testimonial.objects.create(
                author_name="Client Testimonial Placeholder",
                author_role="Wedding Patron · Bengaluru (Sample — replace in Admin CMS)",
                occasion="Wedding Hampers",
                quote="Add your verified client review here from Admin Dashboard -> Website -> Homepage Sections. We never publish fabricated customer testimonials.",
                is_sample_placeholder=True,
                is_visible=True,
                display_order=1,
            )

        # 12. Legal & Editorial Content Pages (editable drafts for client legal review)
        legal_pages = [
            ("about", "About Mrida Living India", "Born in Bengaluru with a belief that gifting is an art form.", False, [
                {"heading": "Our Philosophy", "body": "Mrida Living India curates luxury gift hampers, hand-poured botanical candles, and bespoke celebration boxes that honour Indian craftsmanship with contemporary restraint."},
                {"heading": "Bengaluru Atelier Craft", "body": "Each hamper is composed to order in our Bengaluru studio—paired with olive-green rigid board, champagne satin ribbons, dried florals, and personalised calligraphy notes."},
                {"heading": "Bespoke Weddings & Corporate Curation", "body": "Whether you are celebrating 500 wedding guests or welcoming 40 new leadership hires, our curators guide every detail from moodboard to doorstep delivery."},
            ]),
            ("faq", "Frequently Asked Questions", "Everything you need to know about ordering, customisation, and pan-India delivery.", False, [
                {"heading": "Can I customise the contents and ribbon colour of a hamper?", "body": "Yes. Use our interactive Build Your Own Hamper studio or select gift packaging and a personalised message on any product page. For bulk branding, submit a Corporate or Wedding enquiry."},
                {"heading": "How does manual UPI payment verification work?", "body": "After placing your order, scan our official UPI QR code or tap Pay via UPI App, then submit your 12-digit UTR reference. Our team manually verifies every transfer against our bank statement before confirming dispatch."},
                {"heading": "Do you deliver outside Bengaluru?", "body": "Yes, we offer express hand-delivery across Bengaluru and insured pan-India courier delivery. Enter your 6-digit pincode on any product page or at checkout to check serviceability and timelines."},
                {"heading": "What is the minimum order quantity for corporate or wedding bulk orders?", "body": "Bespoke custom foil-logo branding generally starts at 25 hampers, while curated bulk pricing is available from 15 hampers upwards."},
            ]),
            ("privacy-policy", "Privacy Policy", "Editable legal draft — review and approve with legal counsel before commercial launch.", True, [
                {"heading": "1. Information We Collect", "body": "When you place a guest order or submit an enquiry, we collect your name, email address, phone number, delivery address, and optional payment reference details solely to fulfil your order and provide support."},
                {"heading": "2. Private Payment Evidence Storage", "body": "Uploaded UPI payment screenshots are stored privately outside public web directories and accessed only by authorised staff for payment reconciliation."},
                {"heading": "3. Data Retention & Deletion Requests", "body": "You may contact Mrida Living India at any time to request correction or anonymisation of your personal contact details subject to statutory accounting retention requirements."},
            ]),
            ("terms-and-conditions", "Terms & Conditions", "Editable legal draft — review and approve with legal counsel before commercial launch.", True, [
                {"heading": "1. Order Acceptance & Pricing", "body": "All prices are listed in Indian Rupees (INR). Orders paid via UPI are confirmed only after manual bank verification by Mrida Living India."},
                {"heading": "2. Handcrafted & Personalised Variations", "body": "Because our hampers feature small-batch artisanal goods and dried botanicals, subtle natural variations in colour and texture are inherent to the craft."},
                {"heading": "3. Governing Law", "body": "These terms are governed by the laws of India, with jurisdiction in Bengaluru, Karnataka."},
            ]),
            ("shipping-policy", "Shipping & Delivery Policy", "Editable legal draft — review and approve with legal counsel before commercial launch.", True, [
                {"heading": "1. Dispatch Timelines", "body": "Ready-to-ship hampers dispatch within 2–4 business days from Bengaluru. Customised bulk wedding and corporate orders follow the agreed production schedule."},
                {"heading": "2. Shipping Charges", "body": "Shipping charges and free-shipping thresholds are calculated automatically by delivery pincode at checkout."},
                {"heading": "3. Tracking", "body": "Once dispatched, courier tracking details are updated on your secure guest order tracking page."},
            ]),
            ("cancellation-policy", "Cancellation Policy", "Editable legal draft — review and approve with legal counsel before commercial launch.", True, [
                {"heading": "1. Standard Orders", "body": "Orders may be cancelled prior to packing and dispatch by contacting our Bengaluru concierge with your order number."},
                {"heading": "2. Personalised & Bulk Orders", "body": "Custom-monogrammed hampers and bespoke bulk orders cannot be cancelled once custom production has commenced."},
            ]),
            ("refund-and-return-policy", "Refund & Return Policy", "Editable legal draft — review and approve with legal counsel before commercial launch.", True, [
                {"heading": "1. Damaged or Incorrect Items", "body": "If an item arrives damaged in transit, please share an unboxing photo within 48 hours of delivery so we can arrange a replacement or refund."},
                {"heading": "2. Perishable & Personalised Goods", "body": "Gourmet chocolates, dry fruits, mithai, and personalised hampers are non-returnable unless damaged or defective upon arrival."},
                {"heading": "3. Manual Refund Processing", "body": "Approved refunds for UPI orders are processed via bank/UPI transfer within 5–7 business days and recorded with a transaction reference."},
            ]),
        ]
        for slug, title, subtitle, is_draft, secs in legal_pages:
            ContentPage.objects.update_or_create(
                slug=slug,
                defaults={
                    "title": title,
                    "subtitle": subtitle,
                    "sections": secs,
                    "is_draft_notice": is_draft,
                    "is_published": True,
                    "seo_title": f"{title} | Mrida Living India",
                    "seo_description": subtitle[:155],
                },
            )

        self.stdout.write(self.style.SUCCESS("Mrida Living India demonstration data seeded successfully."))
