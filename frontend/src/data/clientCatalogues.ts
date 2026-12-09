export interface WeddingCatalogueItem {
  key: string
  title: string
  price: number
  priceDisplay: string
  image: string
  items: string[]
  description: string
}

export interface CorporateCatalogueItem {
  key: string
  title: string
  tagline: string
  image: string
  items: string[]
  description: string
}

export const WEDDING_CATALOGUE_ITEMS: WeddingCatalogueItem[] = [
  {
    key: 'wedding-the-bridesmaid-box',
    title: 'The Bridesmaid Box',
    price: 999,
    priceDisplay: '₹999',
    image: '/images/catalogues/wedding/the-bridesmaid-box.webp',
    items: [
      '1 Tumbler',
      '1 Satin Scrunchie',
      '1 Personalized Note',
      '1 Scented Candle',
      '1 Chocolate',
      '1 Flower Hair Clip',
    ],
    description:
      'A thoughtful bridesmaid keepsake box customizable to your wedding theme, ribbon palette, and personal couple note.',
  },
  {
    key: 'wedding-welcome-essentials',
    title: 'Welcome Essentials',
    price: 799,
    priceDisplay: '₹799',
    image: '/images/catalogues/wedding/welcome-essentials.webp',
    items: ['1 Glass Sipper', '1 Scented Candle', '1 Mini Honey Jar', '1 Chocolate'],
    description:
      'Warm room-welcome hamper designed for destination and out-of-town wedding guests with optional custom welcome tags.',
  },
  {
    key: 'wedding-golden-bloom',
    title: 'Golden Bloom',
    price: 899,
    priceDisplay: '₹899',
    image: '/images/catalogues/wedding/golden-bloom.webp',
    items: [
      '1 Scented Candle',
      '1 Honey Jar',
      '1 Pack of Dry Fruits',
      '1 Handmade Soap',
      '1 Flower Hair Clip',
    ],
    description:
      'An earthy golden-toned hamper combining artisanal indulgences and botanical accents for sangeet and reception gifting.',
  },
  {
    key: 'wedding-the-wedding-guest-box',
    title: 'The Wedding Guest Box',
    price: 499,
    priceDisplay: '₹499',
    image: '/images/catalogues/wedding/the-wedding-guest-box.webp',
    items: ['1 Candle', '1 Honey Jar', '1 Chocolate', '1 Handmade Soap'],
    description:
      'A graceful return favour curated for large guest lists with flexible quantities from 10 to 500+ boxes.',
  },
  {
    key: 'wedding-the-haldi-and-mehendi-box',
    title: 'The Haldi & Mehendi Box',
    price: 699,
    priceDisplay: '₹699',
    image: '/images/catalogues/wedding/the-haldi-and-mehendi-box.webp',
    items: [
      '1 Glass Sipper',
      '1 Scented Candle',
      '1 Pack of Dry Fruits',
      '1 Flower Hair Clip',
      '1 Chocolate',
    ],
    description:
      'Curated for sunlit Haldi and Mehendi ceremonies, pairing practical keepsakes with joyful floral details.',
  },
  {
    key: 'wedding-heart-and-honey',
    title: 'Heart & Honey',
    price: 899,
    priceDisplay: '₹899',
    image: '/images/catalogues/wedding/heart-and-honey.webp',
    items: ['1 Heart Mug', '1 Scented Candle', '1 Mini Honey Jar', '1 Chocolate'],
    description:
      'A romantic keepsake curation ideal for bridal showers, intimate celebrations, and close-family wedding favours.',
  },
]

export const WEDDING_CUSTOMIZATION_BULLETS = [
  'Choose your products',
  'Match your wedding theme',
  'Add names, initials or logos',
  'Flexible quantities (from 10 to 500+)',
  'Bulk & destination wedding orders',
]

export const CORPORATE_CATALOGUE_ITEMS: CorporateCatalogueItem[] = [
  {
    key: 'corporate-signature-everyday-set',
    title: 'Signature Everyday Set',
    tagline: 'Classic. Minimal. Timeless.',
    image: '/images/catalogues/corporate/signature-everyday-set.webp',
    items: [
      'Structured Notebook',
      'Metal Pen',
      'Vacuum Bottle',
      'Ceramic Mug',
      'Custom Box Packaging',
    ],
    description:
      'Executive desk essentials curated for employee onboarding, client gifting, and leadership welcome kits.',
  },
  {
    key: 'corporate-executive-desk-daily-ritual-set',
    title: 'Executive Desk & Daily Ritual Set',
    tagline: 'Practical elegance for everyday workdays.',
    image: '/images/catalogues/corporate/executive-desk-daily-ritual-set.webp',
    items: ['Diary', 'Sipper Bottle', 'Ceramic Mug', 'Wooden Coaster', 'Signature Packaging'],
    description:
      'Refined workday companions customizable with company monograms, custom sleeves, and personalised cards.',
  },
  {
    key: 'corporate-keepsake-glassware-set',
    title: 'Keepsake Glassware Set',
    tagline: 'Minimal, refined and effortless.',
    image: '/images/catalogues/corporate/keepsake-glassware-set.webp',
    items: ['Glass Tumbler', 'Glass Sipper', 'Coaster', 'Signature Box'],
    description:
      'Modern glassware ensemble tailored for client appreciation, offsites, and milestone recognition.',
  },
  {
    key: 'corporate-coffee-and-cocoa-duo',
    title: 'Coffee & Cocoa Duo',
    tagline: 'Warm, indulgent and universally loved.',
    image: '/images/catalogues/corporate/coffee-and-cocoa-duo.webp',
    items: ['Ceramic Mug', 'Coffee Powder', 'Ferrero Rocher', 'Ribbon-Tied Box'],
    description:
      'A universally loved pairing of artisanal coffee, fine chocolates, and a keepsake ceramic mug.',
  },
  {
    key: 'corporate-festive-cocoa-box',
    title: 'Festive Cocoa Box',
    tagline: 'Celebratory gifting with a warm, timeless feel.',
    image: '/images/catalogues/corporate/festive-cocoa-box.webp',
    items: ['Festive Ribbon Box', 'Ferrero Rocher Chocolates', 'Assorted Treats', 'Custom Branding Note'],
    description:
      'Crafted for Diwali, New Year, and festive corporate gifting with custom branding and flexible quantities.',
  },
  {
    key: 'corporate-honey-and-glow-hamper',
    title: 'Honey & Glow Hamper',
    tagline: 'A thoughtful blend of everyday wellness and warmth.',
    image: '/images/catalogues/corporate/honey-and-glow-hamper.webp',
    items: ['Scented Candle', 'Artisan Honey Jar', 'Handmade Soap', 'Curated Gift Box'],
    description:
      'A restorative wellness curation suited for employee care packages, appreciation gifts, and boutique events.',
  },
  {
    key: 'corporate-bloom-and-comfort-hamper',
    title: 'Bloom & Comfort Hamper',
    tagline: 'Warmth, comfort and understated elegance.',
    image: '/images/catalogues/corporate/bloom-and-comfort-hamper.webp',
    items: ['Ceramic Mug', 'Scented Candle', 'Floral Accent', 'Curated Gift Box'],
    description:
      'Calming desk-and-home comforts presented in signature Mrida Living packaging with bespoke brand accents.',
  },
  {
    key: 'corporate-donut-glow-hamper',
    title: 'Donut Glow Hamper',
    tagline: 'Playful elegance with an artisanal touch.',
    image: '/images/catalogues/corporate/donut-glow-hamper.webp',
    items: ['Ceramic Mug', 'Sculptural Candle', 'Artisan Treats', 'Signature Packaging'],
    description:
      'Contemporary artisanal gifting combining a ceramic mug and sculptural candle with optional snack add-ons.',
  },
]

export const CORPORATE_ADDONS = ['Scented Candles', 'Gourmet Snacks', 'Custom Logo Branding', 'Personalised Note Cards']

export const CORPORATE_DISCLAIMER =
  'Product combinations, colours and packaging may vary based on availability. Custom branding, quantities and pricing can be discussed based on your requirements.'
