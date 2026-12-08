import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, MapPin, ShieldCheck, Smartphone, Truck } from 'lucide-react'
import { useCartStore } from '../stores/cartStore'
import { apiRequest, formatINR } from '../services/api'
import { usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'

const checkoutSchema = z.object({
  customer_name: z.string().min(2, 'Please enter your full name'),
  customer_email: z.string().email('Please enter a valid email address'),
  customer_phone: z.string().min(10, 'Enter a valid 10-digit mobile number').max(15),
  shipping_house_number: z.string().min(1, 'House / Flat number is required'),
  shipping_street: z.string().min(3, 'Street / Area is required'),
  shipping_landmark: z.string().optional(),
  shipping_city: z.string().min(2, 'City is required'),
  shipping_state: z.string().min(2, 'State is required'),
  shipping_pincode: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian pincode'),
  shipping_country: z.string().min(1),
  payment_method: z.enum(['UPI_QR', 'COD']),
  preferred_delivery_date: z.string().optional(),
  customer_notes: z.string().optional(),
  terms_accepted: z.boolean().refine((v) => v === true, 'Please accept the terms & conditions'),
})

type CheckoutForm = z.infer<typeof checkoutSchema>

const STEP_LABELS = ['1. Contact', '2. Address', '3. Delivery', '4. Payment', '5. Review']

export function CheckoutPage() {
  usePageSEO('Guest Checkout')
  const navigate = useNavigate()
  const { items, couponCode, clearCart, closeDrawer } = useCartStore()
  const { data: siteData } = useSiteSettings()
  const codEnabled = Boolean(siteData?.settings?.cod_enabled)

  useEffect(() => {
    closeDrawer()
  }, [closeDrawer])
  const [step, setStep] = useState(0)
  const [couponInput, setCouponInput] = useState(couponCode)
  const [serverPreview, setServerPreview] = useState<any>(null)
  const [previewError, setPreviewError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [orderCreated, setOrderCreated] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState('')
  const idempotencyKey = useMemo(() => `mli-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`, [])

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    formState: { errors },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      shipping_country: 'India',
      payment_method: 'UPI_QR',
      terms_accepted: false,
    },
  })

  const pincode = watch('shipping_pincode')
  const paymentMethod = watch('payment_method')

  const apiItemsPayload = useMemo(
    () =>
      items.map((item) =>
        item.item_type === 'CUSTOM_HAMPER' && item.hamper
          ? {
              item_type: 'CUSTOM_HAMPER',
              quantity: item.quantity,
              hamper: {
                box_size_id: item.hamper.box_size_id,
                packaging_id: item.hamper.packaging_id,
                ribbon_color: item.hamper.ribbon_color,
                wrapping_style: item.hamper.wrapping_style,
                recipient_name: item.hamper.recipient_name,
                gift_message: item.hamper.gift_message,
                items: item.hamper.items.map((x) => ({ component_id: x.component_id, quantity: x.quantity })),
              },
            }
          : {
              item_type: 'PRODUCT',
              product_id: item.product_id,
              variant_id: item.variant_id,
              packaging_id: item.packaging_id,
              gift_message: item.gift_message || '',
              quantity: item.quantity,
            }
      ),
    [items]
  )

  const refreshServerTotals = async (pin?: string, method?: string, code?: string) => {
    if (!apiItemsPayload.length) return
    setPreviewError('')
    try {
      const res = await apiRequest('/cart/validate/', {
        method: 'POST',
        body: JSON.stringify({
          items: apiItemsPayload,
          pincode: pin || '',
          coupon_code: code || '',
          payment_method: method || 'UPI_QR',
        }),
      })
      setServerPreview(res)
    } catch (err: any) {
      setPreviewError(err.message)
    }
  }

  useEffect(() => {
    refreshServerTotals(pincode, paymentMethod, couponInput)
  }, [pincode, paymentMethod])

  const nextStep = async () => {
    if (step === 0) {
      const ok = await trigger(['customer_name', 'customer_email', 'customer_phone'])
      if (ok) setStep(1)
    } else if (step === 1) {
      const ok = await trigger([
        'shipping_house_number',
        'shipping_street',
        'shipping_city',
        'shipping_state',
        'shipping_pincode',
      ])
      if (ok) {
        await refreshServerTotals(pincode, paymentMethod, couponInput)
        setStep(2)
      }
    } else if (step === 2) {
      if (serverPreview?.shipping_info && !serverPreview.shipping_info.serviceable) {
        setPreviewError(serverPreview.shipping_info.message || 'Pincode is not serviceable.')
        return
      }
      setStep(3)
    } else if (step === 3) {
      await refreshServerTotals(pincode, paymentMethod, couponInput)
      setStep(4)
    }
  }

  const onSubmit = async (data: CheckoutForm) => {
    setSubmitting(true)
    setSubmitError('')
    try {
      const order = await apiRequest('/checkout/', {
        method: 'POST',
        body: JSON.stringify({
          ...data,
          preferred_delivery_date: data.preferred_delivery_date || null,
          idempotency_key: idempotencyKey,
          coupon_code: couponInput.trim().toUpperCase(),
          items: apiItemsPayload,
        }),
      })
      setOrderCreated(order.order_number)
      clearCart()
      // Save guest order reference locally for convenience
      try {
        const recent = JSON.parse(localStorage.getItem('mrida-recent-orders') || '[]')
        recent.unshift({ order_number: order.order_number, access_token: order.access_token, created_at: order.created_at })
        localStorage.setItem('mrida-recent-orders', JSON.stringify(recent.slice(0, 10)))
      } catch {}
      navigate(`/order/${order.order_number}/payment?token=${encodeURIComponent(order.access_token)}`, { replace: true })
    } catch (err: any) {
      setSubmitError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (orderCreated) {
    return (
      <div className="luxury-container py-20 text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 mx-auto text-[#39451F]" />
        <h1 className="font-serif-luxury text-4xl text-[#252E17]">Order {orderCreated} Created</h1>
        <p className="text-sm text-[#6B645A]">Loading your secure payment and confirmation details...</p>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="luxury-container py-20 text-center">
        <h1 className="font-serif-luxury text-4xl text-[#252E17]">Your Bag Is Empty</h1>
        <Link to="/shop" className="mt-5 inline-block btn-olive px-7 py-3 text-xs uppercase tracking-widest">
          Explore Collections
        </Link>
      </div>
    )
  }

  return (
    <div className="luxury-container py-12">
      <div className="mb-8">
        <p className="text-[11px] tracking-[0.25em] uppercase text-[#C6A46B]">No Account Required</p>
        <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Guest Checkout</h1>
        <div className="mt-5 flex flex-wrap gap-2">
          {STEP_LABELS.map((l, i) => (
            <button
              key={l}
              type="button"
              onClick={() => i < step && setStep(i)}
              className={`px-3.5 py-2 text-xs uppercase tracking-wider border ${
                step === i
                  ? 'bg-[#39451F] text-[#FAF6ED] border-[#39451F]'
                  : step > i
                  ? 'bg-white border-[#C6A46B] text-[#252E17]'
                  : 'bg-white/50 border-[#EDE2D2] text-[#929D79]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 bg-white border border-[#EDE2D2] p-6 sm:p-8 space-y-6">
          {(previewError || submitError) && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-sm">
              {submitError || previewError}
            </div>
          )}

          {/* Step 1 */}
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-serif-luxury text-3xl text-[#252E17]">Customer Information</h2>
              <div>
                <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Full Name *</label>
                <input {...register('customer_name')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" placeholder="Aarav Sharma" />
                {errors.customer_name && <p className="text-xs text-red-700 mt-1">{errors.customer_name.message}</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Email Address *</label>
                  <input type="email" {...register('customer_email')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" placeholder="name@example.com" />
                  {errors.customer_email && <p className="text-xs text-red-700 mt-1">{errors.customer_email.message}</p>}
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Mobile Number *</label>
                  <input {...register('customer_phone')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" placeholder="9845012345" />
                  {errors.customer_phone && <p className="text-xs text-red-700 mt-1">{errors.customer_phone.message}</p>}
                </div>
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-serif-luxury text-3xl text-[#252E17]">Delivery Address</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">House / Flat No. *</label>
                  <input {...register('shipping_house_number')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                  {errors.shipping_house_number && <p className="text-xs text-red-700 mt-1">{errors.shipping_house_number.message}</p>}
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Landmark (Optional)</label>
                  <input {...register('shipping_landmark')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Street / Locality *</label>
                <input {...register('shipping_street')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                {errors.shipping_street && <p className="text-xs text-red-700 mt-1">{errors.shipping_street.message}</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">City *</label>
                  <input {...register('shipping_city')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" placeholder="Bengaluru" />
                  {errors.shipping_city && <p className="text-xs text-red-700 mt-1">{errors.shipping_city.message}</p>}
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">State *</label>
                  <input {...register('shipping_state')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" placeholder="Karnataka" />
                  {errors.shipping_state && <p className="text-xs text-red-700 mt-1">{errors.shipping_state.message}</p>}
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Pincode *</label>
                  <input maxLength={6} {...register('shipping_pincode')} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" placeholder="560038" />
                  {errors.shipping_pincode && <p className="text-xs text-red-700 mt-1">{errors.shipping_pincode.message}</p>}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-serif-luxury text-3xl text-[#252E17]">Delivery Options</h2>
              {serverPreview?.shipping_info ? (
                <div className={`p-5 border ${serverPreview.shipping_info.serviceable ? 'border-[#39451F] bg-[#FAF6ED]' : 'border-red-300 bg-red-50'}`}>
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-[#39451F] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm text-[#252E17]">
                        Pincode {pincode} — {serverPreview.shipping_info.serviceable ? 'Serviceable' : 'Not Serviceable'}
                      </p>
                      <p className="text-xs text-[#6B645A] mt-1">{serverPreview.shipping_info.message}</p>
                      {serverPreview.shipping_info.serviceable && (
                        <div className="mt-3 text-xs space-y-1 text-[#252E17]">
                          <p>Shipping Zone: <strong>{serverPreview.shipping_info.zone_name}</strong></p>
                          <p>Estimated Delivery: <strong>{serverPreview.shipping_info.estimated_delivery}</strong></p>
                          <p>Shipping Charge: <strong>{parseFloat(serverPreview.shipping_charge) === 0 ? 'Complimentary' : formatINR(serverPreview.shipping_charge)}</strong></p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#6B645A]">Validating delivery pincode...</p>
              )}
            </div>
          )}

          {/* Step 4 */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-serif-luxury text-3xl text-[#252E17]">Select Payment Method</h2>
              <label className={`block p-5 border cursor-pointer ${paymentMethod === 'UPI_QR' ? 'border-[#39451F] bg-[#FAF6ED]' : 'border-[#EDE2D2]'}`}>
                <div className="flex items-start gap-3">
                  <input type="radio" value="UPI_QR" {...register('payment_method')} className="mt-1 accent-[#39451F]" />
                  <div>
                    <p className="font-semibold text-sm text-[#252E17] flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#C6A46B]" /> UPI QR / UPI App Payment (Zero Fee)
                    </p>
                    <p className="text-xs text-[#6B645A] mt-1">
                      Scan our official UPI QR code or open GPay / PhonePe / Paytm, then submit your 12-digit UTR for manual verification.
                    </p>
                  </div>
                </div>
              </label>

              {codEnabled && (
                <label
                  className={`block p-5 border ${
                    serverPreview?.shipping_info?.cod_available
                      ? 'cursor-pointer ' + (paymentMethod === 'COD' ? 'border-[#39451F] bg-[#FAF6ED]' : 'border-[#EDE2D2]')
                      : 'opacity-50 cursor-not-allowed border-[#EDE2D2]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      value="COD"
                      disabled={!serverPreview?.shipping_info?.cod_available}
                      {...register('payment_method')}
                      className="mt-1 accent-[#39451F]"
                    />
                    <div>
                      <p className="font-semibold text-sm text-[#252E17] flex items-center gap-2">
                        <Truck className="w-4 h-4 text-[#C6A46B]" /> Cash on Delivery (COD)
                      </p>
                      <p className="text-xs text-[#6B645A] mt-1">
                        {serverPreview?.shipping_info?.cod_available
                          ? `Available for your pincode (COD handling fee: ${formatINR(serverPreview.shipping_info.cod_charge)}).`
                          : 'Unavailable for this pincode or order value.'}
                      </p>
                    </div>
                  </div>
                </label>
              )}
            </div>
          )}

          {/* Step 5 */}
          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-serif-luxury text-3xl text-[#252E17]">Review & Place Order</h2>
              <div className="p-4 bg-[#FAF6ED] border border-[#EDE2D2] text-xs space-y-1">
                <p><strong>Recipient:</strong> {watch('customer_name')} ({watch('customer_phone')})</p>
                <p><strong>Address:</strong> {watch('shipping_house_number')}, {watch('shipping_street')}, {watch('shipping_city')}, {watch('shipping_state')} - {pincode}</p>
                <p><strong>Payment Method:</strong> {paymentMethod === 'UPI_QR' ? 'UPI QR / App (Manual Verification)' : 'Cash on Delivery'}</p>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Delivery Instructions (Optional)</label>
                <textarea rows={2} {...register('customer_notes')} className="w-full border border-[#EDE2D2] px-3 py-2 text-sm" />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#29251F] cursor-pointer">
                <input type="checkbox" {...register('terms_accepted')} className="mt-0.5 accent-[#39451F]" />
                <span>
                  I accept Mrida Living India’s{' '}
                  <a href="/legal/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="underline text-[#39451F]">Terms &amp; Conditions</a>,{' '}
                  <a href="/legal/shipping-policy" target="_blank" rel="noopener noreferrer" className="underline text-[#39451F]">Shipping Policy</a>, and{' '}
                  <a href="/legal/refund-and-return-policy" target="_blank" rel="noopener noreferrer" className="underline text-[#39451F]">Refund Policy</a>.
                </span>
              </label>
              {errors.terms_accepted && <p className="text-xs text-red-700">{errors.terms_accepted.message}</p>}
            </div>
          )}

          {/* Step Controls */}
          <div className="pt-4 border-t border-[#EDE2D2] flex justify-between">
            {step > 0 ? (
              <button type="button" onClick={() => setStep((s) => s - 1)} className="px-5 py-3 border border-[#39451F] text-xs uppercase tracking-widest inline-flex items-center gap-1.5">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <Link to="/cart" className="px-5 py-3 border border-[#EDE2D2] text-xs uppercase tracking-widest">Return to Bag</Link>
            )}

            {step < 4 ? (
              <button type="button" onClick={nextStep} className="btn-olive px-7 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-1.5">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="btn-olive px-8 py-3.5 text-xs uppercase tracking-[0.2em] inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Lock className="w-4 h-4" /> {submitting ? 'Creating Order...' : 'Confirm & Place Order'}
              </button>
            )}
          </div>
        </div>

        {/* Verified Summary Sidebar */}
        <aside className="bg-white border border-[#C6A46B]/30 p-6 h-fit space-y-4">
          <h3 className="font-serif-luxury text-2xl text-[#252E17] border-b border-[#EDE2D2] pb-3">Server-Verified Summary</h3>
          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {items.map((item) => (
              <div key={item.localId} className="flex justify-between text-xs">
                <span className="text-[#29251F] pr-2">{item.title} × {item.quantity}</span>
                <span className="font-medium shrink-0">{formatINR((item.unit_price + (item.packaging_price || 0)) * item.quantity)}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t border-[#EDE2D2]">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="flex-1 border border-[#EDE2D2] px-2.5 py-1.5 text-xs uppercase"
            />
            <button
              type="button"
              onClick={() => refreshServerTotals(pincode, paymentMethod, couponInput)}
              className="px-3 py-1.5 bg-[#EDE2D2] text-xs uppercase tracking-wider"
            >
              Apply
            </button>
          </div>
          {serverPreview?.coupon_info?.message && (
            <p className={`text-xs ${serverPreview.coupon_info.error ? 'text-red-700' : 'text-[#39451F]'}`}>
              {serverPreview.coupon_info.message}
            </p>
          )}

          {serverPreview && (
            <div className="space-y-2 text-sm border-t border-[#EDE2D2] pt-3">
              <div className="flex justify-between"><span className="text-[#6B645A]">Subtotal</span><span>{formatINR(serverPreview.subtotal)}</span></div>
              {parseFloat(serverPreview.discount_amount) > 0 && (
                <div className="flex justify-between text-[#39451F]"><span>Discount</span><span>-{formatINR(serverPreview.discount_amount)}</span></div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6B645A]">Shipping</span>
                <span>{parseFloat(serverPreview.shipping_charge) === 0 ? 'Complimentary' : formatINR(serverPreview.shipping_charge)}</span>
              </div>
              {parseFloat(serverPreview.cod_charge) > 0 && (
                <div className="flex justify-between"><span className="text-[#6B645A]">COD Handling</span><span>{formatINR(serverPreview.cod_charge)}</span></div>
              )}
              {parseFloat(serverPreview.tax_amount) > 0 && (
                <div className="flex justify-between"><span className="text-[#6B645A]">Tax</span><span>{formatINR(serverPreview.tax_amount)}</span></div>
              )}
              <div className="flex justify-between text-lg font-semibold text-[#252E17] pt-2 border-t border-[#EDE2D2]">
                <span>Total Payable</span>
                <span>{formatINR(serverPreview.total_amount)}</span>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#EDE2D2] flex items-center gap-2 text-[11px] text-[#6B645A]">
            <ShieldCheck className="w-4 h-4 text-[#39451F] shrink-0" />
            <span>Prices, stock & discounts are validated on our server. We never ask for UPI PINs or OTPs.</span>
          </div>
        </aside>
      </form>
    </div>
  )
}
