import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  ChevronDown,
  Gift,
  Leaf,
  Package,
  Sparkles,
  Truck,
  X,
} from 'lucide-react'
import { apiRequest, formatINR, resolveMediaUrl } from '../services/api'
import type { Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { buildOrganizationGraph, usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'
import { useCartStore } from '../stores/cartStore'
import { useToastStore } from '../components/ToastContainer'

const BUDGET_TIERS = [
  { label: 'Under ₹1,500', min: '', max: '1500' },
  { label: '₹1,500 – ₹3,000', min: '1500', max: '3000' },
  { label: '₹3,000 – ₹5,000', min: '3000', max: '5000' },
  { label: 'Luxury ₹5,000+', min: '5000', max: '' },
]

const COLLECTIONS = [
  { name: 'Wedding Hampers', path: '/category/wedding-hampers', img: '/images/wedding-hampers.webp', tag: 'Trousseau' },
  { name: 'Bridesmaid Hampers', path: '/category/bridesmaid-hampers', img: '/images/bridesmaid-hampers.webp', tag: 'Bridal Tribe' },
  { name: 'Corporate Gifting', path: '/category/corporate-gifting', img: '/images/corporate-gifting.webp', tag: 'Executive' },
  { name: 'Candles Collection', path: '/category/candle-collections', img: '/images/candles-collection.webp', tag: 'Artisanal' },
  { name: 'Return Gifts', path: '/category/return-gifts', img: '/images/return-gifts.webp', tag: 'Favours' },
  { name: 'Build Your Own Hamper', path: '/build-your-hamper', img: '/images/build-your-own-hamper.webp', tag: 'Bespoke' },
]

const EASE_LUXURY: [number, number, number, number] = [0.22, 1, 0.36, 1]

export function HomePage() {
  const { data: siteData } = useSiteSettings()
  const siteSettings = siteData?.settings
  usePageSEO(
    siteSettings?.default_seo_title ||
      'Mrida Living India | Premium Gift Hampers & Customized Corporate Gifting in Bengaluru',
    siteSettings?.default_seo_description ||
      'Discover luxury gift hampers, customized corporate gifting, wedding return gifts, festive hampers, and Build Your Own Hamper by Mrida Living India in Bengaluru with pan-India delivery.',
    {
      canonicalPath: '/',
      ogImage: siteSettings?.social_share_image_url || '/images/hero-bg.webp',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': buildOrganizationGraph(siteSettings),
      },
    }
  )
  const [quickProduct, setQuickProduct] = useState<Product | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [finderOccasion, setFinderOccasion] = useState('')
  const [finderBudget, setFinderBudget] = useState('5000')

  const addItem = useCartStore((s) => s.addItem)
  const pushToast = useToastStore((s) => s.push)

  const { data: heroBanners = [] } = useQuery<any[]>({
    queryKey: ['banners', 'HERO'],
    queryFn: () => apiRequest('/banners/?placement=HERO'),
    staleTime: 5 * 60 * 1000,
  })
  const heroBanner = heroBanners[0]

  const { data: featuredRes, isLoading: featuredLoading } = useQuery<{ results: Product[] }>({
    queryKey: ['products', 'featured'],
    queryFn: () => apiRequest('/products/?featured=true'),
  })
  const { data: bestsellerRes } = useQuery<{ results: Product[] }>({
    queryKey: ['products', 'bestseller'],
    queryFn: () => apiRequest('/products/?bestseller=true'),
  })
  const { data: faqPage } = useQuery<any>({
    queryKey: ['content-page', 'faq'],
    queryFn: () => apiRequest('/pages/faq/'),
  })

  const finderQs = new URLSearchParams()
  if (finderOccasion) finderQs.set('occasion', finderOccasion)
  if (finderBudget) finderQs.set('max_price', finderBudget)
  const { data: finderRes } = useQuery<{ results: Product[] }>({
    queryKey: ['gift-finder', finderQs.toString()],
    queryFn: () => apiRequest(`/products/?${finderQs.toString()}`),
  })

  const featuredProducts = featuredRes?.results || []
  const bestsellers = bestsellerRes?.results || []
  const finderProducts = finderRes?.results || []
  const faqs = faqPage?.sections || []

  return (
    <div className="overflow-x-clip">
      {/* 1. CINEMATIC FULL-WIDTH PHOTOGRAPHIC HERO (hero-bg.webp) */}
      <section className="relative overflow-hidden bg-[#F7F0E4] min-h-[560px] lg:min-h-[680px] flex items-center">
        <motion.img
          src="/images/hero-bg.webp"
          alt="Mrida Living India luxury olive and champagne-gold gift hampers"
          width={1774}
          height={887}
          fetchPriority="high"
          initial={{ scale: 1.07, opacity: 0.9 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.6, ease: EASE_LUXURY }}
          className="absolute inset-0 w-full h-full object-cover object-right"
        />
        {/* Feather-light left ivory scrim so typography stays razor-sharp while right hamper shines */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#F7F0E4]/94 via-[#F7F0E4]/62 sm:via-[#F7F0E4]/44 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FAF6ED] to-transparent pointer-events-none" />

        <div className="luxury-container relative z-10 py-16 lg:py-24 w-full">
          <div className="max-w-xl">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: EASE_LUXURY }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 backdrop-blur-md border border-[#C6A46B]/40 text-[10.5px] tracking-[0.22em] uppercase text-[#39451F] font-semibold mb-5 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C6A46B]" />
              CURATED GIFTING &amp; CELEBRATION SOLUTIONS
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease: EASE_LUXURY }}
              className="font-serif-luxury text-5xl sm:text-6xl lg:text-[70px] text-[#252E17] leading-[1.04] font-medium tracking-[-0.01em]"
            >
              Your Vision,
              <br />
              <em className="italic font-normal text-[#39451F]">Beautifully Curated.</em>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.22, ease: EASE_LUXURY }}
              className="mt-5 text-sm sm:text-base text-[#4B453D] leading-relaxed max-w-md"
            >
              Thoughtfully curated hampers for weddings, corporate gifting, celebrations and every special moment.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.34, ease: EASE_LUXURY }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link
                to={heroBanner?.cta_primary_url || '/shop'}
                className="group rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-7 py-3.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2 shadow-[0_12px_28px_-12px_rgba(37,46,23,0.55)] hover:shadow-[0_16px_32px_-10px_rgba(37,46,23,0.65)] hover:-translate-y-0.5 transition-all duration-300"
              >
                {heroBanner?.cta_primary_label || 'Shop Collections'}
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                to={heroBanner?.cta_secondary_url || '/build-your-hamper'}
                className="group rounded-full bg-white/85 hover:bg-white backdrop-blur-md border border-[#39451F]/45 hover:border-[#C6A46B] text-[#252E17] px-7 py-3.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:-translate-y-0.5 transition-all duration-300 shadow-2xs"
              >
                {heroBanner?.cta_secondary_label || 'Build Your Own Hamper'}
                <ArrowRight className="w-4 h-4 text-[#C6A46B] transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </motion.div>

            {/* Frosted Ivory 3-Pillar Trust Bar */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.46, ease: EASE_LUXURY }}
              className="mt-10 inline-flex flex-wrap items-center gap-x-6 gap-y-2.5 px-5 py-3 rounded-2xl bg-white/70 backdrop-blur-md border border-[#E2D6C1]/80 text-xs text-[#252E17] shadow-2xs"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Award className="w-4 h-4 text-[#C6A46B]" /> Premium Quality
              </span>
              <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-[#C6A46B]" />
              <span className="inline-flex items-center gap-2 font-medium">
                <Leaf className="w-4 h-4 text-[#39451F]" /> Customisable Hampers
              </span>
              <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-[#C6A46B]" />
              <span className="inline-flex items-center gap-2 font-medium">
                <Truck className="w-4 h-4 text-[#39451F]" /> Pan India Delivery
              </span>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. OUR COLLECTIONS — ANIMATED 6-CARD SHOWCASE */}
      <section className="luxury-container py-16">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: EASE_LUXURY }}
          className="text-center mb-11"
        >
          <svg
            width="32"
            height="24"
            viewBox="0 0 64 46"
            fill="none"
            className="mx-auto mb-2.5 text-[#C6A46B]"
            aria-hidden="true"
          >
            <path d="M32 4C27 14 27 25 32 35C37 25 37 14 32 4Z" stroke="currentColor" strokeWidth="2.2" />
            <path d="M32 35C22 30 17 22 15 13C23 16 29 24 32 35Z" stroke="currentColor" strokeWidth="2" />
            <path d="M32 35C42 30 47 22 49 13C41 16 35 24 32 35Z" stroke="currentColor" strokeWidth="2" />
          </svg>
          <div className="inline-flex items-center gap-4">
            <span className="w-12 sm:w-24 h-[1px] bg-gradient-to-r from-transparent to-[#C6A46B]" />
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17]">Our Collections</h2>
            <span className="w-12 sm:w-24 h-[1px] bg-gradient-to-l from-transparent to-[#C6A46B]" />
          </div>
          <p className="text-sm text-[#6B645A] mt-2.5">Handpicked hampers for every special moment.</p>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {COLLECTIONS.map((col, idx) => (
            <motion.div
              key={col.name}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, delay: idx * 0.06, ease: EASE_LUXURY }}
            >
              <Link
                to={col.path}
                className="group block bg-white rounded-2xl overflow-hidden border border-[#E8DFCE] hover:border-[#C6A46B] shadow-[0_6px_22px_-16px_rgba(37,46,23,0.22)] hover:shadow-[0_18px_34px_-16px_rgba(37,46,23,0.3)] hover:-translate-y-1.5 transition-all duration-300"
              >
                <div className="relative aspect-[4/3.6] overflow-hidden bg-[#EDE2D2]">
                  <img
                    src={col.img}
                    alt={col.name}
                    width={1400}
                    height={933}
                    loading="lazy"
                    className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#252E17]/35 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 text-[#39451F] flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-sm">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="py-3.5 px-3 text-center bg-gradient-to-b from-white to-[#FAF6ED]/60">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#C6A46B] font-semibold mb-0.5">
                    {col.tag}
                  </p>
                  <p className="text-xs sm:text-[13px] font-semibold text-[#252E17] group-hover:text-[#39451F] leading-snug transition-colors">
                    {col.name}
                  </p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. CUSTOMISE YOUR PERFECT HAMPER — FULL-WIDTH LUXURY BANNER (customise-hamper-bg.webp) */}
      <section className="luxury-container pb-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.75, ease: EASE_LUXURY }}
          className="group relative rounded-3xl overflow-hidden bg-[#293418] text-[#FAF6ED] min-h-[320px] sm:min-h-[380px] lg:min-h-[430px] flex items-center shadow-[0_24px_50px_-24px_rgba(37,46,23,0.45)] border border-[#C6A46B]/25"
        >
          <img
            src="/images/customise-hamper-bg.webp"
            alt="Customise Your Perfect Hamper with Mrida Living India"
            width={2172}
            height={724}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right transition-transform duration-1000 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1F2811]/90 via-[#242E15]/50 to-transparent pointer-events-none" />

          <div className="relative z-10 p-8 sm:p-12 lg:p-16 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-[#E6D0A2]/35 text-[10px] uppercase tracking-[0.22em] text-[#EFE0BE] mb-4">
              <Sparkles className="w-3 h-3 text-[#E6D0A2]" /> Bespoke Studio
            </span>
            <h2 className="font-serif-luxury text-4xl sm:text-5xl lg:text-[56px] leading-[1.05] text-[#FAF6ED] font-normal">
              Customise Your
              <br />
              <em className="italic text-[#EFE0BE]">Perfect Hamper</em>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#EDE2D2]/90 leading-relaxed max-w-md">
              Mix and match artisanal candles, gourmet treats, keepsake boxes, and personalised notes to craft a hamper that&apos;s uniquely yours.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-[11px] text-[#EFE0BE]/90">
              {['01 · Pick Box', '02 · Curate Items', '03 · Ribbon & Note'].map((step) => (
                <span key={step} className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs border border-white/15">
                  {step}
                </span>
              ))}
            </div>
            <Link
              to="/build-your-hamper"
              className="group/btn mt-7 rounded-full bg-[#E6D0A2] hover:bg-[#F5E6C4] text-[#252E17] px-7 py-3.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all duration-300 shadow-lg hover:-translate-y-0.5"
            >
              Build Your Hamper
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover/btn:translate-x-1" />
            </Link>
          </div>
        </motion.div>

        {/* Elevated 4-Pillar Trust Bar */}
        <div className="mt-5 bg-white border border-[#E8DFCE] rounded-2xl py-5 px-6 grid grid-cols-2 lg:grid-cols-4 gap-4 shadow-[0_8px_24px_-18px_rgba(37,46,23,0.18)]">
          {[
            { icon: Gift, label: 'Customised Gifting Solutions' },
            { icon: Package, label: 'Premium Keepsake Packaging' },
            { icon: Truck, label: 'Pan India Delivery' },
            { icon: Briefcase, label: 'Bulk & Corporate Orders' },
          ].map((item, i) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06, duration: 0.4 }}
              className="flex items-center justify-center gap-2.5 text-[#252E17] group"
            >
              <span className="w-9 h-9 rounded-full bg-[#FAF6ED] border border-[#E8DFCE] flex items-center justify-center group-hover:border-[#C6A46B] transition">
                <item.icon className="w-4 h-4 text-[#39451F] stroke-[1.7] shrink-0" />
              </span>
              <span className="text-xs font-medium">{item.label}</span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 4. BESTSELLING HAMPERS */}
      <section className="luxury-container py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: EASE_LUXURY }}
          className="flex items-end justify-between mb-8"
        >
          <div>
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Most Cherished</p>
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Bestselling Hampers</h2>
          </div>
          <Link
            to="/shop"
            className="group text-xs font-semibold text-[#39451F] hover:text-[#C6A46B] inline-flex items-center gap-1.5 transition"
          >
            Shop All <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </motion.div>

        {featuredLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 rounded-2xl bg-white animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {(bestsellers.length ? bestsellers : featuredProducts).slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} onQuickView={setQuickProduct} />
            ))}
          </div>
        )}
      </section>

      {/* 5. TWO PRIMARY BUSINESS SEGMENTS — CORPORATE & WEDDING GIFTING */}
      <section className="luxury-container pb-16 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.65, ease: EASE_LUXURY }}
          className="group relative rounded-3xl overflow-hidden bg-[#F5EFE3] border border-[#E8DFCE] hover:border-[#C6A46B] min-h-[340px] flex items-center shadow-xs hover:shadow-xl transition-all duration-300"
        >
          <img
            src="/images/catalogues/corporate/signature-everyday-set.webp"
            alt="Customized corporate gift hampers in Bengaluru by Mrida Living India"
            width={1000}
            height={1000}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-right transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF6ED]/96 via-[#FAF6ED]/84 to-transparent" />
          <div className="relative z-10 p-8 sm:p-10 max-w-md">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B] font-semibold">Business &amp; Bulk</p>
            <h3 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1 leading-tight">
              Corporate Gifting Made Thoughtful
            </h3>
            <p className="text-xs sm:text-sm text-[#544E46] mt-2.5 leading-relaxed">
              Impress clients and teams with custom-branded hampers tailored to your company.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link
                to="/corporate-gifting"
                className="group/btn rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-6 py-2.5 text-xs font-medium inline-flex items-center gap-1.5 transition shadow-xs"
              >
                Enquire Now <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
              </Link>
              <Link
                to="/corporate-gifting#corporate-collections"
                className="rounded-full bg-white/80 hover:bg-white border border-[#39451F]/60 text-[#252E17] px-5 py-2.5 text-xs font-medium transition"
              >
                View Collection
              </Link>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.65, delay: 0.1, ease: EASE_LUXURY }}
          className="group relative rounded-3xl overflow-hidden bg-[#F5EFE3] border border-[#E8DFCE] hover:border-[#C6A46B] min-h-[340px] flex items-center shadow-xs hover:shadow-xl transition-all duration-300"
        >
          <img
            src="/images/catalogues/wedding/the-bridesmaid-box.webp"
            alt="Luxury wedding hampers and return gifts by Mrida Living India"
            width={1000}
            height={750}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-right transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF6ED]/96 via-[#FAF6ED]/84 to-transparent" />
          <div className="relative z-10 p-8 sm:p-10 max-w-md">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B] font-semibold">Weddings &amp; Occasions</p>
            <h3 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1 leading-tight">
              Wedding &amp; Occasion Gifting
            </h3>
            <p className="text-xs sm:text-sm text-[#544E46] mt-2.5 leading-relaxed">
              Wedding hampers, bridesmaid boxes, return gifts, anniversaries &amp; milestone celebrations.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link
                to="/wedding-gifting"
                className="group/btn rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-6 py-2.5 text-xs font-medium inline-flex items-center gap-1.5 transition shadow-xs"
              >
                Plan Wedding Gifts <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
              </Link>
              <Link
                to="/category/wedding-hampers"
                className="rounded-full bg-white/80 hover:bg-white border border-[#39451F]/60 text-[#252E17] px-5 py-2.5 text-xs font-medium transition"
              >
                Shop Hampers
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 6. INTERACTIVE GIFT FINDER & SHOP BY BUDGET */}
      <section className="bg-gradient-to-b from-[#F3ECE0] to-[#EFE6D6] border-y border-[#E8DFCE] py-16">
        <div className="luxury-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Gift Concierge</p>
              <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Find the Perfect Gift</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {BUDGET_TIERS.map((b) => (
                <Link
                  key={b.label}
                  to={`/shop?${b.min ? `min_price=${b.min}&` : ''}${b.max ? `max_price=${b.max}` : ''}`}
                  className="rounded-full bg-white border border-[#E2D6C1] hover:border-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] px-4 py-1.5 text-xs font-medium text-[#252E17] transition shadow-2xs"
                >
                  {b.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-[#E2D6C1] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7 shadow-[0_12px_30px_-20px_rgba(37,46,23,0.22)]">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6B645A] mb-1">Occasion</label>
              <select
                value={finderOccasion}
                onChange={(e) => setFinderOccasion(e.target.value)}
                className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED] px-3 py-2.5 text-xs focus:outline-none focus:border-[#39451F]"
              >
                <option value="">All Occasions</option>
                <option value="weddings">Weddings &amp; Trousseau</option>
                <option value="bridal-shower">Bridal Shower &amp; Bridesmaids</option>
                <option value="corporate">Corporate Milestones</option>
                <option value="festive">Diwali &amp; Festive</option>
                <option value="housewarming">Housewarming</option>
                <option value="baby-shower">Baby Shower &amp; Return Gifts</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6B645A] mb-1">Maximum Budget</label>
              <select
                value={finderBudget}
                onChange={(e) => setFinderBudget(e.target.value)}
                className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED] px-3 py-2.5 text-xs focus:outline-none focus:border-[#39451F]"
              >
                <option value="">Any Budget</option>
                <option value="1500">Under ₹1,500</option>
                <option value="3000">Under ₹3,000</option>
                <option value="5000">Under ₹5,000</option>
              </select>
            </div>
            <div className="flex items-end">
              <Link
                to={`/shop?${finderQs.toString()}`}
                className="w-full rounded-full bg-[#39451F] text-[#FAF6ED] py-2.5 text-center text-xs font-medium hover:bg-[#252E17] transition shadow-xs"
              >
                View Matches ({finderProducts.length})
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {finderProducts.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} onQuickView={setQuickProduct} />
            ))}
          </div>
        </div>
      </section>

      {/* 7. ABOUT MRIDA LIVING INDIA */}
      <section className="luxury-container py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: EASE_LUXURY }}
          className="bg-white rounded-3xl border border-[#E8DFCE] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center shadow-[0_14px_38px_-24px_rgba(37,46,23,0.2)]"
        >
          <div className="lg:col-span-6 space-y-5">
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Artisanal Craftsmanship</p>
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17]">
              About <em className="italic text-[#39451F]">Mrida Living India</em>
            </h2>
            <p className="text-sm text-[#544E46] leading-relaxed">
              We believe gifting is a beautiful way to express love, gratitude and appreciation. From our Bengaluru studio, Mrida Living India curates customized gift hampers, wedding return gifts, festive hampers, and corporate gifting solutions delivered across India.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[
                { t: 'Our Story', d: 'Curating thoughtful gifts for life’s special moments.' },
                { t: 'Our Craft', d: 'Handpicked artisanal candles, confections & keepsakes.' },
                { t: 'Sustainability', d: 'Reusable luxury boxes & mindful presentation.' },
              ].map((p) => (
                <div
                  key={p.t}
                  className="bg-[#FAF6ED] rounded-2xl p-4 border border-[#E8DFCE] border-t-2 border-t-[#C6A46B] hover:-translate-y-0.5 transition duration-300"
                >
                  <p className="font-serif-luxury text-lg font-semibold text-[#252E17]">{p.t}</p>
                  <p className="text-[11px] text-[#6B645A] mt-1 leading-relaxed">{p.d}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-6 relative">
            <div className="overflow-hidden rounded-2xl border border-[#E8DFCE]">
              <img
                src="/images/build-your-own-hamper.webp"
                alt="Mrida Living India luxury gifting studio in Bengaluru"
                width={1200}
                height={900}
                loading="lazy"
                decoding="async"
                className="w-full aspect-[4/3] object-cover hover:scale-105 transition duration-700"
              />
            </div>
            <div className="hidden sm:flex items-center gap-2.5 absolute bottom-4 left-4 bg-[#FAF6ED]/92 backdrop-blur-md border border-[#C6A46B]/50 rounded-full px-4 py-2 text-xs font-medium text-[#252E17] shadow-md">
              <Sparkles className="w-3.5 h-3.5 text-[#C6A46B]" /> Handcrafted with Care in India
            </div>
          </div>
        </motion.div>
      </section>

      {/* 8. INSTAGRAM-INSPIRED PHOTO GALLERY */}
      <section className="luxury-container pb-16">
        <div className="text-center mb-8">
          <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> @mridalivingindia
          </p>
          <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Inside the Atelier</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {COLLECTIONS.map((col, i) => (
            <motion.div
              key={col.name}
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05, duration: 0.45 }}
            >
              <Link
                to={col.path}
                className="group relative block aspect-square rounded-2xl overflow-hidden bg-[#EDE2D2] border border-[#E8DFCE]"
              >
                <img
                  src={col.img}
                  alt={`${col.name} by Mrida Living India`}
                  width={600}
                  height={600}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-110 transition duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-[#252E17]/45 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                  <span className="text-[11px] font-medium text-[#FAF6ED] leading-tight">{col.name}</span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 9. ANIMATED FAQ ACCORDION */}
      {faqs.length > 0 && (
        <section className="luxury-container pb-8 max-w-3xl">
          <div className="text-center mb-8">
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Concierge Help</p>
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            {faqs.map((item: { heading: string; body: string }, idx: number) => (
              <div key={idx} className="bg-white rounded-2xl border border-[#E8DFCE] overflow-hidden shadow-2xs">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-sm text-[#252E17] hover:text-[#39451F] transition"
                >
                  <span>{item.heading}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C6A46B] shrink-0 transition-transform duration-300 ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 text-xs text-[#6B645A] leading-relaxed border-t border-[#FAF6ED] pt-3">
                        {item.body}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Animated Quick Product Preview Modal */}
      <AnimatePresence>
        {quickProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setQuickProduct(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="bg-[#FAF6ED] max-w-2xl w-full rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-2xl border border-[#E8DFCE]"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={resolveMediaUrl(quickProduct.primary_image)}
                alt={quickProduct.title}
                className="w-full h-64 sm:h-full object-cover"
              />
              <div className="p-6 flex flex-col">
                <div className="flex justify-between items-start">
                  <p className="text-[11px] uppercase tracking-widest text-[#929D79]">{quickProduct.category_name}</p>
                  <button onClick={() => setQuickProduct(null)} aria-label="Close">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <h3 className="font-serif-luxury text-2xl text-[#252E17] mt-1">{quickProduct.title}</h3>
                <p className="text-lg font-semibold text-[#39451F] mt-2">
                  {quickProduct.is_quotation_only || !quickProduct.effective_price
                    ? 'Pricing on Request'
                    : formatINR(quickProduct.effective_price)}
                </p>
                <p className="text-xs text-[#6B645A] mt-3 leading-relaxed flex-1">{quickProduct.short_description}</p>
                <div className="mt-5 flex flex-col gap-2">
                  {quickProduct.is_quotation_only || !quickProduct.effective_price ? (
                    <Link
                      to="/corporate-gifting"
                      onClick={() => setQuickProduct(null)}
                      className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-3 text-center text-xs font-medium uppercase tracking-wider transition"
                    >
                      Request a Quote
                    </Link>
                  ) : (
                    <button
                      onClick={() => {
                        addItem({
                          item_type: 'PRODUCT',
                          product_id: quickProduct.id,
                          slug: quickProduct.slug,
                          title: quickProduct.title,
                          unit_price: parseFloat(quickProduct.effective_price || '0'),
                          packaging_price: 0,
                          quantity: 1,
                          image_url: quickProduct.primary_image,
                        })
                        pushToast(`Added "${quickProduct.title}" to your bag`)
                        setQuickProduct(null)
                      }}
                      className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-3 text-xs font-medium uppercase tracking-wider transition"
                    >
                      Add to Cart
                    </button>
                  )}
                  <Link
                    to={`/product/${quickProduct.slug}`}
                    onClick={() => setQuickProduct(null)}
                    className="rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] py-2.5 text-center text-xs font-medium uppercase tracking-wider transition"
                  >
                    View Full Details
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
