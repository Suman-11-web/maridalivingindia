import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowRight, Award, Briefcase, ChevronDown, Gift, Leaf,
  Package, Sparkles, Truck, X,
} from 'lucide-react'
import { apiRequest, formatINR } from '../services/api'
import type { Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { usePageSEO } from '../hooks/useSiteSettings'
import { useCartStore } from '../stores/cartStore'
import { useToastStore } from '../components/ToastContainer'

const BUDGET_TIERS = [
  { label: 'Under ₹1,500', min: '', max: '1500' },
  { label: '₹1,500 – ₹3,000', min: '1500', max: '3000' },
  { label: '₹3,000 – ₹5,000', min: '3000', max: '5000' },
  { label: 'Luxury ₹5,000+', min: '5000', max: '' },
]

const COLLECTIONS = [
  { name: 'Wedding Hampers', path: '/category/wedding-hampers', img: '/images/wedding-hampers.webp' },
  { name: 'Bridesmaid Hampers', path: '/category/bridesmaid-hampers', img: '/images/bridesmaid-hampers.webp' },
  { name: 'Corporate Gifting', path: '/category/corporate-gifting', img: '/images/corporate-gifting.webp' },
  { name: 'Candles Collection', path: '/category/candle-collections', img: '/images/candles-collection.webp' },
  { name: 'Return Gifts', path: '/category/return-gifts', img: '/images/return-gifts.webp' },
  { name: 'Build Your Own Hamper', path: '/build-your-hamper', img: '/images/build-your-own-hamper.webp' },
]

export function HomePage() {
  usePageSEO(
    'Luxury Gifting & Customised Hampers in Bengaluru',
    'Your Vision, Beautifully Curated. Luxury wedding hampers, corporate gifting, candles, and Build Your Own Hamper.'
  )
  const [quickProduct, setQuickProduct] = useState<Product | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [finderOccasion, setFinderOccasion] = useState('')
  const [finderRecipient, setFinderRecipient] = useState('Anyone')
  const [finderBudget, setFinderBudget] = useState('5000')

  const addItem = useCartStore((s) => s.addItem)
  const pushToast = useToastStore((s) => s.push)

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
    <div>
      {/* 1. PREMIUM FULL-WIDTH PHOTOGRAPHIC HERO (hero-bg.webp) */}
      <section className="relative overflow-hidden bg-[#F7F0E4] min-h-[540px] lg:min-h-[640px] flex items-center">
        <motion.img
          src="/images/hero-bg.webp"
          alt="Mrida Living India luxury olive and champagne-gold gift hampers"
          width={1774}
          height={887}
          fetchPriority="high"
          initial={{ scale: 1.04 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full object-cover object-right"
        />
        {/* Feather-light left ivory scrim so typography stays razor-sharp while right hamper shines untouched */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#F7F0E4]/92 via-[#F7F0E4]/58 sm:via-[#F7F0E4]/42 to-transparent pointer-events-none" />

        <div className="luxury-container relative z-10 py-16 lg:py-24 w-full">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl"
          >
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#5C6643] font-medium mb-3">
              CURATED GIFTING &amp; CELEBRATION SOLUTIONS
            </p>
            <h1 className="font-serif-luxury text-5xl sm:text-6xl lg:text-[66px] text-[#252E17] leading-[1.06] font-medium">
              Your Vision,
              <br />
              <em className="italic font-normal text-[#39451F]">Beautifully Curated.</em>
            </h1>
            <p className="mt-5 text-sm sm:text-base text-[#4B453D] leading-relaxed max-w-md">
              Thoughtfully curated hampers for weddings, corporate gifting, celebrations and every special moment.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/shop"
                className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-7 py-3.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2 shadow-sm transition"
              >
                Shop Hampers <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/build-your-hamper"
                className="rounded-full bg-[#FAF6ED]/90 hover:bg-white border border-[#39451F]/55 text-[#252E17] px-7 py-3.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition"
              >
                Build Your Own Hamper <ArrowRight className="w-4 h-4 text-[#39451F]" />
              </Link>
            </div>

            {/* Reference-matched 3-item hero trust row */}
            <div className="mt-9 pt-6 border-t border-[#252E17]/10 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs text-[#29251F]">
              <span className="inline-flex items-center gap-2 font-medium">
                <Award className="w-4 h-4 text-[#39451F]" /> Premium Quality
              </span>
              <span className="inline-flex items-center gap-2 font-medium">
                <Leaf className="w-4 h-4 text-[#39451F]" /> Customisable Hampers
              </span>
              <span className="inline-flex items-center gap-2 font-medium">
                <Truck className="w-4 h-4 text-[#39451F]" /> Pan India Delivery
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. OUR COLLECTIONS — EXACT 6-CARD ORDER */}
      <section className="luxury-container py-16">
        <div className="text-center mb-10">
          <svg
            width="30"
            height="22"
            viewBox="0 0 64 46"
            fill="none"
            className="mx-auto mb-2 text-[#C6A46B]"
            aria-hidden="true"
          >
            <path d="M32 4C27 14 27 25 32 35C37 25 37 14 32 4Z" stroke="currentColor" strokeWidth="2.2" />
            <path d="M32 35C22 30 17 22 15 13C23 16 29 24 32 35Z" stroke="currentColor" strokeWidth="2" />
            <path d="M32 35C42 30 47 22 49 13C41 16 35 24 32 35Z" stroke="currentColor" strokeWidth="2" />
          </svg>
          <div className="inline-flex items-center gap-4">
            <span className="w-12 sm:w-24 h-[1px] bg-[#C6A46B]/60" />
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17]">Our Collections</h2>
            <span className="w-12 sm:w-24 h-[1px] bg-[#C6A46B]/60" />
          </div>
          <p className="text-sm text-[#6B645A] mt-2">Handpicked hampers for every special moment.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {COLLECTIONS.map((col, idx) => (
            <motion.div
              key={col.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: idx * 0.05 }}
            >
              <Link
                to={col.path}
                className="group block bg-[#F5EFE3] rounded-xl overflow-hidden border border-[#E8DFCE] hover:border-[#C6A46B] shadow-xs hover:shadow-md transition-all duration-300"
              >
                <div className="aspect-[4/3.6] overflow-hidden bg-[#EDE2D2]">
                  <img
                    src={col.img}
                    alt={col.name}
                    width={1400}
                    height={933}
                    loading="lazy"
                    className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="py-3.5 px-2.5 text-center">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#252E17] leading-snug">
                    {col.name}
                  </p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. CUSTOMISE YOUR PERFECT HAMPER — FULL-WIDTH BANNER (customise-hamper-bg.webp) */}
      <section className="luxury-container pb-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.65 }}
          className="relative rounded-2xl overflow-hidden bg-[#293418] text-[#FAF6ED] min-h-[300px] sm:min-h-[360px] lg:min-h-[410px] flex items-center"
        >
          <img
            src="/images/customise-hamper-bg.webp"
            alt="Customise Your Perfect Hamper with Mrida Living India"
            width={2172}
            height={724}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right"
          />
          {/* Minimal left-only readability feathering — right hamper stays 100% uncovered */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#242E15]/85 via-[#242E15]/40 to-transparent pointer-events-none" />

          <div className="relative z-10 p-8 sm:p-12 lg:p-16 max-w-lg">
            <h2 className="font-serif-luxury text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] text-[#FAF6ED] font-normal">
              Customise Your
              <br />
              <em className="italic text-[#EFE0BE]">Perfect Hamper</em>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#EDE2D2]/90 leading-relaxed max-w-md">
              Mix and match products and create a hamper that&apos;s personal, unique and truly meaningful.
            </p>
            <Link
              to="/build-your-hamper"
              className="mt-7 rounded-full bg-[#E6D0A2] hover:bg-[#F2E2BE] text-[#252E17] px-7 py-3 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition shadow-md"
            >
              Build Your Hamper <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>

        {/* Reference-matched 4-pillar trust bar directly beneath the banner */}
        <div className="mt-4 bg-[#F5EFE3] border border-[#E8DFCE] rounded-xl py-4 px-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Gift, label: 'Customised Gifting Solutions' },
            { icon: Package, label: 'Premium Packaging' },
            { icon: Truck, label: 'Pan India Delivery' },
            { icon: Briefcase, label: 'Bulk & Corporate Orders' },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-center gap-2.5 text-[#252E17]">
              <item.icon className="w-5 h-5 text-[#39451F] stroke-[1.5] shrink-0" />
              <span className="text-xs font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 4. BESTSELLING HAMPERS */}
      <section className="luxury-container py-14">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Most Cherished</p>
            <h2 className="font-serif-luxury text-4xl text-[#252E17] mt-1">Bestselling Hampers</h2>
          </div>
          <Link to="/shop" className="text-xs font-semibold text-[#39451F] hover:text-[#C6A46B] inline-flex items-center gap-1">
            Shop All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {featuredLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => <div key={n} className="h-80 rounded-2xl bg-white animate-pulse" />)}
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
        <div className="relative rounded-2xl overflow-hidden bg-[#F5EFE3] border border-[#E8DFCE] min-h-[320px] flex items-center">
          <img
            src="/images/corporate-gifting.webp"
            alt="Corporate Gifting Made Thoughtful"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF6ED]/96 via-[#FAF6ED]/80 to-transparent" />
          <div className="relative z-10 p-8 sm:p-10 max-w-md">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B] font-semibold">Business &amp; Bulk</p>
            <h3 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1">
              Corporate Gifting Made Thoughtful
            </h3>
            <p className="text-xs sm:text-sm text-[#544E46] mt-2.5 leading-relaxed">
              Impress clients and teams with custom-branded hampers tailored to your company.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link to="/corporate-gifting" className="rounded-full bg-[#39451F] text-[#FAF6ED] px-6 py-2.5 text-xs font-medium inline-flex items-center gap-1.5">
                Enquire Now <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link to="/category/corporate-gifting" className="rounded-full border border-[#39451F] text-[#252E17] px-5 py-2.5 text-xs font-medium">
                View Boxes
              </Link>
            </div>
          </div>
        </div>

        <div className="relative rounded-2xl overflow-hidden bg-[#F5EFE3] border border-[#E8DFCE] min-h-[320px] flex items-center">
          <img
            src="/images/wedding-hampers.webp"
            alt="Wedding and Occasion Gifting"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF6ED]/96 via-[#FAF6ED]/80 to-transparent" />
          <div className="relative z-10 p-8 sm:p-10 max-w-md">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B] font-semibold">Weddings &amp; Occasions</p>
            <h3 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1">
              Wedding &amp; Occasion Gifting
            </h3>
            <p className="text-xs sm:text-sm text-[#544E46] mt-2.5 leading-relaxed">
              Wedding hampers, bridesmaid boxes, return gifts, anniversaries &amp; milestone celebrations.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link to="/wedding-gifting" className="rounded-full bg-[#39451F] text-[#FAF6ED] px-6 py-2.5 text-xs font-medium inline-flex items-center gap-1.5">
                Plan Wedding Gifts <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link to="/category/wedding-hampers" className="rounded-full border border-[#39451F] text-[#252E17] px-5 py-2.5 text-xs font-medium">
                Shop Hampers
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. INTERACTIVE GIFT FINDER & SHOP BY BUDGET */}
      <section className="bg-[#F3ECE0] border-y border-[#E8DFCE] py-14">
        <div className="luxury-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Gift Concierge</p>
              <h2 className="font-serif-luxury text-4xl text-[#252E17] mt-1">Find the Perfect Gift</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {BUDGET_TIERS.map((b) => (
                <Link
                  key={b.label}
                  to={`/shop?${b.min ? `min_price=${b.min}&` : ''}${b.max ? `max_price=${b.max}` : ''}`}
                  className="rounded-full bg-white border border-[#E2D6C1] hover:border-[#39451F] px-4 py-1.5 text-xs font-medium text-[#252E17] transition"
                >
                  {b.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8DFCE] p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 mb-7">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6B645A] mb-1">Occasion</label>
              <select
                value={finderOccasion}
                onChange={(e) => setFinderOccasion(e.target.value)}
                className="w-full rounded-lg border border-[#E8DFCE] bg-[#FAF6ED] px-3 py-2 text-xs"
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
              <label className="block text-[11px] uppercase tracking-wider text-[#6B645A] mb-1">Recipient</label>
              <select
                value={finderRecipient}
                onChange={(e) => setFinderRecipient(e.target.value)}
                className="w-full rounded-lg border border-[#E8DFCE] bg-[#FAF6ED] px-3 py-2 text-xs"
              >
                <option value="Anyone">Anyone Special</option>
                <option value="Couple">Bride, Groom &amp; Family</option>
                <option value="Bridesmaid">Bridesmaids &amp; Friends</option>
                <option value="Executive">Clients &amp; Employees</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6B645A] mb-1">Maximum Budget</label>
              <select
                value={finderBudget}
                onChange={(e) => setFinderBudget(e.target.value)}
                className="w-full rounded-lg border border-[#E8DFCE] bg-[#FAF6ED] px-3 py-2 text-xs"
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
                className="w-full rounded-full bg-[#39451F] text-[#FAF6ED] py-2.5 text-center text-xs font-medium hover:bg-[#252E17] transition"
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
        <div className="bg-white rounded-2xl border border-[#E8DFCE] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17]">
              About <em className="italic">Mrida Living India</em>
            </h2>
            <p className="text-sm text-[#544E46] leading-relaxed">
              We believe gifting is a beautiful way to express love, gratitude and appreciation. At Mrida Living India, we curate bespoke hampers for weddings, corporate events and every meaningful celebration.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[
                { t: 'Our Story', d: 'Curating thoughtful gifts for life’s special moments.' },
                { t: 'Our Craft', d: 'Handpicked artisanal candles, confections & keepsakes.' },
                { t: 'Sustainability', d: 'Reusable luxury boxes & mindful presentation.' },
              ].map((p) => (
                <div key={p.t} className="bg-[#FAF6ED] rounded-xl p-4 border border-[#E8DFCE]">
                  <p className="font-serif-luxury text-lg font-semibold text-[#252E17]">{p.t}</p>
                  <p className="text-[11px] text-[#6B645A] mt-1 leading-relaxed">{p.d}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-6">
            <img
              src="/images/build-your-own-hamper.webp"
              alt="About Mrida Living India Bengaluru Atelier"
              loading="lazy"
              className="w-full aspect-[4/3] object-cover rounded-xl border border-[#E8DFCE]"
            />
          </div>
        </div>
      </section>

      {/* 8. INSTAGRAM-INSPIRED PHOTO GALLERY */}
      <section className="luxury-container pb-16">
        <div className="text-center mb-8">
          <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> @mridalivingindia
          </p>
          <h2 className="font-serif-luxury text-4xl text-[#252E17] mt-1">Inside the Atelier</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {COLLECTIONS.map((col, i) => (
            <Link key={i} to={col.path} className="group aspect-square rounded-xl overflow-hidden bg-[#EDE2D2]">
              <img
                src={col.img}
                alt={col.name}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* 9. FAQ ACCORDION */}
      {faqs.length > 0 && (
        <section className="luxury-container pb-8 max-w-3xl">
          <div className="text-center mb-8">
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">Concierge Help</p>
            <h2 className="font-serif-luxury text-4xl text-[#252E17] mt-1">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            {faqs.map((item: { heading: string; body: string }, idx: number) => (
              <div key={idx} className="bg-white rounded-xl border border-[#E8DFCE] overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-sm text-[#252E17]"
                >
                  <span>{item.heading}</span>
                  <ChevronDown className={`w-4 h-4 text-[#C6A46B] transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-xs text-[#6B645A] leading-relaxed border-t border-[#FAF6ED] pt-3">
                    {item.body}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Product Preview Modal */}
      {quickProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setQuickProduct(null)}>
          <div className="bg-[#FAF6ED] max-w-2xl w-full rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-2xl border border-[#E8DFCE]" onClick={(e) => e.stopPropagation()}>
            <img src={quickProduct.primary_image || '/images/hero-bg.webp'} alt={quickProduct.title} className="w-full h-64 sm:h-full object-cover" />
            <div className="p-6 flex flex-col">
              <div className="flex justify-between items-start">
                <p className="text-[11px] uppercase tracking-widest text-[#929D79]">{quickProduct.category_name}</p>
                <button onClick={() => setQuickProduct(null)} aria-label="Close"><X className="w-5 h-5" /></button>
              </div>
              <h3 className="font-serif-luxury text-2xl text-[#252E17] mt-1">{quickProduct.title}</h3>
              <p className="text-lg font-semibold text-[#39451F] mt-2">{formatINR(quickProduct.effective_price)}</p>
              <p className="text-xs text-[#6B645A] mt-3 leading-relaxed flex-1">{quickProduct.short_description}</p>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  onClick={() => {
                    addItem({
                      item_type: 'PRODUCT',
                      product_id: quickProduct.id,
                      slug: quickProduct.slug,
                      title: quickProduct.title,
                      unit_price: parseFloat(quickProduct.effective_price),
                      packaging_price: 0,
                      quantity: 1,
                      image_url: quickProduct.primary_image,
                    })
                    pushToast(`Added "${quickProduct.title}" to your bag`)
                    setQuickProduct(null)
                  }}
                  className="rounded-full bg-[#39451F] text-[#FAF6ED] py-3 text-xs font-medium uppercase tracking-wider"
                >
                  Add to Cart
                </button>
                <Link to={`/product/${quickProduct.slug}`} onClick={() => setQuickProduct(null)} className="rounded-full border border-[#39451F] text-[#39451F] py-2.5 text-center text-xs font-medium uppercase tracking-wider">
                  View Full Details
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
