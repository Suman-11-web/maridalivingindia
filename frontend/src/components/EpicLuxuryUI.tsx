import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useInView } from 'framer-motion'
import { create } from 'zustand'
import {
  ArrowRight,
  Flame,
  Gift,
  Package,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react'
import type { Product } from '../types'
import { formatINR, resolveMediaUrl } from '../services/api'
import { GoldSparkleBurst, triggerHaptic } from './LuxuryUI'

const EASE_LUXURY: [number, number, number, number] = [0.22, 1, 0.36, 1]

/* ============================================================================
 * #1. Golden Lotus Curtain Reveal (First-Visit Only via sessionStorage)
 * ============================================================================ */
export function LotusCurtainReveal() {
  const [show, setShow] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
      if (sessionStorage.getItem('mrida-lotus-intro-v1')) return false
      return true
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (!show) return
    try {
      sessionStorage.setItem('mrida-lotus-intro-v1', '1')
    } catch {
      // ignore storage restrictions
    }
    const timer = setTimeout(() => setShow(false), 920)
    return () => clearTimeout(timer)
  }, [show])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 0 }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.65, ease: EASE_LUXURY }}
          aria-hidden="true"
          className="fixed inset-0 z-[100] bg-[#252E17] flex flex-col items-center justify-center pointer-events-none select-none"
        >
          <svg width="74" height="54" viewBox="0 0 64 46" fill="none" className="text-[#E6D0A2]">
            <motion.path
              d="M32 4C27 14 27 25 32 35C37 25 37 14 32 4Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.55, ease: EASE_LUXURY }}
            />
            <motion.path
              d="M32 35C22 30 17 22 15 13C23 16 29 24 32 35Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE_LUXURY }}
            />
            <motion.path
              d="M32 35C42 30 47 22 49 13C41 16 35 24 32 35Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE_LUXURY }}
            />
          </svg>
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.18 }}
            className="mt-4 font-serif-luxury text-xl tracking-[0.26em] uppercase text-[#FAF6ED]"
          >
            Mrida Living India
          </motion.p>
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.65, ease: EASE_LUXURY }}
            className="mt-2.5 w-28 h-px bg-gradient-to-r from-transparent via-[#C6A46B] to-transparent"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ============================================================================
 * #2. Interactive "Tap the Wax Seal" Unboxing Card
 * ============================================================================ */
const UNBOX_LAYERS = [
  {
    icon: Package,
    title: 'Keepsake Linen Box',
    desc: 'Rigid olive & ivory artisanal box designed to be reused long after the celebration.',
  },
  {
    icon: Flame,
    title: 'Hand-Poured Soy Candle',
    desc: 'Small-batch botanical fragrances poured in our Bengaluru studio.',
  },
  {
    icon: Gift,
    title: 'Satin Ribbon & Wax Seal',
    desc: 'Finished by hand with champagne satin ribbons and custom monogram seals.',
  },
  {
    icon: PenTool,
    title: 'Calligraphy Keepsake Card',
    desc: 'Your personal message printed on warm textured botanical stationery.',
  },
]

export function WaxSealUnboxingCard() {
  const [unboxed, setUnboxed] = useState(false)
  const [bursting, setBursting] = useState(false)
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current)
    }
  }, [])

  const handleToggle = () => {
    triggerHaptic(14)
    if (!unboxed) {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current)
      setBursting(true)
      burstTimerRef.current = setTimeout(() => setBursting(false), 900)
    }
    setUnboxed((v) => !v)
  }

  return (
    <section className="luxury-container pb-16">
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#252E17] via-[#2C371B] to-[#1D2512] text-[#FAF6ED] border border-[#C6A46B]/35 p-6 sm:p-10 shadow-[0_24px_54px_-24px_rgba(37,46,23,0.5)]">
        <CandlelightMotes count={10} />

        <div className="relative z-10 flex flex-col items-center text-center">
          <p className="text-[10.5px] uppercase tracking-[0.28em] text-[#E6D0A2] font-semibold inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C6A46B]" /> Interactive Unboxing Preview
          </p>
          <h2 className="font-serif-luxury text-3xl sm:text-5xl text-[#FAF6ED] mt-1.5">
            {unboxed ? 'Inside Every Signature Mrida Box' : 'Tap the Wax Seal to Unbox'}
          </h2>
          <p className="text-xs sm:text-sm text-[#EDE2D2]/80 mt-2 max-w-lg">
            {unboxed
              ? 'Every hamper is layered by hand so the unboxing feels just as unforgettable as the gifts inside.'
              : 'Experience how every Mrida Living India hamper unfolds—crafted layer by layer in our Bengaluru atelier.'}
          </p>

          {/* Gold Wax Seal Button */}
          <div className="relative my-7">
            {bursting && <GoldSparkleBurst />}
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              onClick={handleToggle}
              aria-expanded={unboxed}
              className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-[#E6D0A2] via-[#C6A46B] to-[#987842] text-[#252E17] shadow-[0_0_38px_rgba(198,164,107,0.45)] border-2 border-[#FAF6ED]/50 flex flex-col items-center justify-center gap-1"
            >
              <span className="absolute inset-1.5 rounded-full border border-[#252E17]/25 pointer-events-none" />
              <motion.span
                animate={unboxed ? { rotate: 180 } : { rotate: 0 }}
                transition={{ duration: 0.45, ease: EASE_LUXURY }}
              >
                {unboxed ? <RotateCcw className="w-5 h-5" /> : <Gift className="w-6 h-6" />}
              </motion.span>
              <span className="text-[9.5px] uppercase tracking-[0.2em] font-bold">
                {unboxed ? 'Re-Seal' : 'Unbox'}
              </span>
            </motion.button>
          </div>

          <AnimatePresence initial={false}>
            {unboxed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.48, ease: EASE_LUXURY }}
                className="w-full overflow-hidden"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2 text-left">
                  {UNBOX_LAYERS.map((layer, idx) => {
                    const Icon = layer.icon
                    return (
                      <motion.div
                        key={layer.title}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.08, duration: 0.42, ease: EASE_LUXURY }}
                        className="rounded-2xl bg-white/8 backdrop-blur-md border border-[#C6A46B]/30 p-4"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#C6A46B]/20 border border-[#E6D0A2]/40 text-[#E6D0A2] flex items-center justify-center mb-2.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <p className="font-serif-luxury text-xl text-[#FAF6ED]">{layer.title}</p>
                        <p className="text-xs text-[#EDE2D2]/80 mt-1 leading-relaxed">{layer.desc}</p>
                      </motion.div>
                    )
                  })}
                </div>
                <div className="mt-6 flex justify-center">
                  <Link
                    to="/build-your-hamper"
                    className="rounded-full bg-[#E6D0A2] hover:bg-[#F5E6C4] text-[#252E17] px-7 py-3 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition shadow-md"
                  >
                    Craft Your Own Box <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
 * #3. 3D Embossed Foil Tilt Card (Pointer-Reactive Specular Gold Sheen)
 * ============================================================================ */
export function FoilTiltCard({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })

  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        const rect = e.currentTarget.getBoundingClientRect()
        const px = (e.clientX - rect.left) / rect.width
        const py = (e.clientY - rect.top) / rect.height
        setTilt({
          rx: (0.5 - py) * 6,
          ry: (px - 0.5) * 6,
          gx: px * 100,
          gy: py * 100,
          active: true,
        })
      }}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: tilt.active ? 'transform 120ms ease-out' : 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative will-change-transform ${className}`}
    >
      {children}
      <span
        aria-hidden="true"
        style={{
          background: `radial-gradient(circle 220px at ${tilt.gx}% ${tilt.gy}%, rgba(230,208,162,0.22), transparent 72%)`,
          opacity: tilt.active ? 1 : 0,
        }}
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 z-20"
      />
    </div>
  )
}

/* ============================================================================
 * #4. "Fly-to-Bag" Arc Animation Store & Global Overlay
 * ============================================================================ */
interface FlyingParcel {
  id: number
  imageUrl: string
  startX: number
  startY: number
  endX: number
  endY: number
}

interface FlyToBagState {
  parcels: FlyingParcel[]
  launch: (imageUrl: string, originEl?: HTMLElement | null) => void
}

export const useFlyToBagStore = create<FlyToBagState>((set) => ({
  parcels: [],
  launch: (imageUrl, originEl) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    const originRect = originEl?.getBoundingClientRect()
    const startX = originRect ? originRect.left + originRect.width / 2 : window.innerWidth / 2
    const startY = originRect ? originRect.top + originRect.height / 2 : window.innerHeight * 0.55

    const mobileTarget = document.querySelector<HTMLElement>('[data-bag-target="mobile"]')
    const desktopTarget = document.querySelector<HTMLElement>('[data-bag-target="desktop"]')
    const mobileRect = mobileTarget?.getBoundingClientRect()
    const isMobileTargetVisible =
      Boolean(mobileRect) &&
      mobileRect!.width > 0 &&
      mobileRect!.top < window.innerHeight - 10 &&
      mobileRect!.bottom > 0
    const targetEl = isMobileTargetVisible ? mobileTarget : desktopTarget
    const targetRect = targetEl?.getBoundingClientRect()

    const endX = targetRect ? targetRect.left + targetRect.width / 2 : window.innerWidth - 36
    const endY = targetRect ? targetRect.top + targetRect.height / 2 : 36

    const id = Date.now() + Math.random()
    set((s) => ({
      parcels: [...s.parcels, { id, imageUrl: resolveMediaUrl(imageUrl), startX, startY, endX, endY }],
    }))
    setTimeout(() => {
      set((s) => ({ parcels: s.parcels.filter((p) => p.id !== id) }))
    }, 760)
  },
}))

export function FlyToBagLayer() {
  const parcels = useFlyToBagStore((s) => s.parcels)

  return (
    <div className="fixed inset-0 pointer-events-none z-[90] overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {parcels.map((p) => (
          <motion.div
            key={p.id}
            initial={{
              x: p.startX - 24,
              y: p.startY - 24,
              scale: 1,
              opacity: 1,
            }}
            animate={{
              x: [p.startX - 24, (p.startX + p.endX) / 2 - 24, p.endX - 18],
              y: [p.startY - 24, Math.min(p.startY, p.endY) - 85, p.endY - 18],
              scale: [1, 0.85, 0.28],
              opacity: [1, 0.95, 0.15],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.68, ease: EASE_LUXURY }}
            className="fixed top-0 left-0 w-12 h-12 rounded-full overflow-hidden border-2 border-[#C6A46B] shadow-[0_8px_24px_rgba(198,164,107,0.55)] bg-[#FAF6ED]"
          >
            <img src={p.imageUrl} alt="" className="w-full h-full object-cover" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/* ============================================================================
 * #5. Live Calligraphy Gift-Note Preview Card
 * ============================================================================ */
export function CalligraphyNotePreview({
  recipient,
  message,
  occasion,
}: {
  recipient?: string
  message: string
  occasion?: string
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_LUXURY }}
      className="relative overflow-hidden rounded-2xl bg-[#FAF6ED] border border-[#C6A46B]/55 p-5 sm:p-6 text-center shadow-inner luxury-grain"
    >
      <div className="relative z-10 border border-[#C6A46B]/30 rounded-xl px-4 py-5 space-y-2 bg-white/45 backdrop-blur-2xs">
        <span className="mx-auto w-7 h-7 rounded-full bg-gradient-to-br from-[#E6D0A2] to-[#C6A46B] text-[#252E17] text-[10px] font-serif-luxury font-bold flex items-center justify-center shadow-xs">
          M
        </span>
        <p className="text-[9.5px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold">
          Live Calligraphy Card Preview
        </p>
        {recipient !== undefined && (
          <p className="font-serif-luxury text-2xl text-[#252E17]">{recipient.trim() || 'Dear Guest,'}</p>
        )}
        <p className="font-serif-luxury italic text-base sm:text-lg text-[#3E3932] max-w-md mx-auto whitespace-pre-line leading-relaxed">
          “{message.trim() || 'Wishing you warmth, joy, and timeless celebrations.'}”
        </p>
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#929D79] pt-1">
          Mrida Living India{occasion ? ` · ${occasion}` : ''}
        </p>
      </div>
    </motion.div>
  )
}

/* ============================================================================
 * #6. Live Ribbon & Packaging Colour Shimmer Strip
 * ============================================================================ */
function resolveRibbonGradient(label: string): { bg: string; text: string } {
  const l = label.toLowerCase()
  if (l.includes('gold') || l.includes('champagne'))
    return { bg: 'from-[#C6A46B] via-[#E6D0A2] to-[#B38E4F]', text: 'text-[#252E17]' }
  if (l.includes('olive') || l.includes('sage') || l.includes('emerald') || l.includes('green'))
    return { bg: 'from-[#252E17] via-[#39451F] to-[#4E5E2D]', text: 'text-[#FAF6ED]' }
  if (l.includes('rose') || l.includes('blush') || l.includes('pink'))
    return { bg: 'from-[#C78F89] via-[#E6B9B3] to-[#B47A74]', text: 'text-[#252E17]' }
  if (l.includes('burgundy') || l.includes('wine') || l.includes('maroon') || l.includes('crimson'))
    return { bg: 'from-[#5A1D24] via-[#7A2932] to-[#4C171E]', text: 'text-[#FAF6ED]' }
  if (l.includes('navy') || l.includes('royal') || l.includes('blue'))
    return { bg: 'from-[#1B2B44] via-[#2A4266] to-[#162338]', text: 'text-[#FAF6ED]' }
  if (l.includes('ivory') || l.includes('cream') || l.includes('pearl') || l.includes('white'))
    return { bg: 'from-[#EFE6D5] via-[#FAF6ED] to-[#E2D4BC]', text: 'text-[#252E17]' }
  return { bg: 'from-[#39451F] via-[#8E7745] to-[#C6A46B]', text: 'text-[#FAF6ED]' }
}

export function RibbonSwatchPreview({
  ribbonLabel,
  wrapLabel,
}: {
  ribbonLabel: string
  wrapLabel?: string
}) {
  const palette = resolveRibbonGradient(ribbonLabel)
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E8DFCE] shadow-xs">
      <div
        className={`relative bg-gradient-to-r ${palette.bg} ${palette.text} px-4 py-3 flex items-center justify-between gap-2 transition-colors duration-500`}
      >
        <span
          key={`${ribbonLabel}-${wrapLabel || ''}`}
          aria-hidden="true"
          className="silk-ribbon-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
        <span className="relative z-10 text-[11px] uppercase tracking-[0.2em] font-semibold truncate">
          {ribbonLabel}
        </span>
        {wrapLabel && (
          <span className="relative z-10 text-[10.5px] opacity-85 truncate">{wrapLabel}</span>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
 * #7. Odometer Counting Luxury Brand Trust Stats
 * ============================================================================ */
function OdometerNumber({ target, suffix = '', decimals = 0 }: { target: number; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const inView = useInView(ref, { once: true, amount: 0.2 })
  const [val, setVal] = useState(0)

  useEffect(() => {
    if (!inView) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVal(target)
      return
    }
    const start = performance.now()
    const duration = 1150
    let rafId = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setVal(target * eased)
      if (t < 1) rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [inView, target])

  return (
    <span ref={ref}>
      {decimals > 0 ? val.toFixed(decimals) : Math.round(val)}
      {suffix}
    </span>
  )
}

export function OdometerTrustStats() {
  const stats = [
    { target: 500, suffix: '+', label: 'Curated Hampers Crafted' },
    { target: 28, suffix: '+', label: 'Indian Cities Delivered' },
    { target: 100, suffix: '%', label: 'Hand-Packed in Bengaluru' },
    { target: 4.9, suffix: '★', decimals: 1, label: 'Client Delight Rating' },
  ]

  return (
    <section className="luxury-container pb-14">
      <div className="rounded-3xl bg-white border border-[#E8DFCE] p-6 sm:p-8 grid grid-cols-2 lg:grid-cols-4 gap-5 shadow-[0_12px_34px_-20px_rgba(37,46,23,0.18)]">
        {stats.map((s) => (
          <div key={s.label} className="text-center px-2">
            <p className="font-serif-luxury text-3xl sm:text-4xl font-semibold text-[#252E17]">
              <OdometerNumber target={s.target} suffix={s.suffix} decimals={s.decimals} />
            </p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#929D79] mt-1 font-medium">{s.label}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ============================================================================
 * #8. Apple-Store Style Morphing Mobile Product Header Store
 * ============================================================================ */
export interface MorphingProductInfo {
  title: string
  priceLabel: string
  imageUrl: string
}

interface MobileProductHeaderState {
  product: MorphingProductInfo | null
  visible: boolean
  setProductHeader: (product: MorphingProductInfo | null, visible: boolean) => void
  clearProductHeader: () => void
}

export const useMobileProductHeaderStore = create<MobileProductHeaderState>((set, get) => ({
  product: null,
  visible: false,
  setProductHeader: (product, visible) => {
    const prev = get()
    const sameProduct =
      prev.product?.title === product?.title &&
      prev.product?.priceLabel === product?.priceLabel &&
      prev.product?.imageUrl === product?.imageUrl
    if (prev.visible === visible && sameProduct) return
    set({ product, visible })
  },
  clearProductHeader: () => {
    const prev = get()
    if (!prev.visible && prev.product === null) return
    set({ product: null, visible: false })
  },
}))

/* ============================================================================
 * #9. Frosted Glass Spotlight Search Modal
 * ============================================================================ */
const TRENDING_PILLS = [
  { label: 'Bridesmaid Box', path: '/category/bridesmaid-hampers' },
  { label: 'Under ₹1,500', path: '/shop?max_price=1500' },
  { label: 'Soy Candles', path: '/category/candle-collections' },
  { label: 'Return Gifts', path: '/category/return-gifts' },
  { label: 'Corporate', path: '/corporate-gifting' },
  { label: 'Wedding Hampers', path: '/category/wedding-hampers' },
]

export function SpotlightSearchModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [term, setTerm] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) {
      setTerm('')
      return
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!term.trim()) return
    triggerHaptic(8)
    navigate(`/shop?search=${encodeURIComponent(term.trim())}`)
    setTerm('')
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] bg-[#1B2210]/55 backdrop-blur-md flex items-start justify-center pt-16 sm:pt-24 px-4"
        >
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.25, ease: EASE_LUXURY }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-[#FAF6ED]/95 backdrop-blur-xl border border-[#C6A46B]/55 shadow-[0_28px_70px_rgba(27,34,16,0.4)] overflow-hidden"
          >
            <form onSubmit={submitSearch} className="flex items-center gap-3 px-5 py-4 border-b border-[#E8DFCE] bg-white/80">
              <Search className="w-5 h-5 text-[#C6A46B] shrink-0" />
              <input
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search wedding hampers, candles, bridesmaid boxes..."
                autoFocus
                className="flex-1 bg-transparent text-sm text-[#252E17] focus:outline-none"
              />
              <button
                type="submit"
                className="btn-olive rounded-full px-4 py-1.5 text-xs font-medium shrink-0"
              >
                Search
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="w-8 h-8 rounded-full hover:bg-[#EDE2D2] flex items-center justify-center text-[#6B645A] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            <div className="p-5">
              <p className="text-[10px] uppercase tracking-[0.24em] text-[#929D79] font-semibold mb-3 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C6A46B]" /> Trending Gifting Searches
              </p>
              <div className="flex flex-wrap gap-2">
                {TRENDING_PILLS.map((pill, i) => (
                  <motion.button
                    key={pill.label}
                    type="button"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      triggerHaptic(8)
                      navigate(pill.path)
                      onClose()
                    }}
                    className="rounded-full bg-white hover:bg-[#39451F] hover:text-[#FAF6ED] border border-[#E2D6C1] hover:border-[#39451F] px-3.5 py-1.5 text-xs font-medium text-[#252E17] transition shadow-2xs"
                  >
                    {pill.label}
                  </motion.button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ============================================================================
 * #10. 1-Tap "Surprise Me / Gift Roulette" Card Shuffle
 * ============================================================================ */
export function GiftRouletteButton({
  products,
  onAddToCart,
}: {
  products: Product[]
  onAddToCart: (p: Product) => void
}) {
  const [open, setOpen] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [picked, setPicked] = useState<Product | null>(null)
  const [revealed, setRevealed] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const launchFly = useFlyToBagStore((s) => s.launch)

  const stopSpinTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const closeModal = () => {
    stopSpinTimer()
    setSpinning(false)
    setOpen(false)
  }

  useEffect(() => {
    return () => stopSpinTimer()
  }, [])

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!products.length) return null

  const startSpin = () => {
    stopSpinTimer()
    triggerHaptic(12)
    setOpen(true)
    setSpinning(true)
    setRevealed(false)

    let ticks = 0
    const maxTicks = 11
    intervalRef.current = setInterval(() => {
      ticks += 1
      const candidate = products[Math.floor(Math.random() * products.length)]
      setPicked(candidate)
      triggerHaptic(6)
      if (ticks >= maxTicks) {
        stopSpinTimer()
        setSpinning(false)
        setRevealed(true)
        triggerHaptic(16)
      }
    }, 125)
  }

  return (
    <>
      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.94 }}
        onClick={startSpin}
        className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#252E17] to-[#39451F] text-[#E6D0A2] border border-[#C6A46B]/60 px-4 py-2 text-xs font-medium shadow-sm hover:shadow-md transition"
      >
        <Shuffle className="w-3.5 h-3.5 text-[#E6D0A2]" /> Can&apos;t Decide? Surprise Me
      </motion.button>

      <AnimatePresence>
        {open && picked && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => closeModal()}
            className="fixed inset-0 z-[80] bg-[#1B2210]/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 16 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-3xl bg-[#FAF6ED] border border-[#C6A46B]/60 p-6 text-center shadow-2xl overflow-hidden"
            >
              {revealed && <GoldSparkleBurst />}
              <button
                type="button"
                onClick={() => closeModal()}
                aria-label="Close surprise picker"
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white border border-[#E8DFCE] flex items-center justify-center text-[#252E17]"
              >
                <X className="w-4 h-4" />
              </button>

              <p className="text-[10.5px] uppercase tracking-[0.24em] text-[#C6A46B] font-semibold">
                {spinning ? 'Curating Your Match...' : 'Atelier Handpicked Match'}
              </p>

              <motion.div
                key={picked.id}
                initial={{ scale: 0.94, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.14 }}
                className="mt-4"
              >
                <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E8DFCE] bg-[#EDE2D2]">
                  <img
                    src={resolveMediaUrl(picked.primary_image)}
                    alt={picked.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="font-serif-luxury text-2xl text-[#252E17] mt-4 leading-snug">{picked.title}</h3>
                <p className="text-sm font-semibold text-[#39451F] mt-1">
                  {picked.is_quotation_only || !picked.effective_price
                    ? 'Pricing on Request'
                    : formatINR(picked.effective_price)}
                </p>
              </motion.div>

              <div className="mt-5 flex flex-col gap-2">
                {!picked.is_quotation_only && picked.effective_price && picked.in_stock && (
                  <button
                    type="button"
                    disabled={spinning}
                    onClick={(e) => {
                      triggerHaptic(14)
                      launchFly(picked.primary_image, e.currentTarget)
                      onAddToCart(picked)
                      closeModal()
                    }}
                    className="btn-olive rounded-full py-3 text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" /> Add to Bag
                  </button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={spinning}
                    onClick={startSpin}
                    className="rounded-full bg-white border border-[#C6A46B] text-[#252E17] py-2.5 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#EDE2D2]/60 transition disabled:opacity-40"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#C6A46B]" /> Spin Again
                  </button>
                  <Link
                    to={`/product/${picked.slug}`}
                    onClick={() => setOpen(false)}
                    className="rounded-full border border-[#39451F] text-[#39451F] py-2.5 text-xs font-medium inline-flex items-center justify-center gap-1 hover:bg-[#39451F] hover:text-[#FAF6ED] transition"
                  >
                    Inspect <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/* ============================================================================
 * #11. Ambient Floating Gold Candlelight Motes (GPU-Only CSS Particles)
 * ============================================================================ */
const MOTE_SEEDS = [
  { left: '8%', top: '76%', size: 4, dur: '9s', delay: '0s' },
  { left: '19%', top: '84%', size: 3, dur: '11s', delay: '1.6s' },
  { left: '31%', top: '70%', size: 5, dur: '10s', delay: '0.8s' },
  { left: '46%', top: '88%', size: 3, dur: '12s', delay: '2.4s' },
  { left: '58%', top: '74%', size: 4, dur: '9.5s', delay: '1.1s' },
  { left: '72%', top: '82%', size: 5, dur: '11.5s', delay: '0.4s' },
  { left: '84%', top: '72%', size: 3, dur: '8.8s', delay: '2.1s' },
  { left: '92%', top: '85%', size: 4, dur: '10.5s', delay: '1.4s' },
  { left: '24%', top: '58%', size: 3, dur: '12.5s', delay: '3.2s' },
  { left: '66%', top: '62%', size: 4, dur: '10.8s', delay: '2.8s' },
]

export function CandlelightMotes({ count = 8 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-[1]" aria-hidden="true">
      {MOTE_SEEDS.slice(0, count).map((m, idx) => (
        <span
          key={idx}
          style={
            {
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              '--mote-dur': m.dur,
              '--mote-delay': m.delay,
            } as React.CSSProperties
          }
          className="candlelight-mote absolute rounded-full bg-[#E6D0A2] shadow-[0_0_10px_rgba(230,208,162,0.85)]"
        />
      ))}
    </div>
  )
}

/* ============================================================================
 * #12. Spring-Animated Gold Accordion (Rotating + to ×)
 * ============================================================================ */
export function LuxuryGoldAccordion({
  items,
  defaultOpenIndex = 0,
}: {
  items: { heading: string; body: string }[]
  defaultOpenIndex?: number | null
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(defaultOpenIndex)

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx
        return (
          <div
            key={idx}
            className={`bg-white rounded-2xl border overflow-hidden transition-colors duration-300 shadow-2xs ${
              isOpen ? 'border-[#C6A46B]/80' : 'border-[#E8DFCE]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8)
                setOpenIdx(isOpen ? null : idx)
              }}
              className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-sm text-[#252E17] hover:text-[#39451F] transition"
            >
              <span>{item.heading}</span>
              <motion.span
                animate={{ rotate: isOpen ? 45 : 0 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  isOpen
                    ? 'bg-[#39451F] border-[#39451F] text-[#E6D0A2]'
                    : 'bg-[#FAF6ED] border-[#C6A46B]/50 text-[#C6A46B]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: EASE_LUXURY }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-4 text-xs sm:text-sm text-[#6B645A] leading-relaxed border-t border-[#FAF6ED] pt-3 whitespace-pre-line">
                    {item.body}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}
