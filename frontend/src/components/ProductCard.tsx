import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Eye, Heart, ShoppingBag } from 'lucide-react'
import type { Product } from '../types'
import { formatINR, resolveMediaUrl } from '../services/api'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { useToastStore } from './ToastContainer'
import { triggerHaptic } from './LuxuryUI'
import { useFlyToBagStore } from './EpicLuxuryUI'

interface ProductCardProps {
  product: Product
  onQuickView?: (product: Product) => void
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem)
  const launchFly = useFlyToBagStore((s) => s.launch)
  const { toggle, has } = useWishlistStore()
  const pushToast = useToastStore((s) => s.push)
  const wished = has(product.id)
  const [added, setAdded] = useState(false)
  const [heartBurst, setHeartBurst] = useState(false)

  const isQuotationOnly = Boolean(product.is_quotation_only || !product.effective_price)
  const secondaryImageUrl =
    product.images && product.images.length > 1 ? resolveMediaUrl(product.images[1].url) : null

  const handleQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    if (isQuotationOnly || !product.in_stock || !product.effective_price) return
    triggerHaptic(14)
    launchFly(product.primary_image, e.currentTarget)
    addItem({
      item_type: 'PRODUCT',
      product_id: product.id,
      slug: product.slug,
      title: product.title,
      unit_price: parseFloat(product.effective_price),
      packaging_price: 0,
      quantity: 1,
      image_url: product.primary_image,
    })
    setAdded(true)
    pushToast(`Added "${product.title}" to your bag`)
    setTimeout(() => setAdded(false), 1200)
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="group bg-white rounded-2xl border border-[#E8DFCE] hover:border-[#C6A46B]/80 overflow-hidden flex flex-col shadow-[0_6px_24px_-14px_rgba(37,46,23,0.14)] hover:shadow-[0_22px_42px_-18px_rgba(37,46,23,0.24)] hover:-translate-y-1.5 transition-all duration-300"
    >
      <div className="relative aspect-[4/3.6] overflow-hidden bg-[#F4EDE0]">
        <Link to={`/product/${product.slug}`} className="block w-full h-full relative">
          <img
            src={resolveMediaUrl(product.primary_image)}
            alt={product.title}
            width={600}
            height={540}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              const target = e.currentTarget
              if (!target.dataset.fallbackApplied) {
                target.dataset.fallbackApplied = '1'
                target.src = '/images/hero-bg.webp'
              }
            }}
            className={`w-full h-full object-cover transition-all duration-700 ease-out group-hover:scale-[1.07] ${
              secondaryImageUrl ? 'group-hover:opacity-0' : ''
            }`}
          />
          {secondaryImageUrl && (
            <img
              src={secondaryImageUrl}
              alt={`${product.title} alternate view`}
              width={600}
              height={540}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover opacity-0 scale-105 group-hover:opacity-100 group-hover:scale-100 transition-all duration-700 ease-out"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#252E17]/28 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-350 pointer-events-none" />
        </Link>

        {/* Animated Antique-Gold Heart Burst Overlay on Wishlist Save */}
        <AnimatePresence>
          {heartBurst && (
            <motion.div
              initial={{ opacity: 0, scale: 0.45 }}
              animate={{ opacity: [0, 1, 0], scale: [0.5, 1.25, 1.5] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
              aria-hidden="true"
            >
              <span className="w-14 h-14 rounded-full bg-[#FAF6ED]/88 backdrop-blur-xs border border-[#C6A46B] flex items-center justify-center shadow-lg">
                <Heart className="w-7 h-7 fill-[#C6A46B] text-[#C6A46B]" />
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top-left subtle badge */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
          {isQuotationOnly && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] tracking-wider uppercase font-medium bg-[#C6A46B] text-[#252E17] shadow-2xs">
              Custom Quote
            </span>
          )}
          {!isQuotationOnly && product.discount_percent > 0 && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] tracking-wider uppercase font-medium bg-[#39451F] text-[#FAF6ED] shadow-2xs">
              Save {product.discount_percent}%
            </span>
          )}
          {!isQuotationOnly && !product.in_stock && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] tracking-wider uppercase bg-[#29251F]/90 text-white">
              Sold Out
            </span>
          )}
        </div>

        {/* Top-right floating heart + mobile Quick Preview tap button */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={() => {
              const willSave = !wished
              triggerHaptic(12)
              toggle(product.id)
              if (willSave) {
                setHeartBurst(true)
                setTimeout(() => setHeartBurst(false), 680)
              }
              pushToast(wished ? 'Removed from wishlist' : 'Saved to wishlist')
            }}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center text-[#39451F] hover:bg-white shadow-xs transition"
          >
            <Heart className={`w-4 h-4 ${wished ? 'fill-[#C6A46B] text-[#C6A46B]' : ''}`} />
          </motion.button>
          {onQuickView && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => {
                triggerHaptic(8)
                onQuickView(product)
              }}
              aria-label="Quick preview"
              className="sm:hidden w-8 h-8 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center text-[#252E17] border border-[#C6A46B]/40 shadow-xs"
            >
              <Eye className="w-3.5 h-3.5 text-[#C6A46B]" />
            </motion.button>
          )}
        </div>

        {/* Slide-up Translucent Quick Action Bar on Desktop Hover */}
        {onQuickView && (
          <div className="hidden sm:flex absolute inset-x-3 bottom-3 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none group-hover:pointer-events-auto">
            <button
              type="button"
              onClick={() => onQuickView(product)}
              aria-label="Quick preview"
              className="w-full py-2 px-3 rounded-full bg-[#FAF6ED]/92 hover:bg-white backdrop-blur-md border border-[#C6A46B]/50 text-[#252E17] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 shadow-md transition"
            >
              <Eye className="w-3.5 h-3.5 text-[#C6A46B]" /> Quick View
            </button>
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <Link
          to={`/product/${product.slug}`}
          className="font-serif-luxury text-lg font-medium text-[#29251F] group-hover:text-[#39451F] leading-snug line-clamp-1 transition-colors"
        >
          {product.title}
        </Link>
        <div className="mt-1 flex items-baseline gap-2">
          {isQuotationOnly ? (
            <span className="text-xs font-semibold uppercase tracking-wider text-[#9A7B46]">
              Pricing on Request
            </span>
          ) : (
            <>
              <span className="text-sm font-semibold text-[#252E17]">
                {formatINR(product.effective_price || '0')}
              </span>
              {product.discount_price &&
                product.regular_price &&
                parseFloat(product.discount_price) < parseFloat(product.regular_price) && (
                  <span className="text-xs line-through text-[#929D79]">
                    {formatINR(product.regular_price)}
                  </span>
                )}
            </>
          )}
        </div>

        {isQuotationOnly ? (
          <Link
            to={product.catalogue_segment === 'CORPORATE' ? '/corporate-gifting' : `/product/${product.slug}`}
            className="mt-3.5 w-full btn-olive rounded-full py-2.5 text-xs font-medium tracking-wide inline-flex items-center justify-center gap-1.5"
          >
            Request a Quote
          </Link>
        ) : (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={handleQuickAdd}
            disabled={!product.in_stock}
            className="mt-3.5 w-full btn-olive rounded-full py-2.5 text-xs font-medium tracking-wide inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            {added ? <Check className="w-3.5 h-3.5 text-[#E6D0A2]" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            {added ? 'Added to Bag' : 'Add to Cart'}
          </motion.button>
        )}
      </div>
    </motion.article>
  )
}
