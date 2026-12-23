import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  Gift,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from 'lucide-react'
import { apiRequest, formatINR, resolveMediaUrl } from '../services/api'
import type { Product } from '../types'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { ProductCard } from '../components/ProductCard'
import { NativeShareButton, ProductDetailSkeleton, triggerHaptic } from '../components/LuxuryUI'
import {
  CalligraphyNotePreview,
  RibbonSwatchPreview,
  useFlyToBagStore,
  useMobileProductHeaderStore,
} from '../components/EpicLuxuryUI'
import { useToastStore } from '../components/ToastContainer'
import { buildBreadcrumbJsonLd, SITE_URL, toAbsoluteUrl, usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'

export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const addItem = useCartStore((s) => s.addItem)
  const closeDrawer = useCartStore((s) => s.closeDrawer)
  const { toggle, has } = useWishlistStore()
  const pushToast = useToastStore((s) => s.push)
  const launchFly = useFlyToBagStore((s) => s.launch)
  const setProductHeader = useMobileProductHeaderStore((s) => s.setProductHeader)
  const clearProductHeader = useMobileProductHeaderStore((s) => s.clearProductHeader)
  const { data: siteData } = useSiteSettings()

  const { data: product, isLoading, error } = useQuery<Product>({
    queryKey: ['product', slug],
    queryFn: () => apiRequest(`/products/${slug}/`),
    enabled: Boolean(slug),
  })

  const productJsonLd = useMemo(() => {
    if (!product) return null
    const productUrl = `${SITE_URL}/product/${product.slug}`
    const imageUrls = product.images?.length
      ? product.images.map((im) => toAbsoluteUrl(resolveMediaUrl(im.url)))
      : [toAbsoluteUrl(resolveMediaUrl(product.primary_image))]
    const isQuote = Boolean(product.is_quotation_only || !product.effective_price)
    const offer: Record<string, any> = {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'INR',
      availability:
        product.stock_quantity > 0 || isQuote
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'Mrida Living India' },
    }
    if (!isQuote && product.effective_price) {
      offer.price = String(product.effective_price)
    }
    const productSchema: Record<string, any> = {
      '@type': 'Product',
      name: product.title,
      description: (product.seo_description || product.short_description || product.description || '').slice(0, 500),
      sku: product.sku,
      category: product.category_name,
      image: imageUrls,
      url: productUrl,
      brand: { '@type': 'Brand', name: 'Mrida Living India' },
      offers: offer,
    }
    return {
      '@context': 'https://schema.org',
      '@graph': [
        productSchema,
        buildBreadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: product.category_name || 'Shop', path: product.category_slug ? `/category/${product.category_slug}` : '/shop' },
          { name: product.title, path: `/product/${product.slug}` },
        ]),
      ],
    }
  }, [product])

  usePageSEO(
    error || (!isLoading && !product)
      ? 'Product Not Found'
      : product?.seo_title || product?.title,
    product?.seo_description ||
      product?.short_description ||
      (product ? `${product.title} — curated luxury gift hamper by Mrida Living India in Bengaluru with pan-India delivery.` : undefined),
    {
      noIndex: Boolean(error || (!isLoading && !product)),
      ogType: product ? 'product' : 'website',
      canonicalPath: product ? `/product/${product.slug}` : undefined,
      ogImage: product ? resolveMediaUrl(product.primary_image) : undefined,
      jsonLd: productJsonLd,
    }
  )

  const [selectedImageIdx, setSelectedImageIdx] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 })
  const [isZooming, setIsZooming] = useState(false)
  const [touchStartX, setTouchStartX] = useState<number | null>(null)
  const [selectedVariantId, setSelectedVariantId] = useState<number | undefined>()
  const [selectedPackagingId, setSelectedPackagingId] = useState<number | undefined>()
  const [giftMessage, setGiftMessage] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [pincode, setPincode] = useState('')
  const [pinResult, setPinResult] = useState<any>(null)
  const [pinChecking, setPinChecking] = useState(false)

  useEffect(() => {
    setSelectedImageIdx(0)
    setLightboxOpen(false)
    setQuantity(1)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [slug])

  useEffect(() => {
    if (!product) {
      clearProductHeader()
      return
    }
    const activeVar = product.variants?.find((v) => v.id === selectedVariantId) || product.variants?.[0]
    const isQuote = Boolean(product.is_quotation_only || (!activeVar && !product.effective_price))
    const activePkg = product.packaging_options?.find((p) => p.id === selectedPackagingId) || product.packaging_options?.[0]
    const uPrice = isQuote ? 0 : parseFloat((activeVar ? activeVar.effective_price : product.effective_price) || '0')
    const pPrice = activePkg ? parseFloat(activePkg.price) : 0
    const firstImg = product.images?.length
      ? resolveMediaUrl(product.images[0].url)
      : resolveMediaUrl(product.primary_image)
    const info = {
      title: product.title,
      priceLabel: isQuote ? 'Pricing on Request' : formatINR(uPrice + pPrice),
      imageUrl: firstImg,
    }
    const onScroll = () => {
      setProductHeader(info, window.scrollY > 360)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      clearProductHeader()
    }
  }, [product, selectedVariantId, selectedPackagingId, setProductHeader, clearProductHeader])

  useEffect(() => {
    if (!lightboxOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false)
      if (e.key === 'ArrowRight') setSelectedImageIdx((i) => (i + 1) % Math.max(1, product?.images?.length || 1))
      if (e.key === 'ArrowLeft') setSelectedImageIdx((i) => (i - 1 + Math.max(1, product?.images?.length || 1)) % Math.max(1, product?.images?.length || 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxOpen, product?.images?.length])

  const parsedDescription = useMemo(() => {
    const raw = (product?.description || '').trim()
    if (!raw) return { intro: '', bullets: [] as string[] }
    if (!raw.includes('•')) return { intro: raw, bullets: [] as string[] }
    const parts = raw
      .split('•')
      .map((s) => s.trim())
      .filter(Boolean)
    const intro = parts[0].replace(/(Available Varieties:|Highlights:)\s*$/i, '').trim()
    const bullets = parts.slice(1).map((b) => b.replace(/(Available Varieties:|Highlights:)\s*$/i, '').trim()).filter(Boolean)
    return { intro, bullets }
  }, [product?.description])

  if (isLoading) {
    return <ProductDetailSkeleton />
  }

  if (error || !product) {
    return (
      <div className="luxury-container py-24 text-center">
        <h1 className="font-serif-luxury text-4xl text-[#252E17]">Creation Not Found</h1>
        <Link to="/shop" className="mt-6 inline-block btn-olive rounded-full px-8 py-3.5 text-xs uppercase tracking-widest">
          Return to Shop
        </Link>
      </div>
    )
  }

  const images = product.images?.length
    ? product.images.map((im) => ({ ...im, url: resolveMediaUrl(im.url) }))
    : [{ id: 0, url: resolveMediaUrl(product.primary_image), alt_text: product.title, is_featured: true, display_order: 0 }]

  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId) || product.variants?.[0]
  const isQuotationOnly = Boolean(product.is_quotation_only || (!activeVariant && !product.effective_price))
  const activePackaging = product.packaging_options?.find((p) => p.id === selectedPackagingId) || product.packaging_options?.[0]
  const unitPrice = isQuotationOnly ? 0 : parseFloat((activeVariant ? activeVariant.effective_price : product.effective_price) || '0')
  const regularPrice = isQuotationOnly ? 0 : parseFloat((activeVariant ? activeVariant.regular_price : product.regular_price) || '0')
  const pkgPrice = activePackaging ? parseFloat(activePackaging.price) : 0
  const availableStock = activeVariant ? activeVariant.stock_quantity : product.stock_quantity
  const savingsPct = regularPrice > unitPrice ? Math.round(((regularPrice - unitPrice) / regularPrice) * 100) : 0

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
    <div className="luxury-container pt-8 pb-28 sm:pt-12 lg:pb-12">
      {/* Breadcrumb */}
      <nav className="inline-flex flex-wrap items-center gap-1.5 text-xs text-[#6B645A] mb-7 bg-white/80 border border-[#E8DFCE] rounded-full px-4 py-1.5">
        <Link to="/" className="hover:text-[#39451F] transition">Home</Link>
        <span className="text-[#C6A46B]">/</span>
        <Link to={`/category/${product.category_slug}`} className="hover:text-[#39451F] transition">{product.category_name}</Link>
        <span className="text-[#C6A46B]">/</span>
        <span className="text-[#252E17] font-medium truncate max-w-[220px] sm:max-w-none">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Sticky Editorial Image Gallery */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 lg:sticky lg:top-28"
        >
          <div
            onClick={() => {
              setIsZooming(false)
              setLightboxOpen(true)
            }}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setIsZooming(true)
            }}
            onPointerLeave={() => setIsZooming(false)}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return
              const rect = e.currentTarget.getBoundingClientRect()
              const x = ((e.clientX - rect.left) / rect.width) * 100
              const y = ((e.clientY - rect.top) / rect.height) * 100
              setZoomOrigin({ x, y })
            }}
            onTouchStart={(e) => setTouchStartX(e.changedTouches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              if (touchStartX === null || images.length <= 1) return
              const delta = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX
              if (Math.abs(delta) > 40) {
                setSelectedImageIdx((i) =>
                  delta < 0 ? (i + 1) % images.length : (i - 1 + images.length) % images.length
                )
              }
              setTouchStartX(null)
            }}
            className="group relative aspect-[4/3] overflow-hidden bg-white border border-[#E8DFCE] rounded-3xl shadow-[0_20px_50px_rgba(37,46,23,0.08)] cursor-zoom-in"
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={images[selectedImageIdx]?.url}
                src={images[selectedImageIdx]?.url}
                alt={images[selectedImageIdx]?.alt_text || `${product.title} — Mrida Living India`}
                width={800}
                height={600}
                fetchPriority="high"
                decoding="async"
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: isZooming ? 1.55 : 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                style={{ transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }}
                className="w-full h-full object-cover will-change-transform"
              />
            </AnimatePresence>
            {savingsPct > 0 && (
              <span className="absolute top-4 left-4 rounded-full bg-[#252E17]/90 backdrop-blur-md text-[#FAF6ED] px-3.5 py-1 text-[11px] font-medium tracking-wider uppercase pointer-events-none">
                Save {savingsPct}%
              </span>
            )}
            {images.length > 1 && (
              <div className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-full bg-[#252E17]/75 backdrop-blur-md px-2.5 py-1.5">
                {images.map((im, idx) => (
                  <button
                    key={im.id}
                    type="button"
                    aria-label={`View photo ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedImageIdx(idx)
                    }}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      selectedImageIdx === idx ? 'w-5 bg-[#E6D0A2]' : 'w-1.5 bg-white/45'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setIsZooming(false)
                setLightboxOpen(true)
              }}
              aria-label="Inspect full-screen image"
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-[#FAF6ED]/90 hover:bg-white backdrop-blur-md border border-[#C6A46B]/50 px-3 py-1.5 text-[11px] font-medium text-[#252E17] shadow-sm transition"
            >
              <Expand className="w-3.5 h-3.5 text-[#C6A46B]" /> Zoom
            </button>
          </div>

          {images.length > 1 && (
            <div className="mt-4 flex gap-3 overflow-x-auto pb-1.5">
              {images.map((img, i) => (
                <motion.button
                  key={img.id}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setSelectedImageIdx(i)}
                  className={`relative w-20 h-20 shrink-0 rounded-2xl overflow-hidden transition-all ${
                    selectedImageIdx === i ? 'opacity-100 shadow-sm' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.url} alt={img.alt_text || product.title} width={80} height={80} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  {selectedImageIdx === i && (
                    <motion.span
                      layoutId="pdp-thumb-ring"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="absolute inset-0 rounded-2xl border-2 border-[#39451F] ring-2 ring-inset ring-[#C6A46B]/60 pointer-events-none"
                    />
                  )}
                </motion.button>
              ))}
            </div>
          )}

          {/* Trust Strip */}
          <div className="mt-6 grid grid-cols-3 gap-3">
            {[
              { icon: Sparkles, title: 'Handcrafted', sub: 'Curated in India' },
              { icon: Truck, title: 'Pan-India', sub: 'Safe Dispatch' },
              { icon: ShieldCheck, title: 'Verified UPI', sub: 'Zero Hidden Fees' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl bg-white/85 border border-[#E8DFCE] p-3.5 text-center shadow-[0_6px_18px_rgba(37,46,23,0.03)]"
              >
                <item.icon className="w-4 h-4 text-[#C6A46B] mx-auto mb-1" />
                <p className="text-xs font-medium text-[#252E17]">{item.title}</p>
                <p className="text-[10px] text-[#929D79]">{item.sub}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right: Product Details & Purchase Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="bg-white/95 border border-[#E8DFCE] rounded-3xl p-6 sm:p-8 shadow-[0_14px_40px_rgba(37,46,23,0.05)]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">{product.category_name}</p>
              <div className="flex items-center gap-2">
                <NativeShareButton
                  title={`${product.title} — Mrida Living India`}
                  text={`Check out ${product.title} by Mrida Living India`}
                  className="bg-white border-[#E8DFCE] text-[#6B645A] hover:border-[#39451F]"
                />
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    const wasSaved = has(product.id)
                    toggle(product.id)
                    pushToast(wasSaved ? 'Removed from wishlist' : 'Saved to wishlist')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs border transition ${
                    has(product.id)
                      ? 'bg-[#FAF6ED] border-[#C6A46B] text-[#252E17]'
                      : 'bg-white border-[#E8DFCE] text-[#6B645A] hover:border-[#39451F]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${has(product.id) ? 'fill-[#C6A46B] text-[#C6A46B]' : ''}`} />
                  {has(product.id) ? 'Saved' : 'Save'}
                </motion.button>
              </div>
            </div>

            <h1 className="font-serif-luxury text-3xl sm:text-5xl text-[#252E17] mt-2 leading-tight">
              {product.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-3 pb-5 border-b border-[#EDE2D2]">
              {isQuotationOnly ? (
                <span className="font-serif-luxury text-2xl font-semibold text-[#9A7B46]">
                  Pricing on Request
                </span>
              ) : (
                <>
                  <span className="font-serif-luxury text-3xl font-semibold text-[#252E17]">
                    {formatINR(unitPrice + pkgPrice)}
                  </span>
                  {regularPrice > unitPrice && (
                    <span className="text-base line-through text-[#929D79]">{formatINR(regularPrice)}</span>
                  )}
                  <span
                    className={`rounded-full text-[11px] font-medium px-3 py-1 ${
                      availableStock > 0
                        ? 'bg-[#39451F]/10 text-[#39451F]'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {availableStock > 0 ? `In Stock (${availableStock} available)` : 'Out of Stock'}
                  </span>
                </>
              )}
            </div>

            {/* Formatted Description */}
            <div className="mt-5 space-y-3.5">
              {parsedDescription.intro && (
                <p className="text-sm text-[#5A534A] leading-relaxed">{parsedDescription.intro}</p>
              )}
              {parsedDescription.bullets.length > 0 && (
                <div className="rounded-2xl bg-[#FAF6ED] border border-[#E8DFCE] p-4 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#C6A46B] font-semibold">
                    Key Highlights & Varieties
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {parsedDescription.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#252E17] leading-snug">
                        <Check className="w-3.5 h-3.5 text-[#C6A46B] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Variants */}
            {product.variants && product.variants.length > 0 && (
              <div className="mt-6">
                <label className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-semibold mb-2.5">
                  Select Edition / Size
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const isSel = activeVariant?.id === v.id
                    return (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`rounded-full px-4 py-2 border text-xs transition ${
                          isSel
                            ? 'border-[#39451F] bg-[#39451F] text-[#FAF6ED] shadow-xs'
                            : 'border-[#E8DFCE] bg-[#FAF6ED]/60 text-[#29251F] hover:border-[#C6A46B]'
                        }`}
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
              <div className="mt-6">
                <label className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-semibold mb-2.5">
                  Gift Packaging
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {product.packaging_options.map((pkg) => {
                    const isSel = activePackaging?.id === pkg.id
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(8)
                          setSelectedPackagingId(pkg.id)
                        }}
                        className={`p-3.5 rounded-2xl border text-left transition ${
                          isSel
                            ? 'border-[#39451F] bg-[#FAF6ED] ring-1 ring-[#39451F]'
                            : 'border-[#E8DFCE] bg-white hover:border-[#C6A46B]'
                        }`}
                      >
                        <p className="text-xs font-medium text-[#252E17]">{pkg.name}</p>
                        <p className="text-[11px] text-[#C6A46B] mt-0.5 font-medium">
                          {parseFloat(pkg.price) > 0 ? `+${formatINR(pkg.price)}` : 'Complimentary'}
                        </p>
                      </button>
                    )
                  })}
                </div>
                {activePackaging && (
                  <div className="mt-3">
                    <RibbonSwatchPreview
                      ribbonLabel={activePackaging.name}
                      wrapLabel={parseFloat(activePackaging.price) > 0 ? `+${formatINR(activePackaging.price)}` : 'Complimentary'}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Personalised Gift Message */}
            {product.is_customizable && (
              <div className="mt-6">
                <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-semibold mb-2">
                  <Gift className="w-3.5 h-3.5 text-[#C6A46B]" /> Personalised Gift Card Message (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Write a note to be printed on our botanical keepsake card..."
                  className="w-full rounded-2xl bg-[#FAF6ED]/50 border border-[#E8DFCE] px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                />
                {giftMessage.trim().length > 0 && (
                  <div className="mt-3">
                    <CalligraphyNotePreview message={giftMessage} occasion={product.category_name} />
                  </div>
                )}
              </div>
            )}

            {/* Quantity + Primary CTAs */}
            {isQuotationOnly ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={product.catalogue_segment === 'CORPORATE' ? '/corporate-gifting' : '/wedding-gifting'}
                  className="flex-1 btn-olive rounded-full py-3.5 px-6 text-center text-xs font-medium tracking-[0.18em] uppercase shadow-md"
                >
                  Request a Custom Quote
                </Link>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center rounded-full border border-[#E8DFCE] bg-[#FAF6ED]/70 p-1">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white transition"
                    aria-label="Decrease"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-4 text-sm font-semibold text-[#252E17]">{quantity}</span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white transition"
                    aria-label="Increase"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={availableStock <= 0}
                  onClick={(e) => {
                    triggerHaptic(14)
                    launchFly(images[0]?.url || product.primary_image, e.currentTarget)
                    addItem(buildCartPayload())
                    pushToast(`Added "${product.title}" to your bag`)
                  }}
                  className="flex-1 min-w-[170px] btn-olive rounded-full py-3.5 px-6 text-xs font-medium tracking-[0.18em] uppercase inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-40"
                >
                  <ShoppingBag className="w-4 h-4" /> Add to Bag
                </motion.button>

                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={availableStock <= 0}
                  onClick={() => {
                    addItem(buildCartPayload())
                    closeDrawer()
                    navigate('/checkout')
                  }}
                  className="rounded-full px-6 py-3.5 border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] text-xs font-medium tracking-[0.18em] uppercase transition disabled:opacity-40"
                >
                  Buy Now
                </motion.button>
              </div>
            )}

            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(`Hello Mrida Living India, I have an enquiry about "${product.title}" (SKU: ${product.sku}).`)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3.5 w-full rounded-full py-3 border border-[#C6A46B]/70 bg-[#FAF6ED]/70 text-[#252E17] hover:bg-[#EDE2D2]/70 text-xs font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4 text-[#39451F]" /> Enquire on WhatsApp (Custom / Bulk)
            </a>
          </div>

          {/* Pincode Delivery Checker */}
          <div className="p-5 sm:p-6 bg-white/95 border border-[#E8DFCE] rounded-3xl shadow-[0_10px_30px_rgba(37,46,23,0.04)]">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#252E17] font-semibold flex items-center gap-1.5 mb-3">
              <MapPin className="w-4 h-4 text-[#C6A46B]" /> Check Delivery Availability
            </p>
            <form onSubmit={checkPincode} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit pincode (e.g. 560038)"
                className="flex-1 rounded-full border border-[#E8DFCE] bg-[#FAF6ED]/60 px-4 py-2.5 text-xs focus:bg-white focus:outline-none focus:border-[#39451F] transition"
              />
              <button
                type="submit"
                disabled={pinChecking}
                className="btn-olive rounded-full px-5 py-2.5 text-xs uppercase tracking-wider"
              >
                {pinChecking ? 'Checking...' : 'Check'}
              </button>
            </form>
            {pinResult && (
              <div className={`mt-3 p-3 rounded-xl text-xs ${pinResult.serviceable ? 'bg-[#FAF6ED] text-[#39451F] border border-[#39451F]/20' : 'bg-red-50 text-red-700 border border-red-200'}`}>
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
            {product.delivery_info && (
              <p className="mt-3 text-[11px] text-[#6B645A] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#929D79] shrink-0" /> {product.delivery_info}
              </p>
            )}
          </div>

          {/* What's Included */}
          {product.whats_included && product.whats_included.length > 0 && (
            <div className="p-6 bg-white/95 border border-[#E8DFCE] rounded-3xl shadow-[0_10px_30px_rgba(37,46,23,0.04)]">
              <h2 className="font-serif-luxury text-2xl text-[#252E17] mb-3">What’s Inside This Hamper</h2>
              <ul className="space-y-2.5">
                {product.whats_included.map((item, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ delay: i * 0.05, duration: 0.35 }}
                    className="flex items-start gap-2.5 text-sm text-[#5A534A]"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#FAF6ED] border border-[#C6A46B]/40 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-[#C6A46B]" />
                    </span>
                    <span>{item}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      </div>

      {/* Related Products */}
      {product.related_products && product.related_products.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#E8DFCE]">
          <p className="text-[11px] uppercase tracking-[0.25em] text-[#C6A46B] font-semibold">Curated Pairings</p>
          <h2 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1 mb-8">You May Also Cherish</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {product.related_products.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Luxury Image Lightbox Viewer */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[70] bg-[#161C0E]/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close lightbox"
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-[#C6A46B]/40 text-[#FAF6ED] flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedImageIdx((i) => (i - 1 + images.length) % images.length)
                  }}
                  aria-label="Previous image"
                  className="absolute left-4 sm:left-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-[#C6A46B]/40 text-[#FAF6ED] flex items-center justify-center transition"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedImageIdx((i) => (i + 1) % images.length)
                  }}
                  aria-label="Next image"
                  className="absolute right-4 sm:right-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-[#C6A46B]/40 text-[#FAF6ED] flex items-center justify-center transition"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => setTouchStartX(e.changedTouches[0]?.clientX ?? null)}
              onTouchEnd={(e) => {
                if (touchStartX === null || images.length <= 1) return
                const delta = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX
                if (Math.abs(delta) > 40) {
                  setSelectedImageIdx((i) =>
                    delta < 0 ? (i + 1) % images.length : (i - 1 + images.length) % images.length
                  )
                }
                setTouchStartX(null)
              }}
              className="max-w-4xl w-full flex flex-col items-center gap-4"
            >
              <img
                src={images[selectedImageIdx]?.url}
                alt={images[selectedImageIdx]?.alt_text || product.title}
                className="max-h-[78vh] w-auto rounded-2xl object-contain border border-[#C6A46B]/30 shadow-2xl select-none"
              />
              <p className="text-xs tracking-[0.2em] uppercase text-[#E6D0A2]">
                {product.title} · {selectedImageIdx + 1} / {images.length}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Polished Mobile Sticky Bottom Buy Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF6ED]/94 backdrop-blur-xl border-t border-[#C6A46B]/45 px-4 py-3 shadow-[0_-12px_30px_rgba(37,46,23,0.14)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#6B645A] truncate">{product.title}</p>
            <p className="font-serif-luxury text-xl font-semibold text-[#252E17] leading-tight">
              {isQuotationOnly ? 'Pricing on Request' : formatINR((unitPrice + pkgPrice) * quantity)}
            </p>
          </div>
          {isQuotationOnly ? (
            <Link
              to={product.catalogue_segment === 'CORPORATE' ? '/corporate-gifting' : '/wedding-gifting'}
              className="btn-olive rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-wider shrink-0"
            >
              Request Quote
            </Link>
          ) : (
            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={(e) => {
                triggerHaptic(14)
                launchFly(images[0]?.url || product.primary_image, e.currentTarget)
                addItem(buildCartPayload())
                pushToast(`Added "${product.title}" to your bag`)
              }}
              className="btn-olive rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 disabled:opacity-40"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> Add to Bag
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
