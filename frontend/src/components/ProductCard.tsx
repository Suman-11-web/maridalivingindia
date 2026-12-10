import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, Eye, Heart, ShoppingBag } from 'lucide-react'
import type { Product } from '../types'
import { formatINR, resolveMediaUrl } from '../services/api'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { useToastStore } from './ToastContainer'

interface ProductCardProps {
  product: Product
  onQuickView?: (product: Product) => void
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem)
  const { toggle, has } = useWishlistStore()
  const pushToast = useToastStore((s) => s.push)
  const wished = has(product.id)
  const [added, setAdded] = useState(false)

  const isQuotationOnly = Boolean(product.is_quotation_only || !product.effective_price)

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault()
    if (isQuotationOnly || !product.in_stock || !product.effective_price) return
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
      transition={{ duration: 0.4 }}
      className="group bg-white rounded-2xl border border-[#E8DFCE] overflow-hidden flex flex-col shadow-[0_6px_24px_-14px_rgba(37,46,23,0.14)] hover:shadow-[0_18px_36px_-16px_rgba(37,46,23,0.2)] transition-all duration-300"
    >
      <div className="relative aspect-[4/3.6] overflow-hidden bg-[#F4EDE0]">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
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
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Top-left subtle badge */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {isQuotationOnly && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] tracking-wider uppercase font-medium bg-[#C6A46B] text-[#252E17]">
              Custom Quote
            </span>
          )}
          {!isQuotationOnly && product.discount_percent > 0 && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] tracking-wider uppercase font-medium bg-[#39451F] text-[#FAF6ED]">
              Save {product.discount_percent}%
            </span>
          )}
          {!isQuotationOnly && !product.in_stock && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] tracking-wider uppercase bg-[#29251F]/90 text-white">
              Sold Out
            </span>
          )}
        </div>

        {/* Top-right floating heart & quick view matching reference */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={() => {
              toggle(product.id)
              pushToast(wished ? 'Removed from wishlist' : 'Saved to wishlist')
            }}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-[#39451F] hover:bg-white shadow-xs transition"
          >
            <Heart className={`w-4 h-4 ${wished ? 'fill-[#C6A46B] text-[#C6A46B]' : ''}`} />
          </motion.button>
          {onQuickView && (
            <button
              onClick={() => onQuickView(product)}
              aria-label="Quick preview"
              className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-[#39451F] hover:bg-white shadow-xs opacity-0 group-hover:opacity-100 transition"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <Link
          to={`/product/${product.slug}`}
          className="font-serif-luxury text-lg font-medium text-[#29251F] hover:text-[#39451F] leading-snug line-clamp-1"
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
            className="mt-3.5 w-full rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-2.5 text-xs font-medium tracking-wide inline-flex items-center justify-center gap-1.5 transition"
          >
            Request a Quote
          </Link>
        ) : (
          <button
            onClick={handleQuickAdd}
            disabled={!product.in_stock}
            className="mt-3.5 w-full rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-2.5 text-xs font-medium tracking-wide inline-flex items-center justify-center gap-1.5 transition disabled:opacity-40"
          >
            {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            {added ? 'Added to Bag' : 'Add to Cart'}
          </button>
        )}
      </div>
    </motion.article>
  )
}
