import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Heart, LayoutGrid, Rows2, RotateCcw, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { apiRequest } from '../services/api'
import type { Category, Occasion, Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { ProductGridSkeleton } from '../components/LuxuryUI'
import { GiftRouletteButton } from '../components/EpicLuxuryUI'
import { useWishlistStore } from '../stores/wishlistStore'
import { useCartStore } from '../stores/cartStore'
import { useToastStore } from '../components/ToastContainer'
import { buildBreadcrumbJsonLd, SITE_URL, usePageSEO } from '../hooks/useSiteSettings'

export function ShopPage() {
  const [params, setParams] = useSearchParams()
  const isWishlistView = params.get('wishlist') === 'true'
  usePageSEO(
    isWishlistView ? 'Your Wishlist' : 'Shop Luxury Gift Hampers & Personalized Gifts',
    'Shop customized gift hampers, wedding return gifts, corporate gifting boxes, festive gift hampers, and artisanal soy candles by Mrida Living India in Bengaluru with pan-India delivery.',
    {
      noIndex: isWishlistView,
      canonicalPath: '/shop',
      jsonLd: isWishlistView
        ? null
        : {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                name: 'Shop Luxury Gift Hampers & Personalized Gifts',
                url: `${SITE_URL}/shop`,
              },
              buildBreadcrumbJsonLd([
                { name: 'Home', path: '/' },
                { name: 'Shop', path: '/shop' },
              ]),
            ],
          },
    }
  )
  const [searchInput, setSearchInput] = useState(params.get('search') || '')
  const [minPrice, setMinPrice] = useState(params.get('min_price') || '')
  const [maxPrice, setMaxPrice] = useState(params.get('max_price') || '')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [mobileCols, setMobileCols] = useState<1 | 2>(2)

  useEffect(() => {
    setSearchInput(params.get('search') || '')
    setMinPrice(params.get('min_price') || '')
    setMaxPrice(params.get('max_price') || '')
  }, [params])

  const wishlistIds = useWishlistStore((s) => s.productIds)
  const addItem = useCartStore((s) => s.addItem)
  const pushToast = useToastStore((s) => s.push)

  const category = params.get('category') || ''
  const occasion = params.get('occasion') || ''
  const sort = params.get('sort') || 'popular'
  const inStock = params.get('in_stock') === 'true'
  const wishlistOnly = params.get('wishlist') === 'true'
  const page = Number(params.get('page') || 1)

  const activeFilterCount =
    (category ? 1 : 0) +
    (occasion ? 1 : 0) +
    (inStock ? 1 : 0) +
    (params.get('min_price') || params.get('max_price') ? 1 : 0) +
    (params.get('search') ? 1 : 0)

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => apiRequest('/categories/'),
  })
  const { data: occasions = [] } = useQuery<Occasion[]>({
    queryKey: ['occasions'],
    queryFn: () => apiRequest('/occasions/'),
  })

  const queryStr = new URLSearchParams()
  if (params.get('search')) queryStr.set('search', params.get('search')!)
  if (category) queryStr.set('category', category)
  if (occasion) queryStr.set('occasion', occasion)
  if (sort) queryStr.set('sort', sort)
  if (inStock) queryStr.set('in_stock', 'true')
  if (params.get('min_price')) queryStr.set('min_price', params.get('min_price')!)
  if (params.get('max_price')) queryStr.set('max_price', params.get('max_price')!)
  if (wishlistOnly && wishlistIds.length > 0) queryStr.set('ids', wishlistIds.join(','))
  queryStr.set('page', String(page))

  const { data, isLoading } = useQuery<{ count: number; results: Product[]; next: string | null; previous: string | null }>({
    queryKey: ['shop-products', queryStr.toString(), wishlistOnly ? wishlistIds.join(',') : 'all'],
    queryFn: () => apiRequest(`/products/?${queryStr.toString()}`),
    enabled: !wishlistOnly || wishlistIds.length > 0,
  })

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(params)
    if (val) next.set(key, val)
    else next.delete(key)
    if (key !== 'page') {
      next.set('page', '1')
    }
    setParams(next)
  }

  const resetAllFilters = () => {
    setSearchInput('')
    setMinPrice('')
    setMaxPrice('')
    setParams(wishlistOnly ? new URLSearchParams({ wishlist: 'true' }) : new URLSearchParams())
  }

  const products = wishlistOnly && wishlistIds.length === 0 ? [] : data?.results || []

  const filterCard = (
    <div className="bg-white/95 border border-[#E8DFCE] rounded-3xl p-5 sm:p-6 space-y-6 shadow-[0_12px_34px_rgba(37,46,23,0.04)]">
      <div className="flex items-center justify-between border-b border-[#EDE2D2] pb-3.5">
        <h2 className="font-serif-luxury text-2xl text-[#252E17] flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#C6A46B]" /> Refine
        </h2>
        <button
          onClick={resetAllFilters}
          className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#929D79] hover:text-[#39451F] transition"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      {/* Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          updateParam('search', searchInput.trim())
        }}
        className="flex items-center rounded-full border border-[#E8DFCE] bg-[#FAF6ED]/60 px-3.5 py-1.5 focus-within:border-[#39451F] focus-within:bg-white transition"
      >
        <Search className="w-3.5 h-3.5 text-[#929D79] shrink-0" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search hampers, candles..."
          className="flex-1 bg-transparent px-2.5 py-1 text-xs text-[#252E17] focus:outline-none"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('')
              updateParam('search', '')
            }}
            className="text-[#929D79] hover:text-[#252E17]"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {/* Categories */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#929D79] font-semibold mb-2.5">Category</p>
        <div className="flex flex-wrap lg:flex-col gap-1.5">
          <button
            onClick={() => updateParam('category', '')}
            className={`px-3.5 py-2 rounded-xl text-left text-xs transition flex items-center justify-between ${
              !category
                ? 'bg-[#39451F] text-[#FAF6ED] font-medium shadow-xs'
                : 'bg-[#FAF6ED]/60 text-[#5A534A] hover:bg-[#F1E8D7]'
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => updateParam('category', c.slug)}
              className={`px-3.5 py-2 rounded-xl text-left text-xs transition flex items-center justify-between gap-2 ${
                category === c.slug
                  ? 'bg-[#39451F] text-[#FAF6ED] font-medium shadow-xs'
                  : 'bg-[#FAF6ED]/60 text-[#5A534A] hover:bg-[#F1E8D7]'
              }`}
            >
              <span className="truncate">{c.name}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${category === c.slug ? 'bg-white/20 text-[#FAF6ED]' : 'bg-white text-[#929D79]'}`}>
                {c.product_count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Occasion */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#929D79] font-semibold mb-2">Occasion</p>
        <select
          value={occasion}
          onChange={(e) => updateParam('occasion', e.target.value)}
          className="w-full rounded-xl border border-[#E8DFCE] px-3.5 py-2.5 text-xs bg-[#FAF6ED]/70 text-[#252E17] focus:bg-white focus:outline-none focus:border-[#39451F] transition"
        >
          <option value="">All Occasions</option>
          {occasions.map((o) => (
            <option key={o.id} value={o.slug}>
              {o.name}
            </option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#929D79] font-semibold mb-2">Price Range (₹)</p>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-1/2 rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/60 px-3 py-2 text-xs focus:bg-white focus:outline-none focus:border-[#39451F]"
          />
          <input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-1/2 rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/60 px-3 py-2 text-xs focus:bg-white focus:outline-none focus:border-[#39451F]"
          />
        </div>
        <button
          onClick={() => {
            const next = new URLSearchParams(params)
            if (minPrice) next.set('min_price', minPrice)
            else next.delete('min_price')
            if (maxPrice) next.set('max_price', maxPrice)
            else next.delete('max_price')
            next.set('page', '1')
            setParams(next)
            setMobileFiltersOpen(false)
          }}
          className="mt-2.5 w-full rounded-full border border-[#39451F] text-[#39451F] py-2 text-[11px] font-medium uppercase tracking-widest hover:bg-[#39451F] hover:text-[#FAF6ED] transition"
        >
          Apply Price
        </button>
      </div>

      {/* Stock Toggle */}
      <label className="flex items-center justify-between p-3 rounded-xl bg-[#FAF6ED]/70 border border-[#E8DFCE] text-xs text-[#252E17] cursor-pointer">
        <span>In Stock Only</span>
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => updateParam('in_stock', e.target.checked ? 'true' : '')}
          className="w-4 h-4 accent-[#39451F] rounded"
        />
      </label>
    </div>
  )

  return (
    <div>
      {/* Editorial Header */}
      <section className="luxury-grain luxury-ambient-glow bg-gradient-to-b from-[#F5EFE2] via-[#FAF6ED] to-[#FAF6ED] border-b border-[#E8DFCE] py-10 sm:py-14">
        <div className="luxury-container relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.26em] uppercase text-[#C6A46B] font-semibold">
              {wishlistOnly ? <Heart className="w-3.5 h-3.5 fill-[#C6A46B]" /> : <Sparkles className="w-3.5 h-3.5" />}
              {wishlistOnly ? 'Saved Favourites' : 'Mrida Atelier Catalogue'}
            </p>
            <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1.5">
              {wishlistOnly ? 'Your Wishlist' : 'Shop Curated Collections'}
            </h1>
            {typeof data?.count === 'number' && !isLoading && (
              <p className="text-xs text-[#6B645A] mt-2">
                Showing {products.length} of {wishlistOnly ? wishlistIds.length : data.count}{' '}
                {(wishlistOnly ? wishlistIds.length : data.count) === 1 ? 'creation' : 'creations'}
              </p>
            )}
          </motion.div>

          {/* Controls Bar */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="flex flex-wrap items-center gap-2.5"
          >
            {!wishlistOnly && products.length > 1 && (
              <GiftRouletteButton
                products={products}
                onAddToCart={(p) => {
                  addItem({
                    item_type: 'PRODUCT',
                    product_id: p.id,
                    slug: p.slug,
                    title: p.title,
                    unit_price: parseFloat(p.effective_price || '0'),
                    packaging_price: 0,
                    quantity: 1,
                    image_url: p.primary_image,
                  })
                  pushToast(`Added "${p.title}" to your bag`)
                }}
              />
            )}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 rounded-full bg-white border border-[#E8DFCE] px-4 py-2.5 text-xs font-medium text-[#252E17] shadow-xs active:scale-95 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#C6A46B]" />
              Filters
              {activeFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#39451F] text-[#FAF6ED] text-[10px] flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Mobile 2-Col / 1-Col Boutique Grid Toggle */}
            <div className="sm:hidden inline-flex items-center rounded-full bg-white border border-[#E8DFCE] p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setMobileCols(2)}
                aria-label="Two column grid"
                className={`p-1.5 rounded-full transition ${mobileCols === 2 ? 'bg-[#39451F] text-[#FAF6ED]' : 'text-[#6B645A]'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMobileCols(1)}
                aria-label="Single column grid"
                className={`p-1.5 rounded-full transition ${mobileCols === 1 ? 'bg-[#39451F] text-[#FAF6ED]' : 'text-[#6B645A]'}`}
              >
                <Rows2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E8DFCE] pl-4 pr-2 py-1.5 shadow-xs">
              <label className="text-[11px] uppercase tracking-wider text-[#929D79]">Sort:</label>
              <select
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="bg-transparent pr-2 py-1 text-xs font-medium text-[#252E17] focus:outline-none cursor-pointer"
              >
                <option value="popular">Popularity</option>
                <option value="newest">Newest Arrivals</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="luxury-container py-8 sm:py-12">
        {/* Mobile Swipe-to-Close Draggable Filter Bottom Sheet */}
        <AnimatePresence>
          {mobileFiltersOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileFiltersOpen(false)}
                className="lg:hidden fixed inset-0 z-50 bg-[#1B2210]/55 backdrop-blur-[3px]"
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                drag="y"
                dragConstraints={{ top: 0 }}
                dragElastic={{ top: 0, bottom: 0.35 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 90 || info.velocity.y > 400) setMobileFiltersOpen(false)
                }}
                className="lg:hidden fixed bottom-0 inset-x-0 z-50 max-h-[84vh] bg-[#FAF6ED] rounded-t-3xl border-t border-[#C6A46B]/45 shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="pt-3 pb-2 flex flex-col items-center border-b border-[#E8DFCE] bg-[#FAF6ED]">
                  <span className="w-11 h-1 rounded-full bg-[#C6A46B]/60" />
                  <div className="w-full px-5 pt-2 flex items-center justify-between">
                    <span className="text-xs uppercase tracking-[0.22em] text-[#929D79] font-semibold">Swipe down to close</span>
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen(false)}
                      aria-label="Close filters"
                      className="w-8 h-8 rounded-full bg-white border border-[#E8DFCE] flex items-center justify-center text-[#252E17]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="overflow-y-auto p-4 pb-8">{filterCard}</div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Desktop Sticky Sidebar */}
          <aside className="hidden lg:block lg:sticky lg:top-28 h-fit">{filterCard}</aside>

          {/* Product Grid */}
          <div className="lg:col-span-3">
            {isLoading ? (
              <ProductGridSkeleton count={6} columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
            ) : products.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white border border-[#E8DFCE] rounded-3xl p-12 sm:p-16 text-center shadow-[0_12px_34px_rgba(37,46,23,0.04)]"
              >
                <div className="w-14 h-14 rounded-full bg-[#FAF6ED] border border-[#E8DFCE] flex items-center justify-center mx-auto mb-4">
                  {wishlistOnly ? <Heart className="w-6 h-6 text-[#C6A46B]" /> : <X className="w-6 h-6 text-[#C6A46B]" />}
                </div>
                <p className="font-serif-luxury text-3xl text-[#252E17]">
                  {wishlistOnly ? 'Your wishlist is waiting' : 'No matching creations found'}
                </p>
                <p className="text-xs text-[#6B645A] mt-2 max-w-sm mx-auto">
                  {wishlistOnly
                    ? 'Tap the heart on any hamper or gift box to curate your personal favourites.'
                    : 'Try adjusting your filters or explore our full atelier catalogue.'}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  {wishlistOnly ? (
                    <Link
                      to="/shop"
                      className="btn-olive rounded-full px-7 py-3 text-xs uppercase tracking-widest inline-flex items-center gap-2"
                    >
                      Explore Collections <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <button
                      onClick={resetAllFilters}
                      className="btn-olive rounded-full px-7 py-3 text-xs uppercase tracking-widest"
                    >
                      Reset All Filters
                    </button>
                  )}
                </div>
              </motion.div>
            ) : (
              <>
                <div className={`grid ${mobileCols === 2 ? 'grid-cols-2 gap-3 sm:gap-6' : 'grid-cols-1 gap-5'} sm:grid-cols-2 lg:grid-cols-3`}>
                  {products.map((p, idx) => (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: Math.min(idx * 0.05, 0.3), ease: [0.22, 1, 0.36, 1] }}
                    >
                      <ProductCard product={p} />
                    </motion.div>
                  ))}
                </div>

                {data && (data.next || data.previous) && (
                  <div className="mt-12 flex items-center justify-center gap-3">
                    <button
                      disabled={!data.previous}
                      onClick={() => updateParam('page', String(Math.max(1, page - 1)))}
                      className="rounded-full px-5 py-2.5 border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] text-xs font-medium uppercase tracking-wider disabled:opacity-35 transition"
                    >
                      Previous
                    </button>
                    <span className="px-4 py-2 rounded-full bg-white border border-[#E8DFCE] text-xs font-medium text-[#252E17]">
                      Page {page}
                    </span>
                    <button
                      disabled={!data.next}
                      onClick={() => updateParam('page', String(page + 1))}
                      className="rounded-full px-5 py-2.5 border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] text-xs font-medium uppercase tracking-wider disabled:opacity-35 transition"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
