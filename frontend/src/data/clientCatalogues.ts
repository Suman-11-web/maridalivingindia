import { formatINR, resolveMediaUrl } from '../services/api'
import type { Product } from '../types'

export interface WeddingCatalogueItem {
  key: string
  slug?: string
  title: string
  price: number
  priceDisplay: string
  image: string
  items: string[]
  description: string
  isPublishedInDb?: boolean
}

export interface CorporateCatalogueItem {
  key: string
  slug?: string
  title: string
  tagline: string
  image: string
  items: string[]
  description: string
  isPublishedInDb?: boolean
}

/**
 * Verified fallback catalogue data matching Mrida_Living_Wedding_Catalogue_Visual.pdf.
 * Published Django database records (catalogue_segment='WEDDING') always take precedence
 * over these fallback defaults so Admin Dashboard edits appear live on the storefront.
 */
export const WEDDING_CATALOGUE_ITEMS: WeddingCatalogueItem[] = [
  {
    key: 'wedding-the-bridesmaid-box',
    slug: 'the-bridesmaid-box',
    title: 'The Bridesmaid Box',
    price: 999,
    priceDisplay: '₹999',
    image: '/images/catalogues/wedding/the-bridesmaid-box.webp',
    items: [
      'Satin scrunchie',
      'Compact mirror',
      'Mini scented candle',
      'Chocolate',
      'Personalised bridesmaid note',
    ],
    description:
      'A thoughtful, photo-ready bridesmaid box customizable to match your wedding palette, monogram, or personal bridesmaid note.',
  },
  {
    key: 'wedding-welcome-essentials',
    slug: 'welcome-essentials',
    title: 'Welcome Essentials',
    price: 799,
    priceDisplay: '₹799',
    image: '/images/catalogues/wedding/welcome-essentials.webp',
    items: [
      'Travel pouch',
      'Mini personal care essentials',
      'Chocolates',
      'Snack pack',
      'Wedding welcome note',
    ],
    description:
      'Warm room-welcome hamper designed for destination and out-of-town wedding guests with optional custom welcome notes.',
  },
  {
    key: 'wedding-golden-bloom',
    slug: 'golden-bloom',
    title: 'Golden Bloom',
    price: 899,
    priceDisplay: '₹899',
    image: '/images/catalogues/wedding/golden-bloom.webp',
    items: [
      'Mrida handcrafted candle',
      'Honey bottle',
      'Premium tea sachets',
      'Gourmet cookies',
      'Personalised tag',
    ],
    description:
      'An earthy golden-toned hamper combining artisanal indulgences and botanical accents for sangeet, reception, and family gifting.',
  },
  {
    key: 'wedding-the-wedding-guest-box',
    slug: 'the-wedding-guest-box',
    title: 'The Wedding Guest Box',
    price: 499,
    priceDisplay: '₹499',
    image: '/images/catalogues/wedding/the-wedding-guest-box.webp',
    items: [
      'Mini scented candle',
      'Wedding keepsake magnet',
      'Chocolate',
      'Personalised thank-you tag',
    ],
    description:
      'A graceful return favour curated for large guest lists with flexible quantities from 10 to 500+ boxes.',
  },
  {
    key: 'wedding-the-haldi-and-mehendi-box',
    slug: 'the-haldi-and-mehendi-box',
    title: 'The Haldi & Mehendi Box',
    price: 699,
    priceDisplay: '₹699',
    image: '/images/catalogues/wedding/the-haldi-and-mehendi-box.webp',
    items: [
      'Traditional bangles',
      'Floral hair accessory',
      'Mini scented candle',
      'Chocolates',
      'Occasion-themed packaging',
    ],
    description:
      'Curated for sunlit Haldi and Mehendi ceremonies, pairing festive keepsakes with joyful floral details.',
  },
  {
    key: 'wedding-heart-and-honey',
    slug: 'heart-and-honey',
    title: 'Heart & Honey',
    price: 899,
    priceDisplay: '₹899',
    image: '/images/catalogues/wedding/heart-and-honey.webp',
    items: [
      'Mrida scented candle',
      'Honey bottle',
      'Premium chocolates',
      'Gourmet cookies',
      'Couple greeting card',
    ],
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

/**
 * Verified fallback catalogue data matching Mrida_Living_Corporate_Gifting_Collection_Updated.pdf.
 * Published Django database records (catalogue_segment='CORPORATE') always take precedence
 * over these fallback defaults. Corporate items remain strictly quotation-only (never ₹0).
 */
export const CORPORATE_CATALOGUE_ITEMS: CorporateCatalogueItem[] = [
  {
    key: 'corporate-signature-everyday-set',
    slug: 'signature-everyday-set',
    title: 'A Signature Everyday Set',
    tagline: 'Versatile welcome kits & client appreciation.',
    image: '/images/catalogues/corporate/signature-everyday-set.webp',
    items: [
      'Branded canvas tote',
      'Journal',
      'Pen',
      'Drinkware',
      'Matching key accessory',
    ],
    description:
      'A coordinated collection featuring a branded canvas tote, journal, pen, drinkware and a matching key accessory. A versatile choice for employee welcome kits, milestone gifts and client appreciation.',
  },
  {
    key: 'corporate-executive-desk-daily-ritual-set',
    slug: 'executive-desk-daily-ritual-set',
    title: 'The Executive Desk & Daily Ritual Set',
    tagline: 'Useful pieces, brought together in a polished presentation.',
    image: '/images/catalogues/corporate/executive-desk-daily-ritual-set.webp',
    items: [
      'Reusable bottle',
      'Notebook',
      'Pen',
      'Hot chocolate',
      'Refined presentation box',
    ],
    description:
      'A reusable bottle, notebook, pen and hot chocolate in a refined presentation box. A thoughtful option for onboarding, team milestones and year-end appreciation.',
  },
  {
    key: 'corporate-keepsake-glassware-set',
    slug: 'keepsake-glassware-set',
    title: 'The Keepsake Glassware Set',
    tagline: 'Ideal for premium client and leadership gifting.',
    image: '/images/catalogues/corporate/keepsake-glassware-set.webp',
    items: [
      'Decorative glassware',
      'Rich, fabric-lined keepsake case',
    ],
    description:
      'Decorative glassware presented in a rich, fabric-lined keepsake case—ideal for premium client and leadership gifting.',
  },
  {
    key: 'corporate-coffee-and-cocoa-duo',
    slug: 'coffee-and-cocoa-duo',
    title: 'The Coffee & Cocoa Duo',
    tagline: 'Warm moments, shared together.',
    image: '/images/catalogues/corporate/coffee-and-cocoa-duo.webp',
    items: [
      'Two textured ceramic mugs',
      '80 g hot chocolate pack',
      'Festive greeting card',
    ],
    description:
      'Two textured ceramic mugs paired with an 80 g hot chocolate pack and a festive greeting card. A cosy gift designed for sharing.',
  },
  {
    key: 'corporate-festive-cocoa-box',
    slug: 'festive-cocoa-box',
    title: 'The Festive Cocoa Box',
    tagline: 'Festive gifting, team celebrations & seasonal gestures.',
    image: '/images/catalogues/corporate/festive-cocoa-box.webp',
    items: [
      'Statement mug',
      'Hot chocolate',
      'Seasonal message card',
      'Festive presentation box',
    ],
    description:
      'A statement mug, hot chocolate and seasonal message, styled in a festive presentation box. Branding and greeting cards can be tailored.',
  },
  {
    key: 'corporate-honey-and-glow-hamper',
    slug: 'honey-and-glow-hamper',
    title: 'The Honey & Glow Hamper',
    tagline: 'Curated for a comforting gifting moment.',
    image: '/images/catalogues/corporate/honey-and-glow-hamper.webp',
    items: [
      'Handcrafted floral candle',
      'Honey',
      'Sweet treats',
      'Nut pouch',
    ],
    description:
      'A handcrafted floral candle, honey, sweet treats and a nut pouch—curated for a comforting gifting moment.',
  },
  {
    key: 'corporate-bloom-and-comfort-hamper',
    slug: 'bloom-and-comfort-hamper',
    title: 'The Bloom & Comfort Hamper',
    tagline: 'A softer, more personal approach to corporate gifting.',
    image: '/images/catalogues/corporate/bloom-and-comfort-hamper.webp',
    items: [
      'Decorative candle',
      'Petite vase with floral accents',
      'Honey',
      'Treats',
      'Premium gift box',
    ],
    description:
      'A decorative candle, petite vase with floral accents, honey and treats, arranged in a premium gift box.',
  },
  {
    key: 'corporate-donut-glow-hamper',
    slug: 'donut-glow-hamper',
    title: 'The Donut Glow Hamper',
    tagline: 'A distinctive keepsake gift.',
    image: '/images/catalogues/corporate/donut-glow-hamper.webp',
    items: [
      'Sculptural donut-style décor piece',
      'Floral candle',
      'Honey',
      'Treats',
    ],
    description:
      'A sculptural donut-style décor piece paired with a floral candle, honey and treats for a distinctive keepsake gift.',
  },
]

export const CORPORATE_ADDONS = ['Scented Candles', 'Snacks', 'Custom Logo Branding', 'Personalised Note Cards']

export const CORPORATE_DISCLAIMER =
  'Product combinations, colours and packaging may vary based on availability. Custom branding, quantities and pricing can be discussed based on your requirements.'

function mapProductToWeddingItem(product: Product, fallback?: WeddingCatalogueItem): WeddingCatalogueItem {
  const numericPrice = product.effective_price != null ? parseFloat(product.effective_price) : (fallback?.price ?? 0)
  const priceDisplay = product.is_quotation_only || product.effective_price == null
    ? 'Price on Request'
    : formatINR(numericPrice)
  const dbIncluded = Array.isArray(product.whats_included)
    ? product.whats_included.map((x) => String(x).trim()).filter(Boolean)
    : []

  return {
    key: product.catalogue_source_key || fallback?.key || `wedding-db-${product.id}`,
    slug: product.slug,
    title: product.title || fallback?.title || '',
    price: numericPrice,
    priceDisplay,
    image: product.primary_image ? resolveMediaUrl(product.primary_image) : (fallback?.image || '/images/hero-bg.webp'),
    items: dbIncluded.length > 0 ? dbIncluded : (fallback?.items || []),
    description: product.description || product.short_description || fallback?.description || '',
    isPublishedInDb: true,
  }
}

function mapProductToCorporateItem(product: Product, fallback?: CorporateCatalogueItem): CorporateCatalogueItem {
  const dbIncluded = Array.isArray(product.whats_included)
    ? product.whats_included.map((x) => String(x).trim()).filter(Boolean)
    : []

  return {
    key: product.catalogue_source_key || fallback?.key || `corporate-db-${product.id}`,
    slug: product.slug,
    title: product.title || fallback?.title || '',
    tagline: fallback?.tagline || 'Custom curated for teams & clients.',
    image: product.primary_image ? resolveMediaUrl(product.primary_image) : (fallback?.image || '/images/hero-bg.webp'),
    items: dbIncluded.length > 0 ? dbIncluded : (fallback?.items || []),
    description: product.description || product.short_description || fallback?.description || '',
    isPublishedInDb: true,
  }
}

/**
 * Resolve Wedding catalogue items with Django DB as the authoritative source.
 * - When `segmentManagedInDb` is true (Django DB contains Wedding catalogue records),
 *   ONLY published, non-archived DB records returned by the API are displayed so
 *   unpublished, archived, deleted, or draft products never reappear from fallback data.
 * - When `segmentManagedInDb` is false/undefined (unseeded environment), falls back to
 *   the verified PDF defaults while still preferring any matching DB records.
 */
export function mergeWeddingCatalogueItems(
  apiProducts?: Product[],
  segmentManagedInDb?: boolean
): WeddingCatalogueItem[] {
  const validWeddingProducts = (apiProducts || []).filter(
    (p) => !p.catalogue_segment || p.catalogue_segment === 'WEDDING'
  )

  if (segmentManagedInDb === true) {
    return validWeddingProducts.map((p) => {
      const fallback = WEDDING_CATALOGUE_ITEMS.find(
        (f) => (p.catalogue_source_key && p.catalogue_source_key === f.key) || (f.slug && p.slug === f.slug)
      )
      return mapProductToWeddingItem(p, fallback)
    })
  }

  if (validWeddingProducts.length === 0) return WEDDING_CATALOGUE_ITEMS

  const matchedIds = new Set<number>()
  const merged: WeddingCatalogueItem[] = WEDDING_CATALOGUE_ITEMS.map((fallback) => {
    const match = validWeddingProducts.find(
      (p) =>
        (p.catalogue_source_key && p.catalogue_source_key === fallback.key) ||
        (fallback.slug && p.slug === fallback.slug)
    )
    if (match) {
      matchedIds.add(match.id)
      return mapProductToWeddingItem(match, fallback)
    }
    return fallback
  })

  for (const extra of validWeddingProducts) {
    if (!matchedIds.has(extra.id)) {
      merged.push(mapProductToWeddingItem(extra))
    }
  }
  return merged
}

/**
 * Resolve Corporate catalogue items with Django DB as the authoritative source.
 * - When `segmentManagedInDb` is true, ONLY published, non-archived DB records returned
 *   by the API are displayed (unpublished/archived/deleted products never reappear).
 * - Corporate items remain strictly quotation-only (never ₹0).
 */
export function mergeCorporateCatalogueItems(
  apiProducts?: Product[],
  segmentManagedInDb?: boolean
): CorporateCatalogueItem[] {
  const validCorporateProducts = (apiProducts || []).filter(
    (p) => !p.catalogue_segment || p.catalogue_segment === 'CORPORATE'
  )

  if (segmentManagedInDb === true) {
    return validCorporateProducts.map((p) => {
      const fallback = CORPORATE_CATALOGUE_ITEMS.find(
        (f) => (p.catalogue_source_key && p.catalogue_source_key === f.key) || (f.slug && p.slug === f.slug)
      )
      return mapProductToCorporateItem(p, fallback)
    })
  }

  if (validCorporateProducts.length === 0) return CORPORATE_CATALOGUE_ITEMS

  const matchedIds = new Set<number>()
  const merged: CorporateCatalogueItem[] = CORPORATE_CATALOGUE_ITEMS.map((fallback) => {
    const match = validCorporateProducts.find(
      (p) =>
        (p.catalogue_source_key && p.catalogue_source_key === fallback.key) ||
        (fallback.slug && p.slug === fallback.slug)
    )
    if (match) {
      matchedIds.add(match.id)
      return mapProductToCorporateItem(match, fallback)
    }
    return fallback
  })

  for (const extra of validCorporateProducts) {
    if (!matchedIds.has(extra.id)) {
      merged.push(mapProductToCorporateItem(extra))
    }
  }
  return merged
}
