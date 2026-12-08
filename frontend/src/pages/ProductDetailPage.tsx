import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Check, Heart, MapPin, MessageCircle, Minus, Plus, ShoppingBag, Truck } from 'lucide-react'
import { apiRequest, formatINR, resolveMediaUrl } from '../services/api'
import type { Product } from '../types'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { ProductCard } from '../components/ProductCard'
import { usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'

export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const addItem = useCartStore((s) => s.addItem)
  const closeDrawer = useCartStore((s) => s.closeDrawer)
  const { toggle, has } = useWishlistStore()
  const { data: siteData } = useSiteSettings()

  const { data: product, isLoading, error } = useQuery<Product>({
    queryKey: ['product', slug],
    queryFn: () => apiRequest(`/products/${slug}/`),
    enabled: Boolean(slug),
  })

  usePageSEO(
    product?.seo_title || product?.title,
    product?.seo_description || product?.short_description,
    product
      ? {
          ogImage: resolveMediaUrl(product.primary_image),
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.title,
            description: product.short_description || product.description,
            sku: product.sku,
            image: resolveMediaUrl(product.primary_image),
            brand: { '@type': 'Brand', name: 'Mrida Living India' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: product.effective_price,
              availability:
                product.stock_quantity > 0
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
            },
          },
        }
      : undefined
  )

  const [selectedImageIdx, setSelectedImageIdx] = useState(0)

  useEffect(() => {
    setSelectedImageIdx(0)
    setQuantity(1)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [slug])
  const [selectedVariantId, setSelectedVariantId] = useState<number | undefined>()
  const [selectedPackagingId, setSelectedPackagingId] = useState<number | undefined>()
  const [giftMessage, setGiftMessage] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [pincode, setPincode] = useState('')
  const [pinResult, setPinResult] = useState<any>(null)
  const [pinChecking, setPinChecking] = useState(false)

  if (isLoading) {
    return (
      <div className="luxury-container py-16 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-[4/3] bg-white animate-pulse" />
        <div className="space-y-4">
          <div className="h-10 bg-white animate-pulse w-3/4" />
          <div className="h-6 bg-white animate-pulse w-1/3" />
          <div className="h-32 bg-white animate-pulse" />
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="luxury-container py-20 text-center">
        <h1 className="font-serif-luxury text-4xl text-[#252E17]">Creation Not Found</h1>
        <Link to="/shop" className="mt-5 inline-block btn-olive px-7 py-3 text-xs uppercase tracking-widest">
          Return to Shop
        </Link>
      </div>
    )
  }

  const images = product.images?.length
    ? product.images.map((im) => ({ ...im, url: resolveMediaUrl(im.url) }))
    : [{ id: 0, url: resolveMediaUrl(product.primary_image), alt_text: product.title, is_featured: true, display_order: 0 }]

  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId) || product.variants?.[0]
  const activePackaging = product.packaging_options?.find((p) => p.id === selectedPackagingId) || product.packaging_options?.[0]
  const unitPrice = parseFloat(activeVariant ? activeVariant.effective_price : product.effective_price)
  const regularPrice = parseFloat(activeVariant ? activeVariant.regular_price : product.regular_price)
  const pkgPrice = activePackaging ? parseFloat(activePackaging.price) : 0
  const availableStock = activeVariant ? activeVariant.stock_quantity : product.stock_quantity

  const buildCartPayload = () => ({
    item_type: 'PRODUCT' as const,
    product_id: product.id,
    slug: product.slug,
    variant_id: activeVariant?.id,
    variant_label: activeVariant?.name,
    packaging_id: activePackaging?.id,
    packaging_label: activePackaging?.name,
    packaging_price: pkgPrice,
    gift_message: giftMessage.trim(),
    title: product.title,
    unit_price: unitPrice,
    quantity,
    image_url: images[0]?.url || product.primary_image,
  })

  const checkPincode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pincode.trim()) return
    setPinChecking(true)
    try {
      const res = await apiRequest(`/shipping/check/?pincode=${encodeURIComponent(pincode.trim())}&subtotal=${unitPrice * quantity}`)
      setPinResult(res)
    } catch (err: any) {
      setPinResult({ serviceable: false, message: err.message })
    } finally {
      setPinChecking(false)
    }
  }

  const rawWa = (siteData?.settings?.whatsapp_number || '').replace(/\D/g, '')
  const waNumber = rawWa && rawWa !== '919845000000' ? rawWa : '916360746618'

  return (
    <div className="luxury-container py-10">
      <nav className="text-xs text-[#6B645A] mb-6">
        <Link to="/" className="hover:text-[#39451F]">Home</Link> /{' '}
        <Link to={`/category/${product.category_slug}`} className="hover:text-[#39451F]">{product.category_name}</Link> /{' '}
        <span className="text-[#252E17]">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Image Gallery & Hover Zoom */}
        <div>
          <div className="group relative aspect-[4/3] overflow-hidden bg-white border border-[#EDE2D2] rounded-sm">
            <img
              src={images[selectedImageIdx]?.url}
              alt={images[selectedImageIdx]?.alt_text || product.title}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 cursor-zoom-in"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setSelectedImageIdx(i)}
                  className={`w-20 h-20 shrink-0 border-2 overflow-hidden ${selectedImageIdx === i ? 'border-[#39451F]' : 'border-transparent'}`}
                >
                  <img src={img.url} alt={img.alt_text} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B]">{product.category_name}</p>
            <button
              onClick={() => toggle(product.id)}
              className="inline-flex items-center gap-1.5 text-xs text-[#6B645A] hover:text-[#39451F]"
            >
              <Heart className={`w-4 h-4 ${has(product.id) ? 'fill-[#C6A46B] text-[#C6A46B]' : ''}`} />
              {has(product.id) ? 'Saved' : 'Save'}
            </button>
          </div>

          <h1 className="font-serif-luxury text-3xl sm:text-5xl text-[#252E17] mt-1 leading-tight">
            {product.title}
          </h1>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-2xl font-semibold text-[#252E17]">{formatINR(unitPrice + pkgPrice)}</span>
            {regularPrice > unitPrice && (
              <span className="text-sm line-through text-[#929D79]">{formatINR(regularPrice)}</span>
            )}
            <span className={`text-xs font-medium px-2.5 py-0.5 ${availableStock > 0 ? 'bg-[#39451F]/10 text-[#39451F]' : 'bg-red-100 text-red-700'}`}>
              {availableStock > 0 ? `In Stock (${availableStock} available)` : 'Out of Stock'}
            </span>
          </div>

          <p className="mt-4 text-sm text-[#6B645A] leading-relaxed">{product.description}</p>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="mt-6">
              <label className="block text-xs uppercase tracking-widest text-[#252E17] mb-2">Select Edition / Size</label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => {
                  const isSel = activeVariant?.id === v.id
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`px-4 py-2.5 border text-xs transition ${isSel ? 'border-[#39451F] bg-[#39451F] text-[#FAF6ED]' : 'border-[#EDE2D2] bg-white text-[#29251F] hover:border-[#C6A46B]'}`}
                    >
                      <span className="font-medium">{v.name}</span>
                      {v.size_label && <span className="opacity-75 ml-1.5">({v.size_label})</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Gift Packaging */}
          {product.packaging_options && product.packaging_options.length > 0 && (
            <div className="mt-5">
              <label className="block text-xs uppercase tracking-widest text-[#252E17] mb-2">Gift Packaging</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {product.packaging_options.map((pkg) => {
                  const isSel = activePackaging?.id === pkg.id
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackagingId(pkg.id)}
                      className={`p-3 border text-left transition ${isSel ? 'border-[#39451F] bg-white ring-1 ring-[#39451F]' : 'border-[#EDE2D2] bg-white/60'}`}
                    >
                      <p className="text-xs font-medium text-[#252E17]">{pkg.name}</p>
                      <p className="text-[11px] text-[#C6A46B] mt-0.5">
                        {parseFloat(pkg.price) > 0 ? `+${formatINR(pkg.price)}` : 'Complimentary'}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Personalised Gift Message */}
          {product.is_customizable && (
            <div className="mt-5">
              <label className="block text-xs uppercase tracking-widest text-[#252E17] mb-1.5">
                Personalised Gift Card Message (Optional)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                placeholder="Write a note to be printed on our botanical keepsake card..."
                className="w-full bg-white border border-[#EDE2D2] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#39451F]"
              />
            </div>
          )}

          {/* Quantity + CTAs */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center border border-[#EDE2D2] bg-white">
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="p-3" aria-label="Decrease">
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-medium">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                className="p-3"
                aria-label="Increase"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              disabled={availableStock <= 0}
              onClick={() => addItem(buildCartPayload())}
              className="flex-1 btn-olive py-3.5 px-6 text-xs tracking-[0.18em] uppercase inline-flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <ShoppingBag className="w-4 h-4" /> Add to Bag
            </button>

            <button
              disabled={availableStock <= 0}
              onClick={() => {
                addItem(buildCartPayload())
                closeDrawer()
                navigate('/checkout')
              }}
              className="px-6 py-3.5 border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] text-xs tracking-[0.18em] uppercase transition disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>

          <a
            href={`https://wa.me/${waNumber}?text=${encodeURIComponent(`Hello Mrida Living India, I have an enquiry about "${product.title}" (SKU: ${product.sku}).`)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 w-full py-2.5 border border-[#C6A46B] text-[#252E17] hover:bg-[#EDE2D2]/50 text-xs tracking-widest uppercase inline-flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-4 h-4 text-[#39451F]" /> Enquire on WhatsApp (Custom / Bulk)
          </a>

          {/* Pincode Checker */}
          <div className="mt-7 p-4 bg-white border border-[#EDE2D2]">
            <p className="text-xs uppercase tracking-widest text-[#252E17] flex items-center gap-1.5 mb-2">
              <MapPin className="w-4 h-4 text-[#C6A46B]" /> Check Delivery Availability
            </p>
            <form onSubmit={checkPincode} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit pincode (e.g. 560038)"
                className="flex-1 border border-[#EDE2D2] px-3 py-2 text-xs focus:outline-none focus:border-[#39451F]"
              />
              <button type="submit" disabled={pinChecking} className="btn-olive px-4 py-2 text-xs uppercase tracking-wider">
                {pinChecking ? 'Checking...' : 'Check'}
              </button>
            </form>
            {pinResult && (
              <div className={`mt-2.5 text-xs ${pinResult.serviceable ? 'text-[#39451F]' : 'text-red-700'}`}>
                {pinResult.serviceable ? (
                  <p>
                    Deliverable to <strong>{pinResult.city || pinResult.pincode}</strong> · Est. {pinResult.estimated_delivery} · Shipping:{' '}
                    {parseFloat(pinResult.shipping_charge) === 0 ? 'Complimentary' : formatINR(pinResult.shipping_charge)} ·{' '}
                    {pinResult.cod_available ? 'COD Available' : 'Prepaid UPI Only'}
                  </p>
                ) : (
                  <p>{pinResult.message}</p>
                )}
              </div>
            )}
            <p className="mt-2 text-[11px] text-[#6B645A] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#929D79]" /> {product.delivery_info}
            </p>
          </div>

          {/* What's Included */}
          {product.whats_included && product.whats_included.length > 0 && (
            <div className="mt-7">
              <h2 className="font-serif-luxury text-2xl text-[#252E17] mb-3">What’s Inside This Hamper</h2>
              <ul className="space-y-2">
                {product.whats_included.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[#6B645A]">
                    <Check className="w-4 h-4 text-[#C6A46B] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {product.related_products && product.related_products.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#EDE2D2]">
          <h2 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mb-8">You May Also Cherish</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {product.related_products.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
