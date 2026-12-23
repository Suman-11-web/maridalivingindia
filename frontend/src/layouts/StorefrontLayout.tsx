import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Briefcase,
  Compass,
  Gift,
  Heart,
  Home,
  Info,
  Mail,
  Menu,
  MessageCircle,
  PackageSearch,
  Phone,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react'
import { LotusLogo } from '../components/LotusLogo'
import { CartDrawer } from '../components/CartDrawer'
import { ToastContainer } from '../components/ToastContainer'
import {
  BackToTopButton,
  MobileBottomDock,
  ScrollProgressBar,
  triggerHaptic,
  useScrollIdleVisibility,
} from '../components/LuxuryUI'
import {
  CandlelightMotes,
  FlyToBagLayer,
  LotusCurtainReveal,
  SpotlightSearchModal,
  useMobileProductHeaderStore,
} from '../components/EpicLuxuryUI'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { useSiteSettings } from '../hooks/useSiteSettings'

const OFFICIAL_PHONE_DISPLAY = '+91 63607 46618'
const OFFICIAL_WA_DIGITS = '916360746618'

const NAV_LINKS = [
  { label: 'Home', path: '/', icon: Home, subtitle: 'Curated Atelier' },
  { label: 'Shop', path: '/shop', icon: Store, subtitle: 'All Hampers & Gifts' },
  { label: 'Build Your Hamper', path: '/build-your-hamper', icon: Sparkles, subtitle: '7-Step Bespoke Studio' },
  { label: 'Wedding & Occasions', path: '/wedding-gifting', icon: Gift, subtitle: 'Trousseau & Favours' },
  { label: 'Corporate Gifting', path: '/corporate-gifting', icon: Briefcase, subtitle: 'Bespoke Bulk Orders' },
  { label: 'About Us', path: '/about', icon: Info, subtitle: 'Our Craft & Story' },
  { label: 'Contact', path: '/contact', icon: Mail, subtitle: 'Gifting Concierge' },
]

const QUICK_COLLECTIONS = [
  { label: 'Wedding', path: '/category/wedding-hampers' },
  { label: 'Bridesmaid', path: '/category/bridesmaid-hampers' },
  { label: 'Corporate', path: '/category/corporate-gifting' },
  { label: 'Candles', path: '/category/candle-collections' },
  { label: 'Return Gifts', path: '/category/return-gifts' },
]

export function StorefrontLayout() {
  const { data } = useSiteSettings()
  const settings = data?.settings
  const openDrawer = useCartStore((s) => s.openDrawer)
  const cartCount = useCartStore((s) => s.itemCount())
  const wishlistCount = useWishlistStore((s) => s.productIds.length)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const dockVisible = useScrollIdleVisibility(300, 36)
  const morphProduct = useMobileProductHeaderStore((s) => s.product)
  const morphVisible = useMobileProductHeaderStore((s) => s.visible)
  const clearProductHeader = useMobileProductHeaderStore((s) => s.clearProductHeader)
  const location = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    if (!location.pathname.startsWith('/product/')) {
      clearProductHeader()
    }
  }, [location.pathname, clearProductHeader])

  if (settings?.maintenance_mode) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6ED] px-6 text-center">
        <LotusLogo />
        <h1 className="font-serif-luxury text-4xl text-[#252E17] mt-8">Atelier Under Curation</h1>
        <p className="mt-3 max-w-md text-[#6B645A]">{settings.maintenance_message}</p>
      </div>
    )
  }

  const rawWa = (settings?.whatsapp_number || '').replace(/\D/g, '')
  const waNumber = rawWa && rawWa !== '919845000000' ? rawWa : OFFICIAL_WA_DIGITS
  const displayPhone =
    settings?.contact_phone && !settings.contact_phone.includes('98450')
      ? settings.contact_phone
      : OFFICIAL_PHONE_DISPLAY

  const isActivePath = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname === path || location.pathname.startsWith(`${path}/`)
  }

  const hasMobileStickyBar =
    location.pathname.startsWith('/product/') ||
    location.pathname === '/build-your-hamper' ||
    location.pathname === '/wedding-gifting' ||
    location.pathname === '/corporate-gifting'

  const showMobileDock =
    !hasMobileStickyBar &&
    location.pathname !== '/checkout' &&
    location.pathname !== '/cart'

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6ED] text-[#29251F]">
      <LotusCurtainReveal />
      <FlyToBagLayer />
      <ScrollProgressBar />
      {/* Luxury Top Utility Announcement Strip */}
      {settings?.announcement_bar_enabled !== false && (
        <div
          style={{ backgroundColor: 'var(--color-olive)', color: 'var(--color-ivory)' }}
          className="text-[11px] py-2 px-4 border-b border-[#C6A46B]/20"
        >
          <div className="luxury-container flex flex-wrap items-center justify-center md:justify-between gap-x-6 gap-y-1">
            <span className="inline-flex items-center gap-1.5 tracking-wide">
              <Truck className="w-3.5 h-3.5 text-[#C6A46B]" /> Free Shipping on Orders Above ₹1,499
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 tracking-wide">
              <Gift className="w-3.5 h-3.5 text-[#C6A46B]" /> Customised Luxury Hampers
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 tracking-wide">
              <Briefcase className="w-3.5 h-3.5 text-[#C6A46B]" /> Corporate &amp; Bulk Orders
            </span>
            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent('Hello Mrida Living India, I would love to enquire about your gift hampers.')}`}
              target="_blank"
              rel="noreferrer"
              className="hidden lg:inline-flex items-center gap-1.5 hover:text-[#E6D0A2] transition"
            >
              <Phone className="w-3.5 h-3.5 text-[#C6A46B]" /> {displayPhone}
            </a>
          </div>
        </div>
      )}

      {/* Glassmorphic Animated Sticky Navigation */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#FAF6ED]/88 backdrop-blur-xl shadow-[0_12px_32px_-18px_rgba(37,46,23,0.28)] border-b border-[#C6A46B]/45'
            : 'bg-[#FAF6ED]/95 backdrop-blur-md border-b border-[#E8DFCE]'
        }`}
      >
        <div className={`luxury-container flex items-center justify-between gap-2 xl:gap-4 transition-all duration-300 ${scrolled ? 'h-16 lg:h-20' : 'h-20'}`}>
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                triggerHaptic(8)
                setMobileOpen(true)
              }}
              className="lg:hidden w-10 h-10 rounded-full border border-[#E2D6C1] bg-white/80 flex items-center justify-center text-[#252E17] hover:border-[#C6A46B] hover:text-[#39451F] transition shadow-2xs shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </motion.button>

            <div className="relative min-w-0 flex items-center">
              <AnimatePresence mode="wait" initial={false}>
                {morphVisible && morphProduct ? (
                  <motion.button
                    type="button"
                    key="morph-pdp-header"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    className="lg:hidden flex items-center gap-2.5 min-w-0 max-w-[195px] sm:max-w-[260px] text-left"
                  >
                    <img
                      src={morphProduct.imageUrl}
                      alt={morphProduct.title}
                      className="w-8 h-8 rounded-lg object-cover border border-[#C6A46B]/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-serif-luxury font-semibold text-[#252E17] truncate leading-tight">
                        {morphProduct.title}
                      </p>
                      <p className="text-[11px] font-semibold text-[#39451F] leading-tight">
                        {morphProduct.priceLabel}
                      </p>
                    </div>
                  </motion.button>
                ) : null}
              </AnimatePresence>
              <Link
                to="/"
                aria-label="Mrida Living India Home"
                className={`shrink-0 min-w-0 ${morphVisible && morphProduct ? 'hidden lg:block' : 'block'}`}
              >
                <LotusLogo fullName={location.pathname === '/'} />
              </Link>
            </div>
          </div>

          {/* Premium Animated Desktop Pill Navigation */}
          <nav
            className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-white/75 backdrop-blur-md px-1.5 xl:px-2 py-1.5 rounded-full border border-[#E6D9C2] shadow-[0_4px_20px_-14px_rgba(37,46,23,0.22)] shrink-0"
            aria-label="Main navigation"
          >
            {NAV_LINKS.map((link) => {
              const active = isActivePath(link.path)
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`relative px-2.5 xl:px-3.5 py-2 rounded-full text-[11.5px] xl:text-[12.5px] font-medium tracking-[0.015em] whitespace-nowrap transition-colors duration-200 ${
                    active ? 'text-[#FAF6ED]' : 'text-[#2E2922] hover:text-[#39451F]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#39451F] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {link.path === '/build-your-hamper' && (
                      <Sparkles className={`w-3.5 h-3.5 ${active ? 'text-[#E6D0A2]' : 'text-[#C6A46B]'}`} />
                    )}
                    {link.label}
                  </span>
                </Link>
              )
            })}
          </nav>

          {/* Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                triggerHaptic(8)
                setSearchOpen(true)
              }}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#29251F] hover:bg-[#EDE2D2]/60 hover:text-[#39451F] transition"
              aria-label="Search products"
            >
              <Search className="w-[18px] h-[18px]" />
            </motion.button>
            <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}>
              <Link
                to="/shop?wishlist=true"
                className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#29251F] hover:bg-[#EDE2D2]/60 hover:text-[#39451F] transition"
                aria-label="Wishlist"
              >
                <Heart className="w-[18px] h-[18px]" />
                {wishlistCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C6A46B] text-[#252E17] text-[10px] font-semibold flex items-center justify-center shadow-xs"
                  >
                    {wishlistCount}
                  </motion.span>
                )}
              </Link>
            </motion.div>
            <motion.button
              data-bag-target="desktop"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                triggerHaptic(8)
                openDrawer()
              }}
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#29251F] hover:bg-[#EDE2D2]/60 hover:text-[#39451F] transition"
              aria-label="Open shopping bag"
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                  className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#39451F] text-[#FAF6ED] text-[10px] font-semibold flex items-center justify-center shadow-xs"
                >
                  {cartCount}
                </motion.span>
              )}
            </motion.button>
          </div>
        </div>
      </header>

      {/* Frosted Glass Spotlight Search Modal */}
      <SpotlightSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Ultra-Premium Animated Mobile Navigation Drawer (Swipe Left to Close) */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#1B2210]/55 backdrop-blur-[3px] z-50 lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              drag="x"
              dragConstraints={{ left: -340, right: 0 }}
              dragElastic={{ left: 0.12, right: 0.04 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -85 || info.velocity.x < -450) {
                  triggerHaptic(8)
                  setMobileOpen(false)
                }
              }}
              className="fixed left-0 top-0 bottom-0 w-[330px] max-w-[88vw] bg-[#FAF6ED] z-50 flex flex-col lg:hidden shadow-2xl border-r border-[#C6A46B]/30 overflow-hidden"
            >
              {/* Luxury Dark Olive Drawer Header */}
              <div className="bg-[#252E17] text-[#FAF6ED] px-6 py-5 flex items-center justify-between border-b border-[#C6A46B]/30">
                <div className="min-w-0">
                  <LotusLogo light fullName={location.pathname === '/'} />
                  <p className="text-[10px] tracking-[0.22em] uppercase text-[#C6A46B] mt-2">
                    Your Vision, Beautifully Curated.
                  </p>
                </div>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-full border border-[#C6A46B]/40 bg-white/5 flex items-center justify-center text-[#FAF6ED] hover:bg-[#C6A46B] hover:text-[#252E17] transition"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              {/* Scrollable Editorial Navigation Links */}
              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
                <nav className="space-y-1.5" aria-label="Mobile navigation">
                  {NAV_LINKS.map((link, idx) => {
                    const active = isActivePath(link.path)
                    const Icon = link.icon
                    return (
                      <motion.div
                        key={link.path}
                        initial={{ opacity: 0, x: -18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.05 + idx * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <Link
                          to={link.path}
                          onClick={() => setMobileOpen(false)}
                          className={`group flex items-center justify-between px-3.5 py-3 rounded-xl transition-all duration-200 ${
                            active
                              ? 'bg-[#39451F] text-[#FAF6ED] shadow-sm'
                              : 'bg-white/70 hover:bg-white text-[#252E17] border border-transparent hover:border-[#E2D6C1]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
                                active
                                  ? 'bg-[#C6A46B]/20 text-[#E6D0A2]'
                                  : 'bg-[#F3ECE0] text-[#39451F] group-hover:bg-[#39451F] group-hover:text-[#FAF6ED]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="font-serif-luxury text-[19px] leading-tight font-medium">
                                {link.label}
                              </p>
                              <p
                                className={`text-[10.5px] tracking-wide ${
                                  active ? 'text-[#EDE2D2]/80' : 'text-[#8B8175]'
                                }`}
                              >
                                {link.subtitle}
                              </p>
                            </div>
                          </div>
                          <ArrowRight
                            className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 ${
                              active ? 'text-[#E6D0A2]' : 'text-[#C6A46B]'
                            }`}
                          />
                        </Link>
                      </motion.div>
                    )
                  })}
                </nav>

                {/* Quick Collection Pills */}
                <div className="pt-4 border-t border-[#E8DFCE]">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#8B8175] font-semibold mb-2.5 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#C6A46B]" /> Quick Collections
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_COLLECTIONS.map((col) => (
                      <Link
                        key={col.path}
                        to={col.path}
                        onClick={() => setMobileOpen(false)}
                        className="px-3 py-1.5 rounded-full bg-white border border-[#E2D6C1] text-[11px] font-medium text-[#252E17] hover:border-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] transition"
                      >
                        {col.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              {/* Drawer Concierge Footer */}
              <div className="p-4 bg-[#F3ECE0] border-t border-[#E2D6C1] space-y-2.5">
                <Link
                  to="/track-order"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E2D6C1] text-xs font-semibold uppercase tracking-widest text-[#252E17] flex items-center justify-center gap-2 hover:border-[#39451F] transition"
                >
                  <PackageSearch className="w-4 h-4 text-[#C6A46B]" /> Track Your Order
                </Link>
                <a
                  href={`https://wa.me/${waNumber}?text=${encodeURIComponent('Hello Mrida Living India, I would love to enquire about custom gift hampers.')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] text-xs font-medium flex items-center justify-center gap-2 shadow-xs transition"
                >
                  <MessageCircle className="w-4 h-4 text-[#E6D0A2]" /> WhatsApp Concierge · {displayPhone}
                </a>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Luxury Footer (Public Only — No Admin Link) */}
      <footer
        style={{ backgroundColor: 'var(--color-forest)', color: 'var(--color-ivory)' }}
        className={`relative overflow-hidden mt-20 ${showMobileDock ? 'pb-20 lg:pb-0' : ''}`}
      >
        <CandlelightMotes count={8} />
        <div className="luxury-container relative z-10 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <LotusLogo light fullName={location.pathname === '/'} />
            <p className="mt-4 text-sm text-[#EDE2D2]/80 leading-relaxed">
              {settings?.footer_about ||
                'Luxury gifting house crafting bespoke wedding hampers, corporate ensembles, artisanal soy candles, and return gifts delivered across India.'}
            </p>
            <p className="mt-3 text-xs text-[#C6A46B] tracking-wider uppercase">
              {settings?.tagline || 'Your Vision, Beautifully Curated.'}
            </p>
          </div>

          <div>
            <h3 className="font-serif-luxury text-xl text-[#C6A46B] mb-4">Collections</h3>
            <ul className="space-y-2.5 text-sm text-[#EDE2D2]/85">
              <li><Link to="/category/wedding-hampers" className="hover:text-[#C6A46B] transition">Wedding Hampers</Link></li>
              <li><Link to="/category/bridesmaid-hampers" className="hover:text-[#C6A46B] transition">Bridesmaid Hampers</Link></li>
              <li><Link to="/category/corporate-gifting" className="hover:text-[#C6A46B] transition">Corporate Gifting</Link></li>
              <li><Link to="/category/candle-collections" className="hover:text-[#C6A46B] transition">Candle Collections</Link></li>
              <li><Link to="/category/return-gifts" className="hover:text-[#C6A46B] transition">Return Gifts</Link></li>
              <li><Link to="/category/festive-hampers" className="hover:text-[#C6A46B] transition">Festive Hampers</Link></li>
              <li><Link to="/build-your-hamper" className="hover:text-[#C6A46B] transition">Build Your Own Hamper</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif-luxury text-xl text-[#C6A46B] mb-4">Concierge &amp; Policies</h3>
            <ul className="space-y-2.5 text-sm text-[#EDE2D2]/85">
              <li><Link to="/track-order" className="hover:text-[#C6A46B] transition">Track Your Order</Link></li>
              <li><Link to="/feedback" className="hover:text-[#C6A46B] transition">Customer Feedback</Link></li>
              <li><Link to="/wedding-gifting" className="hover:text-[#C6A46B] transition">Wedding Bulk Enquiries</Link></li>
              <li><Link to="/corporate-gifting" className="hover:text-[#C6A46B] transition">Corporate Bulk Enquiries</Link></li>
              <li><Link to="/faq" className="hover:text-[#C6A46B] transition">FAQs</Link></li>
              <li><Link to="/legal/shipping-policy" className="hover:text-[#C6A46B] transition">Shipping Policy</Link></li>
              <li><Link to="/legal/cancellation-policy" className="hover:text-[#C6A46B] transition">Cancellation Policy</Link></li>
              <li><Link to="/legal/refund-and-return-policy" className="hover:text-[#C6A46B] transition">Refund &amp; Return Policy</Link></li>
              <li><Link to="/legal/privacy-policy" className="hover:text-[#C6A46B] transition">Privacy Policy</Link></li>
              <li><Link to="/legal/terms-and-conditions" className="hover:text-[#C6A46B] transition">Terms &amp; Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif-luxury text-xl text-[#C6A46B] mb-4">Gifting Concierge</h3>
            <p className="text-sm text-[#EDE2D2]/80 leading-relaxed">
              Pan-India delivery for weddings, corporate gifting, and bespoke celebrations.
            </p>
            <p className="mt-2.5 text-sm text-[#EDE2D2]">
              WhatsApp &amp; Phone:{' '}
              <a
                href={`https://wa.me/${waNumber}`}
                target="_blank"
                rel="noreferrer"
                className="text-[#E6D0A2] hover:underline"
              >
                {displayPhone}
              </a>
            </p>
            {settings?.contact_email && (
              <p className="mt-1 text-sm text-[#EDE2D2]">Email: {settings.contact_email}</p>
            )}
            <p className="mt-2 text-xs text-[#929D79]">{settings?.business_hours || 'Mon – Sat · 10:00 AM – 7:00 PM IST'}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/contact"
                className="rounded-full border border-[#C6A46B] text-[#FAF6ED] hover:bg-[#C6A46B] hover:text-[#252E17] px-5 py-2 text-xs tracking-wider uppercase transition"
              >
                Get in Touch
              </Link>
              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent('Hello Mrida Living India, I would love to enquire about luxury gift hampers.')}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-[#39451F] border border-[#C6A46B]/50 text-[#FAF6ED] hover:bg-[#C6A46B] hover:text-[#252E17] px-4 py-2 text-xs tracking-wider uppercase inline-flex items-center gap-1.5 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
            </div>
          </div>
        </div>
        <div className="relative z-10 border-t border-white/10 py-5 text-center text-xs text-[#929D79]">
          © {new Date().getFullYear()} {settings?.brand_name || 'Mrida Living India'}. All rights reserved.
        </div>
      </footer>

      {/* Floating WhatsApp Concierge Button (hidden on mobile when Bottom Dock includes Chat) */}
      <motion.a
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        href={`https://wa.me/${waNumber}?text=${encodeURIComponent('Hello Mrida Living India, I would love to enquire about luxury gift hampers.')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className={`fixed right-5 sm:right-6 z-40 w-13 h-13 rounded-full bg-[#39451F] text-[#FAF6ED] border border-[#C6A46B] shadow-xl items-center justify-center hover:bg-[#252E17] transition-all ${
          showMobileDock ? 'hidden lg:flex bottom-6' : hasMobileStickyBar ? 'flex bottom-24 lg:bottom-6' : 'flex bottom-6'
        }`}
      >
        <MessageCircle className="w-6 h-6" />
      </motion.a>

      <BackToTopButton lifted={hasMobileStickyBar || (showMobileDock && dockVisible)} />

      {showMobileDock && (
        <MobileBottomDock
          pathname={location.pathname}
          cartCount={cartCount}
          onOpenBag={openDrawer}
          waUrl={`https://wa.me/${waNumber}?text=${encodeURIComponent('Hello Mrida Living India, I would love to enquire about luxury gift hampers.')}`}
          visible={dockVisible}
        />
      )}

      <ToastContainer />
      <CartDrawer />
    </div>
  )
}
