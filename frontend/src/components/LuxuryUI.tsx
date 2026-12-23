import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion'
import { ArrowUp, Gift, Home, MessageCircle, PackageCheck, Palette, Share2, ShoppingBag, Sparkles, Store, Truck } from 'lucide-react'
import { useToastStore } from './ToastContainer'

const EASE_LUXURY: [number, number, number, number] = [0.22, 1, 0.36, 1]

/**
 * Subtle tactile micro-haptic pulse for supported mobile devices (Android/Chrome).
 * Safely no-ops on desktop and unsupported browsers.
 */
export function triggerHaptic(durationMs = 10) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs)
    } catch {
      // ignore restricted environments
    }
  }
}

/**
 * Tracks active body scrolling so floating mobile UI smoothly glides away while scrolling
 * and reappears with a gentle animation as soon as the user stops scrolling (or is at top/bottom).
 */
export function useScrollIdleVisibility(idleDelayMs = 300, topThreshold = 36) {
  const [visible, setVisible] = useState(true)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastYRef = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    lastYRef.current = window.scrollY

    const onScroll = () => {
      const y = window.scrollY
      const delta = Math.abs(y - lastYRef.current)
      lastYRef.current = y

      const docHeight = document.documentElement.scrollHeight
      const nearBottom = y + window.innerHeight >= docHeight - 48

      if (y <= topThreshold || nearBottom) {
        if (timerRef.current) clearTimeout(timerRef.current)
        setVisible(true)
        return
      }

      if (delta > 3) {
        setVisible(false)
      }

      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        setVisible(true)
      }, idleDelayMs)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [idleDelayMs, topThreshold])

  return visible
}

/**
 * 2px Antique-Gold Hairline Scroll Progress Bar pinned to top of viewport.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  })

  return (
    <motion.div
      style={{ scaleX }}
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] origin-left z-[60] bg-gradient-to-r from-[#39451F] via-[#C6A46B] to-[#E6D0A2] pointer-events-none"
    />
  )
}

/**
 * Ambient Luxury Marquee Ribbon with pause-on-hover and antique-gold diamond dividers.
 */
const MARQUEE_ITEMS = [
  'Handcrafted in Bengaluru',
  'Bespoke Ribbons & Wax Seals',
  'Pan-India Insured Delivery',
  'Corporate & Wedding Curation',
  'Artisanal Soy Candles',
  'Reusable Keepsake Boxes',
  'Personalised Calligraphy Notes',
]

export function LuxuryMarquee() {
  return (
    <div
      className="luxury-marquee-wrapper relative overflow-hidden bg-[#252E17] text-[#FAF6ED] border-y border-[#C6A46B]/30 py-3 select-none"
      aria-label="Mrida Living India craft highlights"
    >
      <div className="luxury-marquee-track">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex items-center shrink-0" aria-hidden={dup === 1}>
            {MARQUEE_ITEMS.map((text) => (
              <span
                key={`${dup}-${text}`}
                className="inline-flex items-center gap-5 px-5 text-[11px] uppercase tracking-[0.26em] text-[#EDE2D2]/95 font-medium whitespace-nowrap"
              >
                <span>{text}</span>
                <span className="w-1.5 h-1.5 rotate-45 bg-[#C6A46B] shrink-0" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Interactive "How Custom Gifting Works" Timeline with scroll-triggered gold connecting line.
 */
const TIMELINE_STEPS = [
  {
    num: '01',
    icon: Palette,
    title: 'Choose Your Vision',
    desc: 'Pick a curated hamper, wedding trousseau box, or start fresh in our 7-step bespoke studio.',
  },
  {
    num: '02',
    icon: Sparkles,
    title: 'Curate & Personalise',
    desc: 'Add custom ribbons, monograms, corporate logo embossing, or a handwritten keepsake note.',
  },
  {
    num: '03',
    icon: Gift,
    title: 'Artisanal Packing',
    desc: 'Every box is hand-assembled in our Bengaluru studio with protective cushioning & luxury finish.',
  },
  {
    num: '04',
    icon: Truck,
    title: 'Pan-India Dispatch',
    desc: 'Tracked doorstep delivery across India with live updates for single gifts or bulk celebrations.',
  },
]

export function GiftingJourneyTimeline() {
  return (
    <section className="luxury-grain luxury-ambient-glow bg-[#F7F1E5] border-y border-[#E8DFCE] py-16 sm:py-20 overflow-hidden">
      <div className="luxury-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE_LUXURY }}
          className="text-center max-w-2xl mx-auto mb-12"
        >
          <p className="text-[11px] tracking-[0.26em] uppercase text-[#C6A46B] font-semibold inline-flex items-center gap-1.5">
            <PackageCheck className="w-3.5 h-3.5" /> The Atelier Experience
          </p>
          <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1.5">
            How Custom Gifting Works
          </h2>
          <p className="text-sm text-[#6B645A] mt-2.5">
            From your first idea to the moment the ribbon is untied—every detail is thoughtfully orchestrated.
          </p>
        </motion.div>

        <div className="relative">
          {/* Desktop Animated Gold Connecting Line */}
          <div className="hidden lg:block absolute top-10 left-[10%] right-[10%] h-[1.5px] bg-[#E5D8C0] overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 1.15, ease: EASE_LUXURY }}
              className="h-full w-full origin-left bg-gradient-to-r from-[#39451F] via-[#C6A46B] to-[#39451F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
            {TIMELINE_STEPS.map((step, idx) => {
              const Icon = step.icon
              return (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: idx * 0.1, ease: EASE_LUXURY }}
                  className="group bg-white/95 backdrop-blur-xs border border-[#E8DFCE] hover:border-[#C6A46B] rounded-2xl p-6 text-center shadow-[0_10px_28px_-18px_rgba(37,46,23,0.18)] hover:shadow-[0_18px_36px_-18px_rgba(37,46,23,0.26)] hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="relative w-14 h-14 rounded-full bg-[#FAF6ED] border border-[#C6A46B]/60 mx-auto flex items-center justify-center text-[#39451F] group-hover:bg-[#39451F] group-hover:text-[#FAF6ED] transition-colors duration-300 shadow-xs">
                    <Icon className="w-5 h-5" />
                    <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#252E17] text-[#E6D0A2] text-[10px] font-semibold flex items-center justify-center border border-[#C6A46B]/50">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="font-serif-luxury text-2xl text-[#252E17] mt-4">{step.title}</h3>
                  <p className="text-xs text-[#6B645A] mt-2 leading-relaxed">{step.desc}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * Warm Ivory-and-Sand Shimmer Product Grid Skeleton.
 */
export function ProductGridSkeleton({
  count = 4,
  columnsClass = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
}: {
  count?: number
  columnsClass?: string
}) {
  return (
    <div className={`grid ${columnsClass} gap-5`} aria-busy="true" aria-label="Loading curated products">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-[#E8DFCE] overflow-hidden flex flex-col shadow-[0_6px_20px_-14px_rgba(37,46,23,0.12)]"
        >
          <div className="aspect-[4/3.6] luxury-skeleton" />
          <div className="p-4 space-y-3">
            <div className="h-5 w-4/5 rounded-lg luxury-skeleton" />
            <div className="h-4 w-1/3 rounded-lg luxury-skeleton" />
            <div className="h-10 w-full rounded-full luxury-skeleton mt-2" />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Warm Ivory-and-Sand Shimmer Product Detail Skeleton.
 */
export function ProductDetailSkeleton() {
  return (
    <div className="luxury-container py-12 grid grid-cols-1 lg:grid-cols-12 gap-10" aria-busy="true">
      <div className="lg:col-span-6 space-y-4">
        <div className="aspect-[4/3] rounded-3xl luxury-skeleton border border-[#E8DFCE]" />
        <div className="flex gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-20 h-20 rounded-2xl luxury-skeleton border border-[#E8DFCE]" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-6 bg-white rounded-3xl border border-[#E8DFCE] p-8 space-y-5">
        <div className="h-4 w-28 rounded-full luxury-skeleton" />
        <div className="h-10 w-4/5 rounded-xl luxury-skeleton" />
        <div className="h-8 w-1/3 rounded-xl luxury-skeleton" />
        <div className="h-24 w-full rounded-2xl luxury-skeleton" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="h-12 rounded-full luxury-skeleton" />
          <div className="h-12 rounded-full luxury-skeleton" />
        </div>
      </div>
    </div>
  )
}

/**
 * Celebratory Subtle Antique-Gold Sparkle Burst for confirmation moments.
 */
const SPARKLE_RAYS = [
  { x: -46, y: -32, size: 7, delay: 0 },
  { x: 48, y: -30, size: 6, delay: 0.05 },
  { x: -56, y: 6, size: 5, delay: 0.08 },
  { x: 56, y: 10, size: 7, delay: 0.04 },
  { x: -28, y: -52, size: 5, delay: 0.1 },
  { x: 30, y: -50, size: 6, delay: 0.06 },
  { x: -34, y: 38, size: 5, delay: 0.12 },
  { x: 34, y: 36, size: 6, delay: 0.09 },
]

export function GoldSparkleBurst() {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      {SPARKLE_RAYS.map((ray, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 0, scale: 0, x: 0, y: 0, rotate: 0 }}
          animate={{
            opacity: [0, 1, 0],
            scale: [0.2, 1.15, 0.4],
            x: ray.x,
            y: ray.y,
            rotate: 90,
          }}
          transition={{ duration: 0.95, delay: ray.delay, ease: EASE_LUXURY }}
          style={{ width: ray.size, height: ray.size }}
          className="absolute rotate-45 bg-[#C6A46B] rounded-[1px]"
        />
      ))}
    </span>
  )
}

/**
 * Floating Glassmorphic Mobile Bottom Tab Bar (Native Luxury App Dock).
 * Smoothly glides away while scrolling the page body and reappears when scrolling stops.
 */
export function MobileBottomDock({
  pathname,
  cartCount,
  onOpenBag,
  waUrl,
  visible = true,
}: {
  pathname: string
  cartCount: number
  onOpenBag: () => void
  waUrl: string
  visible?: boolean
}) {
  const isHome = pathname === '/'
  const isShop = pathname.startsWith('/shop') || pathname.startsWith('/category')
  const isBuild = pathname === '/build-your-hamper'

  return (
    <motion.nav
      aria-label="Mobile quick dock"
      initial={false}
      animate={{
        y: visible ? 0 : 96,
        opacity: visible ? 1 : 0,
        scale: visible ? 1 : 0.94,
      }}
      transition={{
        duration: visible ? 0.42 : 0.3,
        ease: EASE_LUXURY,
      }}
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-1.5 pb-safe pointer-events-none"
    >
      <div
        className={`relative mx-auto max-w-md rounded-2xl bg-[#FAF6ED]/92 backdrop-blur-xl border border-[#C6A46B]/45 shadow-[0_14px_38px_-10px_rgba(37,46,23,0.34)] px-1.5 py-1.5 grid grid-cols-5 items-center overflow-hidden ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Subtle top gold crystal specular hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-6 h-px bg-gradient-to-r from-transparent via-[#E6D0A2]/85 to-transparent"
        />

        <motion.div whileTap={{ scale: 0.9 }}>
          <Link
            to="/"
            onClick={() => triggerHaptic(8)}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
              isHome ? 'text-[#FAF6ED]' : 'text-[#3E3932]'
            }`}
          >
            {isHome && (
              <motion.span
                layoutId="mobile-dock-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-[#39451F] shadow-xs"
              />
            )}
            <Home className="w-4 h-4 relative z-10" />
            <span className="relative z-10 mt-0.5">Home</span>
          </Link>
        </motion.div>

        <motion.div whileTap={{ scale: 0.9 }}>
          <Link
            to="/shop"
            onClick={() => triggerHaptic(8)}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
              isShop ? 'text-[#FAF6ED]' : 'text-[#3E3932]'
            }`}
          >
            {isShop && (
              <motion.span
                layoutId="mobile-dock-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-[#39451F] shadow-xs"
              />
            )}
            <Store className="w-4 h-4 relative z-10" />
            <span className="relative z-10 mt-0.5">Shop</span>
          </Link>
        </motion.div>

        <motion.div whileTap={{ scale: 0.9 }}>
          <Link
            to="/build-your-hamper"
            onClick={() => triggerHaptic(8)}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
              isBuild ? 'text-[#FAF6ED]' : 'text-[#3E3932]'
            }`}
          >
            {isBuild && (
              <motion.span
                layoutId="mobile-dock-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-[#39451F] shadow-xs"
              />
            )}
            <Sparkles className={`w-4 h-4 relative z-10 ${isBuild ? 'text-[#E6D0A2]' : 'text-[#C6A46B]'}`} />
            <span className="relative z-10 mt-0.5">Build</span>
          </Link>
        </motion.div>

        <motion.button
          type="button"
          data-bag-target="mobile"
          whileTap={{ scale: 0.88 }}
          onClick={() => {
            triggerHaptic(10)
            onOpenBag()
          }}
          className="relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-medium text-[#3E3932] active:text-[#39451F]"
        >
          <span className="relative">
            <ShoppingBag className="w-4 h-4" />
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#39451F] text-[#FAF6ED] text-[9px] font-semibold flex items-center justify-center border border-[#FAF6ED]"
              >
                {cartCount}
              </motion.span>
            )}
          </span>
          <span className="mt-0.5">Bag</span>
        </motion.button>

        <motion.a
          whileTap={{ scale: 0.9 }}
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => triggerHaptic(8)}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-medium text-[#39451F]"
        >
          <MessageCircle className="w-4 h-4 text-[#C6A46B]" />
          <span className="mt-0.5">Chat</span>
        </motion.a>
      </div>
    </motion.nav>
  )
}

/**
 * Scroll-to-Top Antique-Gold Floating Pill with Live Circular Scroll-Progress Ring.
 */
export function BackToTopButton({ lifted = false }: { lifted?: boolean }) {
  const [visible, setVisible] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setVisible(y > 520)
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      setProgress(scrollable > 0 ? Math.min(1, Math.max(0, y / scrollable)) : 0)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const radius = 17
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.8, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 12 }}
          whileTap={{ scale: 0.88 }}
          onClick={() => {
            triggerHaptic(12)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          aria-label="Back to top"
          className={`fixed left-4 sm:left-6 z-30 w-11 h-11 rounded-full bg-[#252E17]/92 hover:bg-[#39451F] backdrop-blur-md text-[#E6D0A2] shadow-lg flex items-center justify-center transition-[bottom,background-color] duration-300 ${
            lifted ? 'bottom-24 lg:bottom-6' : 'bottom-6'
          }`}
        >
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            viewBox="0 0 40 40"
            aria-hidden="true"
          >
            <circle
              cx="20"
              cy="20"
              r={radius}
              fill="none"
              stroke="rgba(198,164,107,0.28)"
              strokeWidth="2"
            />
            <circle
              cx="20"
              cy="20"
              r={radius}
              fill="none"
              stroke="#E6D0A2"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-150 ease-out"
            />
          </svg>
          <ArrowUp className="w-4 h-4 relative z-10" />
        </motion.button>
      )}
    </AnimatePresence>
  )
}

/**
 * Native Mobile Share Button (Web Share API with automatic clipboard fallback).
 */
export function NativeShareButton({
  title,
  text,
  url,
  className = '',
  label = 'Share',
}: {
  title: string
  text?: string
  url?: string
  className?: string
  label?: string
}) {
  const pushToast = useToastStore((s) => s.push)

  const handleShare = async () => {
    triggerHaptic(10)
    const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : '')
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title, text: text || title, url: shareUrl })
        return
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl)
        pushToast('Link copied — ready to share on WhatsApp!')
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        pushToast('Could not share link right now', 'error')
      }
    }
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={handleShare}
      aria-label={label}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs border transition ${className}`}
    >
      <Share2 className="w-3.5 h-3.5 text-[#C6A46B]" />
      <span>{label}</span>
    </motion.button>
  )
}
