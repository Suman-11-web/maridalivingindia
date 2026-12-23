import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Sparkles, Trash2, Truck, X } from 'lucide-react'
import { useCartStore } from '../stores/cartStore'
import { formatINR, resolveMediaUrl } from '../services/api'
import { triggerHaptic } from './LuxuryUI'

const FREE_SHIPPING_THRESHOLD = 1499

export function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, subtotal } = useCartStore()
  const sub = subtotal()
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - sub)
  const freeShippingPct = Math.min(100, Math.round((sub / FREE_SHIPPING_THRESHOLD) * 100))

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            className="fixed inset-0 bg-[#1B2210]/45 backdrop-blur-[3px] z-50"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            drag="x"
            dragConstraints={{ left: 0, right: 420 }}
            dragElastic={{ left: 0.04, right: 0.14 }}
            onDragEnd={(_, info) => {
              if (info.offset.x > 85 || info.velocity.x > 450) {
                triggerHaptic(8)
                closeDrawer()
              }
            }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-[#FAF6ED] z-50 shadow-[0_24px_60px_rgba(27,34,16,0.28)] sm:rounded-l-3xl flex flex-col overflow-hidden"
            aria-label="Shopping bag"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-white/80 backdrop-blur-md border-b border-[#E8DFCE] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#39451F]/10 text-[#39451F] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-serif-luxury text-2xl text-[#252E17] leading-none">Your Curated Bag</h2>
                  <p className="text-[11px] text-[#929D79] mt-0.5">
                    {items.reduce((s, i) => s + i.quantity, 0)} {items.reduce((s, i) => s + i.quantity, 0) === 1 ? 'creation' : 'creations'} selected
                  </p>
                </div>
              </div>
              <button
                onClick={closeDrawer}
                className="w-9 h-9 rounded-full border border-[#E8DFCE] bg-white flex items-center justify-center text-[#29251F] hover:border-[#39451F] hover:text-[#39451F] transition"
                aria-label="Close bag"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Free Shipping Progress Strip */}
            {items.length > 0 && (
              <div
                className={`px-6 py-3 border-b border-[#E8DFCE] transition-colors duration-300 ${
                  remainingForFree === 0
                    ? 'bg-gradient-to-r from-[#F5EFE2] via-[#FAF2DF] to-[#F5EFE2]'
                    : 'bg-[#F5EFE2]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[#252E17] font-medium">
                    {remainingForFree === 0 ? (
                      <Sparkles className="w-3.5 h-3.5 text-[#C6A46B]" />
                    ) : (
                      <Truck className="w-3.5 h-3.5 text-[#C6A46B]" />
                    )}
                    {remainingForFree === 0
                      ? 'Complimentary shipping unlocked!'
                      : `Add ${formatINR(remainingForFree)} more for complimentary shipping`}
                  </span>
                  <span className="text-[#929D79] font-semibold">{freeShippingPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E8DFCE] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${freeShippingPct}%` }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-gradient-to-r from-[#39451F] via-[#8E7745] to-[#C6A46B]"
                  />
                </div>
              </div>
            )}

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3.5">
              {items.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center py-16 px-4"
                >
                  <div className="w-16 h-16 rounded-full bg-white border border-[#E8DFCE] flex items-center justify-center mx-auto mb-4 shadow-xs">
                    <ShoppingBag className="w-7 h-7 text-[#C6A46B]" />
                  </div>
                  <p className="font-serif-luxury text-3xl text-[#252E17]">Your bag is empty</p>
                  <p className="text-xs text-[#6B645A] mt-2 leading-relaxed max-w-xs mx-auto">
                    Explore our curated luxury hampers or craft a bespoke gift box with custom ribbons and calligraphy notes.
                  </p>
                  <div className="mt-7 flex flex-col gap-2.5">
                    <Link
                      to="/shop"
                      onClick={closeDrawer}
                      className="btn-olive rounded-full py-3.5 text-xs tracking-[0.18em] uppercase shadow-sm"
                    >
                      Explore Collections
                    </Link>
                    <Link
                      to="/build-your-hamper"
                      onClick={closeDrawer}
                      className="rounded-full border border-[#39451F] text-[#39451F] py-3.5 text-xs tracking-[0.18em] uppercase hover:bg-[#39451F] hover:text-[#FAF6ED] transition inline-flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Build Your Own Hamper
                    </Link>
                  </div>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {items.map((item) => (
                    <motion.div
                      key={item.localId}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                      className="flex gap-3.5 p-3.5 bg-white border border-[#E8DFCE] rounded-2xl shadow-[0_6px_20px_rgba(37,46,23,0.04)]"
                    >
                      <img
                        src={resolveMediaUrl(item.image_url)}
                        alt={item.title}
                        className="w-20 h-20 object-cover rounded-xl shrink-0 border border-[#EDE2D2]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif-luxury text-[17px] font-medium text-[#252E17] leading-snug">
                            {item.title}
                          </h3>
                          <button
                            onClick={() => {
                              triggerHaptic(12)
                              removeItem(item.localId)
                            }}
                            className="p-1 rounded-full text-[#929D79] hover:text-red-700 hover:bg-red-50 transition"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {item.variant_label && (
                          <p className="text-[11px] text-[#6B645A] mt-0.5">{item.variant_label}</p>
                        )}
                        {item.packaging_label && (
                          <p className="text-[11px] text-[#929D79]">
                            Packaging: {item.packaging_label}
                            {item.packaging_price > 0 ? ` (+${formatINR(item.packaging_price)})` : ''}
                          </p>
                        )}
                        {item.hamper && (
                          <p className="text-[11px] text-[#6B645A] mt-0.5">
                            {item.hamper.items.length} curated items · {item.hamper.ribbon_color}
                          </p>
                        )}
                        {item.gift_message && (
                          <p className="text-[11px] italic text-[#6B645A] truncate mt-0.5">
                            “{item.gift_message}”
                          </p>
                        )}
                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-full border border-[#E8DFCE] bg-[#FAF6ED]/70 p-0.5">
                            <button
                              onClick={() => {
                                triggerHaptic(8)
                                updateQuantity(item.localId, item.quantity - 1)
                              }}
                              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white transition"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-semibold text-[#252E17]">{item.quantity}</span>
                            <button
                              onClick={() => {
                                triggerHaptic(8)
                                updateQuantity(item.localId, item.quantity + 1)
                              }}
                              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white transition"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-[#252E17]">
                            {formatINR((item.unit_price + (item.packaging_price || 0)) * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="p-5 sm:p-6 border-t border-[#E8DFCE] bg-white space-y-3.5 shadow-[0_-10px_30px_rgba(37,46,23,0.04)]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-widest text-[#6B645A]">Estimated Subtotal</span>
                  <motion.span
                    key={sub}
                    initial={{ scale: 1.07, color: '#C6A46B' }}
                    animate={{ scale: 1, color: '#252E17' }}
                    transition={{ duration: 0.28 }}
                    className="font-serif-luxury font-semibold text-2xl text-[#252E17]"
                  >
                    {formatINR(sub)}
                  </motion.span>
                </div>
                <p className="text-[11px] text-[#929D79] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#39451F] shrink-0" />
                  Shipping, coupons & final totals are verified by our server at checkout.
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/cart"
                    onClick={closeDrawer}
                    className="rounded-full border border-[#39451F] text-[#39451F] py-3 text-center text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#FAF6ED] transition"
                  >
                    View Bag
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={closeDrawer}
                    className="btn-olive rounded-full py-3 text-center text-xs font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    Checkout <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
