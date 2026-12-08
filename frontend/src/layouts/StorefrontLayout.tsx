import { useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Briefcase, Gift, Heart, Menu, MessageCircle, Phone, Search, ShoppingBag, Truck, X } from 'lucide-react'
import { LotusLogo } from '../components/LotusLogo'
import { CartDrawer } from '../components/CartDrawer'
import { ToastContainer } from '../components/ToastContainer'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { useSiteSettings } from '../hooks/useSiteSettings'

export function StorefrontLayout() {
  const { data } = useSiteSettings()
  const settings = data?.settings
  const openDrawer = useCartStore((s) => s.openDrawer)
  const cartCount = useCartStore((s) => s.itemCount())
  const wishlistCount = useWishlistStore((s) => s.productIds.length)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const navigate = useNavigate()

  const navLinks = [
    { label: 'Home', path: '/' },
    { label: 'Corporate Gifting', path: '/corporate-gifting' },
    { label: 'Wedding & Occasions', path: '/wedding-gifting' },
    { label: 'Build Your Hamper', path: '/build-your-hamper' },
    { label: 'Shop', path: '/shop' },
    { label: 'About Us', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ]

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchTerm.trim())}`)
      setSearchOpen(false)
      setSearchTerm('')
    }
  }

  if (settings?.maintenance_mode) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6ED] px-6 text-center">
        <LotusLogo />
        <h1 className="font-serif-luxury text-4xl text-[#252E17] mt-8">Atelier Under Curation</h1>
        <p className="mt-3 max-w-md text-[#6B645A]">{settings.maintenance_message}</p>
      </div>
    )
  }

  const waNumber = (settings?.whatsapp_number || '919845000000').replace(/\D/g, '')

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6ED] text-[#29251F]">
      {/* Reference-Matched Top Utility Announcement Strip */}
      {settings?.announcement_bar_enabled !== false && (
        <div style={{ backgroundColor: 'var(--color-olive)', color: 'var(--color-ivory)' }} className="text-[11px] py-2 px-4">
          <div className="luxury-container flex flex-wrap items-center justify-center md:justify-between gap-x-6 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#C6A46B]" /> Free Shipping on Orders Above ₹1,499
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#C6A46B]" /> Customised Hampers
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#C6A46B]" /> Corporate & Bulk Orders
            </span>
            {settings?.contact_phone && (
              <span className="hidden lg:inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#C6A46B]" /> {settings.contact_phone}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Luminous Warm Ivory Sticky Navigation */}
      <header className="sticky top-0 z-40 bg-[#FAF6ED]/95 backdrop-blur-md border-b border-[#E8DFCE]">
        <div className="luxury-container h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#252E17]"
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <Link to="/" aria-label="Mrida Living India Home">
              <LotusLogo />
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="text-[13px] font-medium text-[#29251F] hover:text-[#39451F] transition relative py-1 after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-[1.5px] after:bg-[#C6A46B] hover:after:w-full after:transition-all"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="p-2 text-[#29251F] hover:text-[#39451F]"
              aria-label="Search products"
            >
              <Search className="w-5 h-5" />
            </button>
            <Link
              to="/shop?wishlist=true"
              className="relative p-2 text-[#29251F] hover:text-[#39451F]"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C6A46B] text-[#252E17] text-[10px] font-semibold flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <button
              onClick={openDrawer}
              className="relative p-2 text-[#29251F] hover:text-[#39451F]"
              aria-label="Open shopping bag"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#39451F] text-[#FAF6ED] text-[10px] font-semibold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {searchOpen && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleSearch}
              className="border-t border-[#E8DFCE] bg-white overflow-hidden"
            >
              <div className="luxury-container py-3 flex items-center gap-3">
                <Search className="w-4 h-4 text-[#929D79]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search wedding hampers, bridesmaid boxes, scented candles, corporate gifts..."
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                  autoFocus
                />
                <button type="submit" className="rounded-full bg-[#39451F] text-[#FAF6ED] px-5 py-1.5 text-xs font-medium">
                  Search
                </button>
                <button type="button" onClick={() => setSearchOpen(false)} className="p-1 text-[#6B645A]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/45 z-50 lg:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="fixed left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FAF6ED] z-50 p-6 flex flex-col lg:hidden"
            >
              <div className="flex items-center justify-between pb-5 border-b border-[#E8DFCE]">
                <LotusLogo />
                <button onClick={() => setMobileOpen(false)} aria-label="Close menu">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-3.5">
                {navLinks.map((l) => (
                  <Link
                    key={l.path}
                    to={l.path}
                    onClick={() => setMobileOpen(false)}
                    className="font-serif-luxury text-2xl text-[#252E17] hover:text-[#C6A46B]"
                  >
                    {l.label}
                  </Link>
                ))}
                <Link to="/track-order" onClick={() => setMobileOpen(false)} className="text-xs uppercase tracking-widest text-[#39451F] pt-4 border-t border-[#E8DFCE]">
                  Track Your Order
                </Link>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Luxury Footer */}
      <footer style={{ backgroundColor: 'var(--color-forest)', color: 'var(--color-ivory)' }} className="mt-20">
        <div className="luxury-container py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <LotusLogo light />
            <p className="mt-4 text-sm text-[#EDE2D2]/80 leading-relaxed">
              {settings?.footer_about ||
                'Bengaluru-based luxury gifting house crafting bespoke wedding hampers, corporate ensembles, artisanal soy candles, and return gifts.'}
            </p>
            <p className="mt-3 text-xs text-[#C6A46B] tracking-wider uppercase">
              {settings?.tagline || 'Your Vision, Beautifully Curated.'}
            </p>
          </div>

          <div>
            <h3 className="font-serif-luxury text-xl text-[#C6A46B] mb-4">Collections</h3>
            <ul className="space-y-2.5 text-sm text-[#EDE2D2]/85">
              <li><Link to="/category/wedding-hampers" className="hover:text-[#C6A46B]">Wedding Hampers</Link></li>
              <li><Link to="/category/bridesmaid-hampers" className="hover:text-[#C6A46B]">Bridesmaid Hampers</Link></li>
              <li><Link to="/category/corporate-gifting" className="hover:text-[#C6A46B]">Corporate Gifting</Link></li>
              <li><Link to="/category/candle-collections" className="hover:text-[#C6A46B]">Candle Collections</Link></li>
              <li><Link to="/category/return-gifts" className="hover:text-[#C6A46B]">Return Gifts</Link></li>
              <li><Link to="/category/festive-hampers" className="hover:text-[#C6A46B]">Festive Hampers</Link></li>
              <li><Link to="/build-your-hamper" className="hover:text-[#C6A46B]">Build Your Own Hamper</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif-luxury text-xl text-[#C6A46B] mb-4">Concierge & Policies</h3>
            <ul className="space-y-2.5 text-sm text-[#EDE2D2]/85">
              <li><Link to="/track-order" className="hover:text-[#C6A46B]">Track Your Order</Link></li>
              <li><Link to="/wedding-gifting" className="hover:text-[#C6A46B]">Wedding Bulk Enquiries</Link></li>
              <li><Link to="/corporate-gifting" className="hover:text-[#C6A46B]">Corporate Bulk Enquiries</Link></li>
              <li><Link to="/faq" className="hover:text-[#C6A46B]">FAQs</Link></li>
              <li><Link to="/legal/shipping-policy" className="hover:text-[#C6A46B]">Shipping Policy</Link></li>
              <li><Link to="/legal/cancellation-policy" className="hover:text-[#C6A46B]">Cancellation Policy</Link></li>
              <li><Link to="/legal/refund-and-return-policy" className="hover:text-[#C6A46B]">Refund & Return Policy</Link></li>
              <li><Link to="/legal/privacy-policy" className="hover:text-[#C6A46B]">Privacy Policy</Link></li>
              <li><Link to="/legal/terms-and-conditions" className="hover:text-[#C6A46B]">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif-luxury text-xl text-[#C6A46B] mb-4">Bengaluru Atelier</h3>
            <p className="text-sm text-[#EDE2D2]/80 leading-relaxed">
              {settings?.studio_address || 'Indiranagar, Bengaluru, Karnataka, India'}
            </p>
            {settings?.contact_phone && <p className="mt-2 text-sm text-[#EDE2D2]">Phone: {settings.contact_phone}</p>}
            {settings?.contact_email && <p className="mt-1 text-sm text-[#EDE2D2]">Email: {settings.contact_email}</p>}
            <p className="mt-2 text-xs text-[#929D79]">{settings?.business_hours}</p>
            <div className="mt-5 flex items-center gap-3">
              <Link to="/contact" className="rounded-full border border-[#C6A46B] text-[#FAF6ED] hover:bg-[#C6A46B] hover:text-[#252E17] px-5 py-2 text-xs tracking-wider uppercase transition">
                Get in Touch
              </Link>
              <Link to="/admin/login" className="text-[11px] text-[#929D79] hover:text-[#FAF6ED] underline">
                Admin Studio
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-[#929D79]">
          © {new Date().getFullYear()} {settings?.brand_name || 'Mrida Living India'}. All rights reserved. Crafted in Bengaluru.
        </div>
      </footer>

      <a
        href={`https://wa.me/${waNumber}?text=${encodeURIComponent('Hello Mrida Living India, I would love to enquire about luxury gift hampers.')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-6 right-6 z-40 w-13 h-13 rounded-full bg-[#39451F] text-[#FAF6ED] border border-[#C6A46B] shadow-lg flex items-center justify-center hover:bg-[#252E17] transition hover:scale-105"
      >
        <MessageCircle className="w-6 h-6" />
      </a>

      <ToastContainer />
      <CartDrawer />
    </div>
  )
}
