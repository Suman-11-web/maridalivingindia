import fs from 'node:fs'
import path from 'node:path'

const DIST_DIR = path.resolve(process.cwd(), 'dist')
const SITE_URL = (process.env.VITE_SITE_URL || 'https://maridalivingindia.vercel.app').replace(/\/$/, '')
const DEFAULT_OG_IMAGE = `${SITE_URL}/images/hero-bg.webp`

const ORG_GRAPH = [
  {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Mrida Living India',
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/images/brand/mrida-emblem.webp`,
    description:
      'Luxury gifting and customized gift hamper atelier in Bengaluru, Karnataka, India offering wedding hampers, return gifts, corporate gifting, festive hampers, and artisanal candle collections.',
    telephone: '+91 63607 46618',
    areaServed: [
      { '@type': 'City', name: 'Bengaluru' },
      { '@type': 'State', name: 'Karnataka' },
      { '@type': 'Country', name: 'India' },
    ],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Bengaluru',
      addressRegion: 'Karnataka',
      addressCountry: 'IN',
    },
  },
  {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: 'Mrida Living India',
    url: `${SITE_URL}/`,
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/shop?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  },
]

function breadcrumb(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  }
}

const ROUTES = [
  {
    route: '/shop',
    title: 'Shop Luxury Gift Hampers & Personalized Gifts | Mrida Living India',
    description:
      'Shop customized gift hampers, wedding return gifts, corporate gifting boxes, festive gift hampers, and artisanal soy candles by Mrida Living India in Bengaluru with pan-India delivery.',
    h1: 'Shop Curated Luxury Gift Hampers',
    intro:
      'Browse handcrafted gift hampers curated in Bengaluru by Mrida Living India — wedding hampers, bridesmaid boxes, corporate gifts, festive hampers, and artisanal soy candles delivered across India.',
    image: DEFAULT_OG_IMAGE,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: 'Shop Luxury Gift Hampers & Personalized Gifts', url: `${SITE_URL}/shop` },
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Shop', path: '/shop' },
        ]),
      ],
    },
  },
  {
    route: '/wedding-gifting',
    title: 'Wedding Hampers & Wedding Return Gifts Bengaluru | Mrida Living India',
    description:
      'Curated wedding gift hampers, bridesmaid boxes, guest welcome essentials, Haldi & Mehendi favours, and customized wedding return gifts in Bengaluru with pan-India delivery by Mrida Living India.',
    h1: 'Heirloom Wedding Hampers & Return Gifts',
    intro:
      'Bespoke wedding hampers, bridesmaid boxes, Haldi & Mehendi favours, and guest welcome hampers crafted in Bengaluru for celebrations across India.',
    image: `${SITE_URL}/images/catalogues/wedding/the-bridesmaid-box.webp`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Wedding Gifting', path: '/wedding-gifting' },
        ]),
      ],
    },
  },
  {
    route: '/corporate-gifting',
    title: 'Corporate Gifting Bengaluru & Customized Corporate Gifts India | Mrida Living India',
    description:
      'Luxury corporate gifting in Bengaluru and across India by Mrida Living India. Custom-branded employee onboarding kits, client appreciation hampers, and bulk festive corporate gift boxes.',
    h1: 'Corporate Gifting Collection — Bengaluru & Pan-India',
    intro:
      'Custom-branded corporate gift hampers, employee onboarding kits, client appreciation boxes, and festive bulk gifting tailored to your company.',
    image: `${SITE_URL}/images/catalogues/corporate/corporate-collection-hero.webp`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Service',
          name: 'Corporate Gifting & Customized Corporate Gift Hampers',
          provider: { '@id': `${SITE_URL}/#organization` },
          areaServed: ['Bengaluru', 'Karnataka', 'India'],
          serviceType: 'Corporate Gifting Solutions',
        },
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Corporate Gifting', path: '/corporate-gifting' },
        ]),
      ],
    },
  },
  {
    route: '/build-your-hamper',
    title: 'Build Your Own Customized Gift Hamper | Mrida Living India',
    description:
      'Design a customized gift hamper online with Mrida Living India in Bengaluru. Choose your keepsake box, artisanal candles, gourmet treats, ribbon palette, and personalized gift note.',
    h1: 'Build Your Own Customized Gift Hamper',
    intro:
      'Personalize every detail of your luxury gift hamper — select your occasion, rigid keepsake box, artisanal items, satin ribbon, and handwritten message card.',
    image: `${SITE_URL}/images/build-your-own-hamper.webp`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Build Your Own Hamper', path: '/build-your-hamper' },
        ]),
      ],
    },
  },
  {
    route: '/about',
    title: 'About Mrida Living India | Luxury Gifting Atelier in Bengaluru',
    description:
      'Discover Mrida Living India — luxury gifting studio in Bengaluru crafting bespoke wedding hampers, bridesmaid boxes, festive hampers, and corporate gifting delivered across India.',
    h1: 'About Mrida Living India',
    intro:
      'Rooted in Indian craftsmanship and botanical elegance, Mrida Living India curates keepsake luxury gift hampers in Bengaluru for weddings, corporate milestones, and celebrations across India.',
    image: `${SITE_URL}/images/build-your-own-hamper.webp`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...ORG_GRAPH,
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'About Us', path: '/about' },
        ]),
      ],
    },
  },
  {
    route: '/contact',
    title: 'Contact Mrida Living India | Gift Hampers Studio Bengaluru',
    description:
      'Contact Mrida Living India in Bengaluru, Karnataka for customized gift hampers, corporate gifting quotes, wedding return gifts, and pan-India delivery enquiries. Call or WhatsApp +91 63607 46618.',
    h1: 'Contact Mrida Living India — Bengaluru Studio',
    intro:
      'Reach our Bengaluru gifting concierge on +91 63607 46618 (Mon – Sat, 10:00 AM – 7:00 PM IST) for custom hampers, wedding return gifts, and corporate bulk quotations.',
    image: DEFAULT_OG_IMAGE,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'ContactPage', name: 'Contact Mrida Living India', url: `${SITE_URL}/contact` },
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Contact Us', path: '/contact' },
        ]),
      ],
    },
  },
  {
    route: '/faq',
    title: 'Frequently Asked Questions | Mrida Living India',
    description:
      'Answers to common questions about customized gift hampers, bulk wedding and corporate orders, pan-India delivery timelines, and UPI payment verification at Mrida Living India.',
    h1: 'Frequently Asked Questions',
    intro:
      'Find answers on customisation lead times, Bengaluru & pan-India delivery, and bulk corporate or wedding gift orders.',
    image: DEFAULT_OG_IMAGE,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'FAQ', path: '/faq' },
        ]),
      ],
    },
  },
  {
    route: '/category/wedding-hampers',
    title: 'Wedding Hampers | Luxury Wedding Gift Boxes Bengaluru | Mrida Living India',
    description:
      'Shop luxury wedding gift hampers, trousseau boxes, and celebration hampers curated in Bengaluru by Mrida Living India with pan-India delivery.',
    h1: 'Wedding Hampers',
    intro: 'Curated luxury wedding gift hampers and trousseau keepsake boxes crafted in Bengaluru.',
    image: `${SITE_URL}/images/wedding-hampers.webp`,
  },
  {
    route: '/category/bridesmaid-hampers',
    title: 'Bridesmaid Hampers & Proposal Gift Boxes | Mrida Living India',
    description:
      'Thoughtful bridesmaid proposal boxes and customized wedding hampers by Mrida Living India in Bengaluru with pan-India shipping.',
    h1: 'Bridesmaid Hampers',
    intro: 'Personalized bridesmaid gift boxes with keepsakes, artisanal candles, and custom cards.',
    image: `${SITE_URL}/images/bridesmaid-hampers.webp`,
  },
  {
    route: '/category/corporate-gifting',
    title: 'Corporate Gift Hampers & Executive Boxes Bengaluru | Mrida Living India',
    description:
      'Explore customized corporate gift hampers, employee welcome kits, and client appreciation boxes in Bengaluru and across India.',
    h1: 'Corporate Gifting',
    intro: 'Executive corporate gift boxes with custom branding and pan-India dispatch.',
    image: `${SITE_URL}/images/corporate-gifting.webp`,
  },
  {
    route: '/category/candle-collections',
    title: 'Artisanal Candle Collections & Scented Gift Sets | Mrida Living India',
    description:
      'Hand-poured artisanal scented candles and luxury candle gift sets curated in Bengaluru by Mrida Living India.',
    h1: 'Candles Collection',
    intro: 'Botanical soy candles and artisanal fragrance gift boxes handcrafted for gifting.',
    image: `${SITE_URL}/images/candles-collection.webp`,
  },
  {
    route: '/category/return-gifts',
    title: 'Wedding Return Gifts & Celebration Favours Bengaluru | Mrida Living India',
    description:
      'Elegant wedding return gifts, housewarming favours, and customized celebration return gift hampers in Bengaluru by Mrida Living India.',
    h1: 'Return Gifts',
    intro: 'Refined wedding return gifts and milestone favours crafted to delight every guest.',
    image: `${SITE_URL}/images/return-gifts.webp`,
  },
  {
    route: '/category/festive-hampers',
    title: 'Festive Gift Hampers & Diwali Hampers India | Mrida Living India',
    description:
      'Luxury Diwali and festive gift hampers with artisanal candles, gourmet treats, and keepsake boxes delivered in Bengaluru and across India.',
    h1: 'Festive Gift Hampers',
    intro: 'Seasonal and Diwali luxury gift hampers curated for family, friends, and corporate teams.',
    image: DEFAULT_OG_IMAGE,
  },
  {
    route: '/legal/shipping-policy',
    title: 'Shipping & Delivery Policy | Mrida Living India',
    description: 'Dispatch timelines and Bengaluru & pan-India delivery estimates for Mrida Living India gift hampers.',
    h1: 'Shipping & Delivery Policy',
    intro: 'Bengaluru deliveries typically arrive within 1–2 business days; major metros within 3–5 business days; rest of India within 4–7 business days.',
    image: DEFAULT_OG_IMAGE,
  },
  {
    route: '/legal/cancellation-policy',
    title: 'Cancellation Policy | Mrida Living India',
    description: 'Order cancellation guidelines for curated and customized gift hampers from Mrida Living India.',
    h1: 'Cancellation Policy',
    intro: 'Review cancellation terms for standard curated hampers and custom personalized gift boxes.',
    image: DEFAULT_OG_IMAGE,
  },
  {
    route: '/legal/refund-and-return-policy',
    title: 'Refund & Return Policy | Mrida Living India',
    description: 'Damaged item replacement and UPI refund processing policy at Mrida Living India.',
    h1: 'Refund & Return Policy',
    intro: 'Report damaged or incorrect items within 48 hours of delivery for prompt replacement or refund.',
    image: DEFAULT_OG_IMAGE,
  },
  {
    route: '/legal/privacy-policy',
    title: 'Privacy Policy | Mrida Living India',
    description: 'How Mrida Living India protects customer contact, delivery, and order information.',
    h1: 'Privacy Policy',
    intro: 'We collect only the contact and delivery details needed to craft, dispatch, and support your order.',
    image: DEFAULT_OG_IMAGE,
  },
  {
    route: '/legal/terms-and-conditions',
    title: 'Terms & Conditions | Mrida Living India',
    description: 'Terms and conditions for ordering curated and customized gift hampers from Mrida Living India.',
    h1: 'Terms & Conditions',
    intro: 'Guidelines for INR pricing, custom creations, and pan-India gifting orders.',
    image: DEFAULT_OG_IMAGE,
  },
]

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function buildHeadTags({ title, description, canonical, image, jsonLd }) {
  const safeTitle = escapeHtml(title)
  const safeDesc = escapeHtml(description)
  const safeUrl = escapeHtml(canonical)
  const safeImg = escapeHtml(image || DEFAULT_OG_IMAGE)
  const jsonLdScript = jsonLd
    ? `\n    <script id="mrida-prerender-jsonld" type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : ''
  return [
    `    <title>${safeTitle}</title>`,
    `    <meta name="description" content="${safeDesc}" />`,
    `    <meta name="robots" content="index, follow" />`,
    `    <link rel="canonical" href="${safeUrl}" />`,
    `    <meta property="og:site_name" content="Mrida Living India" />`,
    `    <meta property="og:locale" content="en_IN" />`,
    `    <meta property="og:type" content="website" />`,
    `    <meta property="og:url" content="${safeUrl}" />`,
    `    <meta property="og:title" content="${safeTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    `    <meta property="og:image" content="${safeImg}" />`,
    `    <meta name="twitter:card" content="summary_large_image" />`,
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <meta name="twitter:image" content="${safeImg}" />${jsonLdScript}`,
  ].join('\n')
}

function renderStaticHtml(baseHtml, routeConfig) {
  const canonical = `${SITE_URL}${routeConfig.route}`
  const jsonLd =
    routeConfig.jsonLd || {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: routeConfig.h1, url: canonical },
        breadcrumb([
          { name: 'Home', path: '/' },
          { name: routeConfig.h1, path: routeConfig.route },
        ]),
      ],
    }

  // Strip existing SEO tags from baseHtml before injecting route-specific tags
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="(description|robots|twitter:[^"]+)"[^>]*\/?>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*\/?>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*\/?>\s*/gi, '')
    .replace(/<script[^>]*id="mrida-(base|prerender)-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi, '')

  const tags = buildHeadTags({
    title: routeConfig.title,
    description: routeConfig.description,
    canonical,
    image: routeConfig.image,
    jsonLd,
  })
  html = html.replace('</head>', `${tags}\n  </head>`)

  const fallbackBody = `<div id="root"><main style="font-family:Georgia,serif;max-width:960px;margin:0 auto;padding:32px 20px;color:#29251f;"><h1>${escapeHtml(routeConfig.h1)}</h1><p>${escapeHtml(routeConfig.intro)}</p><nav aria-label="Site links"><ul><li><a href="/">Home</a></li><li><a href="/shop">Shop Gift Hampers</a></li><li><a href="/wedding-gifting">Wedding Gifting</a></li><li><a href="/corporate-gifting">Corporate Gifting</a></li><li><a href="/build-your-hamper">Build Your Own Hamper</a></li><li><a href="/about">About</a></li><li><a href="/contact">Contact</a></li></ul></nav></main></div>`
  html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, fallbackBody)

  return html
}

function main() {
  const indexPath = path.join(DIST_DIR, 'index.html')
  if (!fs.existsSync(indexPath)) {
    throw new Error(`dist/index.html not found at ${indexPath}. Run vite build first.`)
  }
  const baseHtml = fs.readFileSync(indexPath, 'utf-8')

  // Also enrich root dist/index.html with full homepage SEO tags, JSON-LD, and crawlable content
  const homeHtml = renderStaticHtml(baseHtml, {
    route: '/',
    title: 'Mrida Living India | Premium Gift Hampers & Customized Corporate Gifting in Bengaluru',
    description:
      'Discover luxury gift hampers, customized corporate gifting, wedding return gifts, festive hampers, and Build Your Own Hamper by Mrida Living India in Bengaluru with pan-India delivery.',
    h1: 'Mrida Living India — Premium Gift Hampers & Customized Gifting in Bengaluru',
    intro:
      'Luxury gifting atelier based in Bengaluru, Karnataka, India. Explore curated wedding hampers, bridesmaid gift boxes, customized corporate gifting, wedding return gifts, festive gift hampers, artisanal candle collections, and our Build Your Own Hamper studio with pan-India delivery.',
    image: DEFAULT_OG_IMAGE,
    jsonLd: { '@context': 'https://schema.org', '@graph': ORG_GRAPH },
  })
  fs.writeFileSync(indexPath, homeHtml, 'utf-8')

  let count = 1
  for (const cfg of ROUTES) {
    const relDir = cfg.route.replace(/^\//, '')
    const targetDir = path.join(DIST_DIR, relDir)
    fs.mkdirSync(targetDir, { recursive: true })
    const outHtml = renderStaticHtml(baseHtml, cfg)
    fs.writeFileSync(path.join(targetDir, 'index.html'), outHtml, 'utf-8')
    count += 1
  }

  console.log(`[prerender-seo] Generated ${count} SEO-ready static HTML entrypoints in dist/`)
}

main()
