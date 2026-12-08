import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Sparkles, Tag, Trash2, Truck } from 'lucide-react'
import { useCartStore } from '../stores/cartStore'
import { apiRequest, formatINR, resolveMediaUrl } from '../services/api'
import { usePageSEO } from '../hooks/useSiteSettings'

const FREE_SHIPPING_THRESHOLD = 1499

export function CartPage() {
  usePageSEO('Your Shopping Bag')
  const { items, updateQuantity, removeItem, subtotal, couponCode, setCouponCode } = useCartStore()
  const [couponInput, setCouponInput] = useState(couponCode)
  const [couponMsg, setCouponMsg] = useState('')
  const [couponError, setCouponError] = useState(false)
  const [discount, setDiscount] = useState(0)

  const sub = subtotal()
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - sub)
  const freeShippingPct = Math.min(100, Math.round((sub / FREE_SHIPPING_THRESHOLD) * 100))

  useEffect(() => {
    setCouponInput(couponCode)
    if (!couponCode || sub <= 0) {
      setDiscount(0)
      if (!couponCode) setCouponMsg('')
      return
    }
    let active = true
    apiRequest('/coupons/validate/', {
      method: 'POST',
      body: JSON.stringify({ code: couponCode, subtotal: String(sub) }),
    })
      .then((res) => {
        if (!active) return
        setDiscount(parseFloat(res.discount) || 0)
        setCouponMsg(res.message || `Coupon ${res.code} applied.`)
        setCouponError(false)
      })
      .catch((err: any) => {
        if (!active) return
        setDiscount(0)
        setCouponCode('')
        setCouponMsg(err.message || 'Saved coupon is no longer valid for this bag.')
        setCouponError(true)
      })
    return () => {
      active = false
    }
  }, [couponCode, sub, setCouponCode])

  const shippingEst = sub >= 3000 || sub === 0 ? 0 : 150
  const finalEst = Math.max(0, sub - discount) + shippingEst

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!couponInput.trim()) return
    try {
      const res = await apiRequest('/coupons/validate/', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotal: String(sub) }),
      })
      setCouponCode(res.code)
      setDiscount(parseFloat(res.discount))
      setCouponMsg(res.message)
      setCouponError(false)
    } catch (err: any) {
      setDiscount(0)
      setCouponCode('')
      setCouponMsg(err.message)
      setCouponError(true)
    }
  }

  return (
    <div>
      <section className="bg-gradient-to-b from-[#F5EFE2] via-[#FAF6ED] to-[#FAF6ED] border-b border-[#E8DFCE] py-10 sm:py-14">
        <div className="luxury-container flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold">Mrida Atelier Bag</p>
            <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Your Shopping Bag</h1>
          </div>
          {items.length > 0 && (
            <p className="text-xs text-[#6B645A]">
              {items.reduce((s, i) => s + i.quantity, 0)} curated{' '}
              {items.reduce((s, i) => s + i.quantity, 0) === 1 ? 'item' : 'items'}
            </p>
          )}
        </div>
      </section>

      <div className="luxury-container py-10 sm:py-12">
        {items.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#E8DFCE] rounded-3xl p-12 sm:p-16 text-center shadow-[0_14px_38px_rgba(37,46,23,0.05)] max-w-2xl mx-auto"
          >
            <div className="w-16 h-16 rounded-full bg-[#FAF6ED] border border-[#E8DFCE] flex items-center justify-center mx-auto mb-4">
              <ShoppingBag className="w-7 h-7 text-[#C6A46B]" />
            </div>
            <p className="font-serif-luxury text-3xl text-[#252E17]">Your bag is currently empty</p>
            <p className="text-sm text-[#6B645A] mt-2">
              Explore our curated luxury hampers or craft a bespoke gift box tailored to your celebration.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link to="/shop" className="btn-olive rounded-full px-7 py-3.5 text-xs uppercase tracking-widest shadow-sm">
                Continue Shopping
              </Link>
              <Link
                to="/build-your-hamper"
                className="rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] px-7 py-3.5 text-xs uppercase tracking-widest inline-flex items-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> Build a Hamper
              </Link>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-8 space-y-4">
              {/* Free shipping bar */}
              <div className="bg-white border border-[#E8DFCE] rounded-2xl p-4 shadow-[0_6px_20px_rgba(37,46,23,0.03)]">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="inline-flex items-center gap-2 text-[#252E17] font-medium">
                    <Truck className="w-4 h-4 text-[#C6A46B]" />
                    {remainingForFree === 0
                      ? 'Your bag qualifies for complimentary shipping!'
                      : `Add ${formatINR(remainingForFree)} more to unlock complimentary shipping`}
                  </span>
                  <span className="text-[11px] font-semibold text-[#929D79]">{freeShippingPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EDE2D2] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${freeShippingPct}%` }}
                    transition={{ duration: 0.55 }}
                    className="h-full rounded-full bg-gradient-to-r from-[#39451F] to-[#C6A46B]"
                  />
                </div>
              </div>

              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.div
                    key={item.localId}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -30 }}
                    className="bg-white border border-[#E8DFCE] rounded-3xl p-4 sm:p-5 flex gap-4 sm:gap-5 shadow-[0_10px_28px_rgba(37,46,23,0.04)]"
                  >
                    <img
                      src={resolveMediaUrl(item.image_url)}
                      alt={item.title}
                      className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-2xl border border-[#EDE2D2] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <h2 className="font-serif-luxury text-xl sm:text-2xl text-[#252E17] leading-snug">{item.title}</h2>
                        <button
                          onClick={() => removeItem(item.localId)}
                          className="p-1.5 rounded-full text-[#929D79] hover:text-red-700 hover:bg-red-50 transition"
                          aria-label="Remove"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {item.variant_label && <p className="text-xs text-[#6B645A] mt-0.5">{item.variant_label}</p>}
                      {item.packaging_label && <p className="text-xs text-[#929D79]">Packaging: {item.packaging_label}</p>}
                      {item.hamper && (
                        <ul className="mt-2 text-xs text-[#6B645A] list-disc list-inside space-y-0.5">
                          {item.hamper.items.map((hi) => (
                            <li key={hi.component_id}>
                              {hi.name} × {hi.quantity}
                            </li>
                          ))}
                        </ul>
                      )}
                      {item.gift_message && (
                        <p className="mt-1.5 text-xs italic text-[#6B645A] bg-[#FAF6ED] px-3 py-1.5 rounded-xl border border-[#EDE2D2]">
                          Note: “{item.gift_message}”
                        </p>
                      )}
                      <div className="mt-4 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-[#E8DFCE] bg-[#FAF6ED]/70 p-0.5">
                          <button
                            onClick={() => updateQuantity(item.localId, item.quantity - 1)}
                            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white transition"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-semibold text-[#252E17]">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.localId, item.quantity + 1)}
                            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white transition"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-serif-luxury text-xl font-semibold text-[#252E17]">
                          {formatINR((item.unit_price + (item.packaging_price || 0)) * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <aside className="lg:col-span-4 lg:sticky lg:top-28 bg-white border border-[#C6A46B]/40 rounded-3xl p-6 sm:p-7 h-fit space-y-5 shadow-[0_16px_42px_rgba(37,46,23,0.06)]">
              <h2 className="font-serif-luxury text-2xl sm:text-3xl text-[#252E17] border-b border-[#EDE2D2] pb-3.5">
                Order Summary
              </h2>
              <form onSubmit={applyCoupon} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#C6A46B] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon (e.g. MRIDA10)"
                    className="w-full rounded-full border border-[#E8DFCE] bg-[#FAF6ED]/60 pl-9 pr-3 py-2.5 text-xs uppercase focus:bg-white focus:outline-none focus:border-[#39451F]"
                  />
                </div>
                <button type="submit" className="btn-olive rounded-full px-4 py-2 text-xs uppercase tracking-wider">
                  Apply
                </button>
              </form>
              {couponMsg && (
                <p className={`text-xs px-3 py-2 rounded-xl ${couponError ? 'bg-red-50 text-red-700' : 'bg-[#FAF6ED] text-[#39451F]'}`}>
                  {couponMsg}
                </p>
              )}

              <div className="space-y-2.5 text-sm border-t border-[#EDE2D2] pt-4">
                <div className="flex justify-between">
                  <span className="text-[#6B645A]">Subtotal</span>
                  <span className="font-medium text-[#252E17]">{formatINR(sub)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#39451F]">
                    <span>Discount ({couponCode})</span>
                    <span>-{formatINR(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#6B645A]">Shipping Estimate</span>
                  <span className="font-medium">{shippingEst === 0 ? 'Complimentary' : formatINR(shippingEst)}</span>
                </div>
                <div className="flex justify-between items-baseline text-lg font-semibold text-[#252E17] pt-3.5 border-t border-[#EDE2D2]">
                  <span>Estimated Total</span>
                  <span className="font-serif-luxury text-2xl">{formatINR(finalEst)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="btn-olive rounded-full w-full py-3.5 text-xs font-medium tracking-[0.18em] uppercase inline-flex items-center justify-center gap-2 shadow-md"
              >
                Proceed to Guest Checkout <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/shop"
                className="block text-center text-xs uppercase tracking-widest text-[#6B645A] hover:text-[#39451F] transition"
              >
                Continue Shopping
              </Link>

              <div className="pt-3 border-t border-[#EDE2D2] flex items-center gap-2 text-[11px] text-[#929D79]">
                <ShieldCheck className="w-4 h-4 text-[#39451F] shrink-0" />
                <span>Server-verified pricing & secure manual UPI checkout.</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
