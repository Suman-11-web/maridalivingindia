import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react'
import { useCartStore } from '../stores/cartStore'
import { formatINR } from '../services/api'

export function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, subtotal } = useCartStore()
  const sub = subtotal()

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            className="fixed inset-0 bg-black/45 z-50"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-[#FAF6ED] z-50 shadow-2xl flex flex-col"
            aria-label="Shopping bag"
          >
            <div className="px-6 py-5 border-b border-[#EDE2D2] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#39451F]" />
                <h2 className="font-serif-luxury text-2xl text-[#252E17]">Your Curated Bag</h2>
              </div>
              <button
                onClick={closeDrawer}
                className="p-2 text-[#29251F] hover:text-[#39451F]"
                aria-label="Close bag"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {items.length === 0 ? (
                <div className="text-center py-16">
                  <ShoppingBag className="w-10 h-10 mx-auto text-[#C6A46B] mb-3" />
                  <p className="font-serif-luxury text-2xl text-[#252E17]">Your bag is empty</p>
                  <p className="text-sm text-[#6B645A] mt-1">
                    Explore our curated hampers or craft a bespoke gift box.
                  </p>
                  <div className="mt-6 flex flex-col gap-2.5">
                    <Link
                      to="/shop"
                      onClick={closeDrawer}
                      className="btn-olive py-3 text-xs tracking-[0.18em] uppercase"
                    >
                      Explore Collections
                    </Link>
                    <Link
                      to="/build-your-hamper"
                      onClick={closeDrawer}
                      className="border border-[#39451F] text-[#39451F] py-3 text-xs tracking-[0.18em] uppercase hover:bg-[#39451F] hover:text-[#FAF6ED] transition"
                    >
                      Build Your Own Hamper
                    </Link>
                  </div>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.localId}
                    className="flex gap-4 p-3.5 bg-white border border-[#EDE2D2] rounded-sm"
                  >
                    <img
                      src={item.image_url || '/images/hero/hero-olive-hamper.webp'}
                      alt={item.title}
                      className="w-20 h-20 object-cover rounded-xs shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif-luxury text-base font-medium text-[#252E17] leading-snug">
                          {item.title}
                        </h3>
                        <button
                          onClick={() => removeItem(item.localId)}
                          className="text-[#929D79] hover:text-red-700"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {item.variant_label && (
                        <p className="text-xs text-[#6B645A] mt-0.5">{item.variant_label}</p>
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
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#EDE2D2]">
                          <button
                            onClick={() => updateQuantity(item.localId, item.quantity - 1)}
                            className="p-1.5 hover:bg-[#FAF6ED]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-medium">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.localId, item.quantity + 1)}
                            className="p-1.5 hover:bg-[#FAF6ED]"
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
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 border-t border-[#EDE2D2] bg-white space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#6B645A]">Estimated Subtotal</span>
                  <span className="font-semibold text-lg text-[#252E17]">{formatINR(sub)}</span>
                </div>
                <p className="text-[11px] text-[#929D79]">
                  Shipping, coupons & final totals are verified by our server at checkout.
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/cart"
                    onClick={closeDrawer}
                    className="border border-[#39451F] text-[#39451F] py-3 text-center text-xs tracking-[0.16em] uppercase hover:bg-[#FAF6ED] transition"
                  >
                    View Bag
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={closeDrawer}
                    className="btn-olive py-3 text-center text-xs tracking-[0.16em] uppercase inline-flex items-center justify-center gap-1.5"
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
