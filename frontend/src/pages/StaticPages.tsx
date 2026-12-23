import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Sparkles,
} from 'lucide-react'
import { apiRequest } from '../services/api'
import { LuxuryGoldAccordion } from '../components/EpicLuxuryUI'
import { buildBreadcrumbJsonLd, SITE_URL, usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'

interface ContentSection {
  heading: string
  body: string
}

interface ContentPageData {
  slug: string
  title: string
  subtitle?: string
  seo_title?: string
  seo_description?: string
  is_draft_notice?: boolean
  sections: ContentSection[]
}

const FALLBACK_PAGES: Record<string, ContentPageData> = {
  about: {
    slug: 'about',
    title: 'Our Story & Craftsmanship',
    subtitle:
      'Rooted in Indian craftsmanship and botanical elegance — crafting keepsake luxury hampers for life’s most cherished celebrations.',
    seo_title: 'About Us',
    seo_description:
      'Discover Mrida Living India — luxury gifting atelier crafting bespoke wedding, bridesmaid, festive, and corporate hampers delivered across India.',
    sections: [
      {
        heading: 'Born from Thoughtful Gifting',
        body: 'Mrida Living India was founded with a simple belief: a gift should feel deeply personal long after the ribbon is untied. Every hamper is thoughtfully curated with artisanal scents, handcrafted keepsakes, gourmet treats, and custom calligraphy stationery that honours both giver and recipient.',
      },
      {
        heading: 'Crafted by Hand, Personalised for You',
        body: 'From intimate wedding favours and bridesmaid proposals to bespoke corporate milestones, our studio pairs timeless linen-textured rigid boxes, champagne satin ribbons, and botanical florals with custom monograms and heartfelt message cards.',
      },
      {
        heading: 'Pan-India Care & Concierge Support',
        body: 'Each order is assembled fresh to order, cushioned in protective transit packaging, and dispatched across India with live tracking and dedicated WhatsApp concierge support.',
      },
    ],
  },
  faq: {
    slug: 'faq',
    title: 'Frequently Asked Questions',
    subtitle: 'Everything you need to know about customisation, delivery timelines, and bulk gifting.',
    sections: [
      {
        heading: 'How far in advance should I place a wedding or bulk corporate order?',
        body: 'For curated storefront hampers, we dispatch within 24–48 business hours. For custom-branded corporate boxes or personalised wedding favours (25+ pieces), we recommend reaching out 10–14 days before your celebration.',
      },
      {
        heading: 'Do you deliver across India?',
        body: 'Yes — we deliver pan-India via trusted courier partners, with complimentary shipping on qualifying orders.',
      },
      {
        heading: 'How does manual UPI payment verification work?',
        body: 'After placing your order, simply scan our official UPI QR code using GPay, PhonePe, or Paytm and submit your 12-digit UTR reference. Our team verifies receipt directly against our bank statement before dispatching your hamper.',
      },
    ],
  },
  'terms-and-conditions': {
    slug: 'terms-and-conditions',
    title: 'Terms & Conditions',
    subtitle: 'Clear guidelines for ordering from Mrida Living India.',
    sections: [
      {
        heading: 'Orders & Pricing',
        body: 'All prices are listed in Indian Rupees (INR). Final totals, shipping charges, and promotional discounts are calculated and verified on our server at checkout.',
      },
      {
        heading: 'Custom & Personalised Creations',
        body: 'Personalised gift cards, monogrammed favours, and bespoke hampers are handcrafted to your specifications and cannot be cancelled once production begins.',
      },
    ],
  },
  'shipping-policy': {
    slug: 'shipping-policy',
    title: 'Shipping & Delivery Policy',
    subtitle: 'Careful studio packing and reliable pan-India dispatch.',
    sections: [
      {
        heading: 'Dispatch Timelines',
        body: 'Standard curated hampers dispatch within 1–2 business days after payment confirmation. Bulk and custom orders follow the schedule shared by our concierge team.',
      },
      {
        heading: 'Delivery Estimates',
        body: 'Bengaluru deliveries typically arrive within 1–2 business days; major Indian metros within 3–5 business days; and rest of India within 4–7 business days.',
      },
    ],
  },
  'refund-and-return-policy': {
    slug: 'refund-and-return-policy',
    title: 'Refund & Return Policy',
    subtitle: 'Our commitment to safe arrival and fair resolutions.',
    sections: [
      {
        heading: 'Damaged or Incorrect Items',
        body: 'If your hamper arrives damaged in transit or with an incorrect item, please share an unboxing photo or video on WhatsApp (+91 63607 46618) within 48 hours of delivery for a prompt replacement or refund.',
      },
      {
        heading: 'Refund Processing',
        body: 'Approved refunds for verified UPI orders are processed directly back to your original UPI ID or bank account within 5–7 business days.',
      },
    ],
  },
  'privacy-policy': {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    subtitle: 'How we protect your contact and delivery information.',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the name, contact details, delivery address, and gift notes required to craft, dispatch, and support your order.',
      },
      {
        heading: 'Payment Security',
        body: 'Mrida Living India never asks for your UPI PIN, bank password, or OTP. Payment screenshots and order access links are kept private and accessible only to authorised staff.',
      },
    ],
  },
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] as const },
  }),
}

export function ContentPageView({ forcedSlug }: { forcedSlug?: string }) {
  const { slug: paramSlug } = useParams()
  const slug = forcedSlug || paramSlug || 'about'
  const { data: cmsPage, isLoading } = useQuery<ContentPageData | null>({
    queryKey: ['content-page', slug],
    queryFn: async () => {
      try {
        return await apiRequest(`/pages/${slug}/`)
      } catch {
        return null
      }
    },
    retry: false,
  })

  const page = cmsPage || FALLBACK_PAGES[slug] || null
  const pagePath = forcedSlug ? `/${forcedSlug}` : `/legal/${slug}`
  const faqSchema = slug === 'faq' && page?.sections?.length
    ? {
        '@type': 'FAQPage',
        mainEntity: page.sections.map((sec) => ({
          '@type': 'Question',
          name: sec.heading,
          acceptedAnswer: { '@type': 'Answer', text: sec.body },
        })),
      }
    : null

  usePageSEO(
    !page && !isLoading ? 'Page Not Found' : page?.seo_title || page?.title,
    page?.seo_description ||
      page?.subtitle ||
      (page ? `${page.title} — Mrida Living India, luxury gift hampers studio in Bengaluru, Karnataka, India.` : undefined),
    {
      noIndex: Boolean(!page && !isLoading),
      canonicalPath: pagePath,
      ogImage: slug === 'about' ? '/images/build-your-own-hamper.webp' : undefined,
      jsonLd: page
        ? {
            '@context': 'https://schema.org',
            '@graph': [
              ...(faqSchema ? [faqSchema] : []),
              buildBreadcrumbJsonLd([
                { name: 'Home', path: '/' },
                { name: page.title, path: pagePath },
              ]),
            ],
          }
        : null,
    }
  )

  if (isLoading && !FALLBACK_PAGES[slug]) {
    return (
      <div className="luxury-container py-20 max-w-4xl space-y-6">
        <div className="h-10 w-64 bg-white/80 rounded-2xl animate-pulse" />
        <div className="h-64 bg-white/80 rounded-3xl animate-pulse" />
      </div>
    )
  }
  if (!page) return <NotFoundPage />

  return (
    <div className="relative overflow-hidden">
      <section className="bg-gradient-to-b from-[#F5EFE2] via-[#FAF6ED] to-[#FAF6ED] border-b border-[#E8DFCE] py-14 sm:py-18">
        <div className="luxury-container max-w-4xl text-center">
          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" /> Mrida Living India
          </motion.p>
          <motion.h1
            initial="hidden"
            animate="visible"
            custom={1}
            variants={fadeUp}
            className="font-serif-luxury text-4xl sm:text-5xl lg:text-6xl text-[#252E17] mt-2 leading-tight"
          >
            {page.title}
          </motion.h1>
          {page.subtitle && (
            <motion.p
              initial="hidden"
              animate="visible"
              custom={2}
              variants={fadeUp}
              className="mt-4 text-sm sm:text-base text-[#6B645A] max-w-2xl mx-auto leading-relaxed"
            >
              {page.subtitle}
            </motion.p>
          )}
          {page.is_draft_notice && (
            <div className="mt-6 p-4 rounded-2xl bg-white/85 border border-[#C6A46B]/50 text-xs text-[#252E17] text-left">
              <strong>Editable Legal Draft:</strong> Administrators can customise this policy directly in Admin Studio → Website → Legal Pages before commercial launch.
            </div>
          )}
        </div>
      </section>

      <div className="luxury-container py-12 sm:py-16 max-w-4xl">
        {slug === 'about' && (
          <>
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-3xl border border-[#E8DFCE] shadow-[0_20px_50px_rgba(37,46,23,0.08)] mb-10"
            >
              <img
                src="/images/build-your-own-hamper.webp"
                alt="Mrida Living India Luxury Gifting Atelier"
                className="w-full aspect-[16/9] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#252E17]/50 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-center justify-between gap-2 text-[#FAF6ED]">
                <span className="text-[11px] uppercase tracking-[0.24em]">Your Vision, Beautifully Curated.</span>
                <span className="text-xs bg-white/15 backdrop-blur-md px-3.5 py-1 rounded-full border border-white/25">
                  Handcrafted · Customised · Pan-India
                </span>
              </div>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
              {[
                { icon: Heart, title: 'Artisanal Curation', desc: 'Handpicked keepsakes, botanical candles & gourmet treats.' },
                { icon: Sparkles, title: 'Bespoke Touch', desc: 'Custom names, ribbons, monograms & printed gift notes.' },
                { icon: Award, title: 'Luxury Finish', desc: 'Signature ivory-olive boxes packed safely for pan-India delivery.' },
              ].map((pillar, idx) => (
                <motion.div
                  key={pillar.title}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  custom={idx}
                  variants={fadeUp}
                  className="bg-white/90 border border-[#E8DFCE] rounded-2xl p-5 shadow-[0_8px_24px_rgba(37,46,23,0.04)]"
                >
                  <div className="w-10 h-10 rounded-full bg-[#FAF6ED] border border-[#C6A46B]/40 flex items-center justify-center text-[#39451F] mb-3">
                    <pillar.icon className="w-4 h-4 text-[#C6A46B]" />
                  </div>
                  <h3 className="font-serif-luxury text-xl text-[#252E17]">{pillar.title}</h3>
                  <p className="text-xs text-[#6B645A] mt-1 leading-relaxed">{pillar.desc}</p>
                </motion.div>
              ))}
            </div>
          </>
        )}

        {slug === 'faq' ? (
          <LuxuryGoldAccordion items={page.sections || []} defaultOpenIndex={0} />
        ) : (
          <div className="space-y-5">
            {(page.sections || []).map((sec: ContentSection, i: number) => (
              <motion.section
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: '-40px' }}
                custom={i}
                variants={fadeUp}
                className="bg-white/95 border border-[#E8DFCE] rounded-2xl p-6 sm:p-8 shadow-[0_10px_30px_rgba(37,46,23,0.04)] hover:border-[#C6A46B]/50 transition-colors"
              >
                <h2 className="font-serif-luxury text-2xl sm:text-3xl text-[#252E17]">{sec.heading}</h2>
                <p className="mt-3 text-sm text-[#5A534A] leading-relaxed whitespace-pre-line">{sec.body}</p>
              </motion.section>
            ))}
          </div>
        )}

        {slug === 'about' && (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mt-12 rounded-3xl bg-[#252E17] text-[#FAF6ED] p-8 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.25em] text-[#C6A46B]">Ready to Curate?</p>
              <h2 className="font-serif-luxury text-3xl mt-1">Explore Our Signature Collections</h2>
              <p className="text-xs text-[#E8DFCE]/80 mt-1.5">Or design a bespoke hamper tailored to your celebration.</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/shop"
                className="rounded-full bg-[#C6A46B] text-[#252E17] hover:bg-[#D5B57E] px-6 py-3 text-xs font-semibold uppercase tracking-widest inline-flex items-center gap-2 transition"
              >
                Shop Now <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/build-your-hamper"
                className="rounded-full border border-[#FAF6ED]/35 text-[#FAF6ED] hover:bg-white/10 px-6 py-3 text-xs uppercase tracking-widest transition"
              >
                Build a Hamper
              </Link>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

export function ContactPage() {
  usePageSEO(
    'Contact Mrida Living India | Gift Hampers Studio Bengaluru',
    'Contact Mrida Living India in Bengaluru, Karnataka for customized gift hampers, corporate gifting quotes, wedding return gifts, and pan-India delivery enquiries. Call or WhatsApp +91 63607 46618.',
    {
      canonicalPath: '/contact',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'ContactPage',
            name: 'Contact Mrida Living India',
            url: `${SITE_URL}/contact`,
          },
          buildBreadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Contact Us', path: '/contact' },
          ]),
        ],
      },
    }
  )
  const { data: siteData } = useSiteSettings()
  const s = siteData?.settings
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', subject: '', message: '' })
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const displayPhone = s?.contact_phone && !s.contact_phone.includes('98450') ? s.contact_phone : '+91 63607 46618'
  const waDigits = (s?.whatsapp_number && !s.whatsapp_number.includes('98450') ? s.whatsapp_number : '916360746618').replace(/\D/g, '')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSending(true)
    try {
      await apiRequest('/contact/', { method: 'POST', body: JSON.stringify(form) })
      setSent(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <section className="bg-gradient-to-b from-[#F5EFE2] via-[#FAF6ED] to-[#FAF6ED] border-b border-[#E8DFCE] py-14">
        <div className="luxury-container text-center max-w-2xl">
          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            className="text-[11px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold"
          >
            Gifting Concierge
          </motion.p>
          <motion.h1
            initial="hidden"
            animate="visible"
            custom={1}
            variants={fadeUp}
            className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-2"
          >
            Get in Touch
          </motion.h1>
          <motion.p
            initial="hidden"
            animate="visible"
            custom={2}
            variants={fadeUp}
            className="mt-3 text-sm text-[#6B645A] leading-relaxed"
          >
            Have a question about custom hampers, wedding timelines, bulk corporate gifting, or an active order? Write to us or connect directly on WhatsApp.
          </motion.p>
        </div>
      </section>

      <div className="luxury-container py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          {[
            {
              icon: MessageCircle,
              label: 'Instant WhatsApp Concierge',
              value: '+91 63607 46618',
              sub: 'Fastest replies for customisation & bulk quotes',
              href: `https://wa.me/${waDigits}`,
              highlight: true,
            },
            {
              icon: Phone,
              label: 'Studio Phone',
              value: displayPhone,
              sub: 'Mon – Sat · 10:00 AM – 7:00 PM IST',
              href: `tel:${displayPhone.replace(/\s+/g, '')}`,
            },
            ...(s?.contact_email
              ? [
                  {
                    icon: Mail,
                    label: 'Email Desk',
                    value: s.contact_email,
                    sub: 'For corporate proposals & formal enquiries',
                    href: `mailto:${s.contact_email}`,
                  },
                ]
              : []),
            {
              icon: MapPin,
              label: 'Bengaluru Atelier',
              value: s?.studio_address || 'Bengaluru, Karnataka, India',
              sub: 'Studio consultations available by appointment',
            },
          ].map((card, i) => {
            const Inner = (
              <motion.div
                initial="hidden"
                animate="visible"
                custom={i}
                variants={fadeUp}
                whileHover={{ y: -2 }}
                className={`p-5 rounded-2xl border transition-all flex items-start gap-4 ${
                  card.highlight
                    ? 'bg-[#252E17] text-[#FAF6ED] border-[#252E17] shadow-[0_14px_34px_rgba(37,46,23,0.16)]'
                    : 'bg-white border-[#E8DFCE] text-[#252E17] shadow-[0_8px_24px_rgba(37,46,23,0.04)] hover:border-[#C6A46B]/60'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                    card.highlight ? 'bg-[#C6A46B]/20 text-[#C6A46B]' : 'bg-[#FAF6ED] border border-[#E8DFCE] text-[#C6A46B]'
                  }`}
                >
                  <card.icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className={`text-[10px] uppercase tracking-[0.22em] ${card.highlight ? 'text-[#C6A46B]' : 'text-[#929D79]'}`}>
                    {card.label}
                  </p>
                  <p className="font-serif-luxury text-xl mt-0.5 break-words">{card.value}</p>
                  <p className={`text-xs mt-0.5 ${card.highlight ? 'text-[#E8DFCE]/80' : 'text-[#6B645A]'}`}>{card.sub}</p>
                </div>
              </motion.div>
            )
            return card.href ? (
              <a key={card.label} href={card.href} target={card.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="block">
                {Inner}
              </a>
            ) : (
              <div key={card.label}>{Inner}</div>
            )
          })}

          <div className="p-4 rounded-2xl bg-[#F5EFE2] border border-[#E8DFCE] flex items-center gap-3 text-xs text-[#5A534A]">
            <Clock className="w-4 h-4 text-[#C6A46B] shrink-0" />
            <span>Average response time under 2 hours during studio hours.</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 bg-white border border-[#E8DFCE] rounded-3xl p-6 sm:p-10 shadow-[0_18px_48px_rgba(37,46,23,0.06)]"
        >
          {sent ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-12 space-y-3"
            >
              <div className="w-14 h-14 rounded-full bg-[#39451F]/10 text-[#39451F] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="font-serif-luxury text-3xl text-[#252E17]">Message Sent</h2>
              <p className="text-sm text-[#6B645A] max-w-md mx-auto">
                Thank you for reaching out. Our concierge team has received your note and will respond shortly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false)
                  setForm({ full_name: '', email: '', phone: '', subject: '', message: '' })
                }}
                className="mt-4 rounded-full border border-[#39451F] text-[#39451F] px-6 py-2.5 text-xs uppercase tracking-widest hover:bg-[#39451F] hover:text-[#FAF6ED] transition"
              >
                Send Another Note
              </button>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#C6A46B]">Write to Us</p>
                <h2 className="font-serif-luxury text-3xl text-[#252E17] mt-0.5">Send a Concierge Enquiry</h2>
              </div>
              {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-[#6B645A] mb-1.5">Full Name *</label>
                <input
                  required
                  placeholder="Full Name *"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-[#6B645A] mb-1.5">Email *</label>
                  <input
                    required
                    type="email"
                    placeholder="Email *"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-[#6B645A] mb-1.5">Phone / WhatsApp</label>
                  <input
                    placeholder="Phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-[#6B645A] mb-1.5">Subject *</label>
                <input
                  required
                  placeholder="Subject *"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-[#6B645A] mb-1.5">Message *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Your Message *"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                />
              </div>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                disabled={sending}
                className="btn-olive rounded-full px-8 py-3.5 text-xs uppercase tracking-[0.2em] inline-flex items-center gap-2 shadow-md disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {sending ? 'Sending...' : 'Send Message'}
              </motion.button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  usePageSEO(
    'Page Not Found',
    'The page you are looking for could not be found on Mrida Living India.',
    { noIndex: true }
  )
  return (
    <div className="luxury-container py-24 text-center">
      <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">404</p>
      <h1 className="font-serif-luxury text-5xl text-[#252E17] mt-2">Page Not Found</h1>
      <p className="text-sm text-[#6B645A] mt-3">The creation or page you’re looking for may have moved.</p>
      <Link to="/" className="mt-7 inline-block btn-olive rounded-full px-8 py-3.5 text-xs uppercase tracking-[0.2em]">
        Return Home
      </Link>
    </div>
  )
}
