import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react'
import { useCartStore } from '../stores/cartStore'
import { apiRequest, formatINR, resolveMediaUrl } from '../services/api'
import { usePageSEO } from '../hooks/useSiteSettings'

export function CartPage() {
  usePageSEO('Your Shopping Bag')
  const { items, updateQuantity, removeItem, subtotal, couponCode, setCouponCode } = useCartStore()
  const [couponInput, setCouponInput] = useState(couponCode)
  const [couponMsg, setCouponMsg] = useState('')
  const [couponError, setCouponError] = useState(false)
  const [discount, setDiscount] = useState(0)

  const sub = subtotal()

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
    <div className="luxury-container py-12">
      <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mb-8">Your Shopping Bag</h1>

      {items.length === 0 ? (
        <div className="bg-white border border-[#EDE2D2] p-16 text-center">
          <ShoppingBag className="w-10 h-10 mx-auto text-[#C6A46B] mb-3" />
          <p className="font-serif-luxury text-3xl text-[#252E17]">Your bag is currently empty</p>
          <div className="mt-6 flex justify-center gap-4">
            <Link to="/shop" className="btn-olive px-7 py-3 text-xs uppercase tracking-widest">Continue Shopping</Link>
            <Link to="/build-your-hamper" className="border border-[#39451F] text-[#39451F] px-7 py-3 text-xs uppercase tracking-widest">Build a Hamper</Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-4">
            {items.map((item) => (
              <div key={item.localId} className="bg-white border border-[#EDE2D2] p-5 flex gap-5">
                <img src={resolveMediaUrl(item.image_url)} alt={item.title} className="w-24 h-24 object-cover shrink-0" />
                <div className="flex-1">
                  <div className="flex justify-between gap-2">
                    <h2 className="font-serif-luxury text-xl text-[#252E17]">{item.title}</h2>
                    <button onClick={() => removeItem(item.localId)} className="text-[#929D79] hover:text-red-700" aria-label="Remove">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {item.variant_label && <p className="text-xs text-[#6B645A]">{item.variant_label}</p>}
                  {item.packaging_label && <p className="text-xs text-[#929D79]">Packaging: {item.packaging_label}</p>}
                  {item.hamper && (
                    <ul className="mt-1.5 text-xs text-[#6B645A] list-disc list-inside">
                      {item.hamper.items.map((hi) => (
                        <li key={hi.component_id}>{hi.name} × {hi.quantity}</li>
                      ))}
                    </ul>
                  )}
                  {item.gift_message && <p className="mt-1 text-xs italic text-[#6B645A]">Note: “{item.gift_message}”</p>}
                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#EDE2D2]">
                      <button onClick={() => updateQuantity(item.localId, item.quantity - 1)} className="p-2"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="px-3 text-xs font-semibold">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.localId, item.quantity + 1)} className="p-2"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                    <span className="font-semibold text-[#252E17]">
                      {formatINR((item.unit_price + (item.packaging_price || 0)) * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="bg-white border border-[#C6A46B]/30 p-6 h-fit space-y-5">
            <h2 className="font-serif-luxury text-2xl text-[#252E17] border-b border-[#EDE2D2] pb-3">Order Summary</h2>
            <form onSubmit={applyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-[#929D79] absolute left-3 top-3" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon (e.g. MRIDA10)"
                  className="w-full border border-[#EDE2D2] pl-8 pr-3 py-2 text-xs uppercase"
                />
              </div>
              <button type="submit" className="btn-olive px-4 py-2 text-xs uppercase tracking-wider">Apply</button>
            </form>
            {couponMsg && <p className={`text-xs ${couponError ? 'text-red-700' : 'text-[#39451F]'}`}>{couponMsg}</p>}

            <div className="space-y-2 text-sm border-t border-[#EDE2D2] pt-4">
              <div className="flex justify-between"><span className="text-[#6B645A]">Subtotal</span><span>{formatINR(sub)}</span></div>
              {discount > 0 && <div className="flex justify-between text-[#39451F]"><span>Discount ({couponCode})</span><span>-{formatINR(discount)}</span></div>}
              <div className="flex justify-between"><span className="text-[#6B645A]">Shipping Estimate</span><span>{shippingEst === 0 ? 'Complimentary' : formatINR(shippingEst)}</span></div>
              <div className="flex justify-between text-lg font-semibold text-[#252E17] pt-3 border-t border-[#EDE2D2]">
                <span>Estimated Total</span>
                <span>{formatINR(finalEst)}</span>
              </div>
            </div>

            <Link to="/checkout" className="btn-olive w-full py-3.5 text-xs tracking-[0.2em] uppercase inline-flex items-center justify-center gap-2">
              Proceed to Guest Checkout <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/shop" className="block text-center text-xs uppercase tracking-widest text-[#6B645A] hover:text-[#39451F]">
              Continue Shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  )
}
