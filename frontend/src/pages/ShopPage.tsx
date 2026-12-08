import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { apiRequest } from '../services/api'
import type { Category, Occasion, Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { useWishlistStore } from '../stores/wishlistStore'
import { usePageSEO } from '../hooks/useSiteSettings'

export function ShopPage() {
  usePageSEO('Shop Luxury Hampers & Gifts', 'Browse Mrida Living India curated hampers, wedding gifts, corporate boxes, and artisanal soy candles.')
  const [params, setParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState(params.get('search') || '')
  const [minPrice, setMinPrice] = useState(params.get('min_price') || '')
  const [maxPrice, setMaxPrice] = useState(params.get('max_price') || '')

  useEffect(() => {
    setSearchInput(params.get('search') || '')
    setMinPrice(params.get('min_price') || '')
    setMaxPrice(params.get('max_price') || '')
  }, [params])
  const wishlistIds = useWishlistStore((s) => s.productIds)

  const category = params.get('category') || ''
  const occasion = params.get('occasion') || ''
  const sort = params.get('sort') || 'popular'
  const inStock = params.get('in_stock') === 'true'
  const wishlistOnly = params.get('wishlist') === 'true'
  const page = Number(params.get('page') || 1)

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

  const products = wishlistOnly && wishlistIds.length === 0 ? [] : data?.results || []

  return (
    <div className="luxury-container py-12">
      <div className="border-b border-[#EDE2D2] pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.25em] uppercase text-[#C6A46B]">
            {wishlistOnly ? 'Saved Favourites' : 'Mrida Atelier Catalogue'}
          </p>
          <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">
            {wishlistOnly ? 'Your Wishlist' : 'Shop Curated Collections'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs uppercase tracking-wider text-[#6B645A]">Sort:</label>
          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs text-[#252E17] focus:outline-none focus:border-[#39451F]"
          >
            <option value="popular">Popularity</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Filter Sidebar */}
        <aside className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              updateParam('search', searchInput.trim())
            }}
            className="flex border border-[#EDE2D2] bg-white"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search hampers, candles..."
              className="flex-1 px-3 py-2.5 text-xs focus:outline-none"
            />
            <button type="submit" className="px-3 text-[#39451F]" aria-label="Search">
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="bg-white border border-[#EDE2D2] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-luxury text-xl text-[#252E17] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#C6A46B]" /> Filters
              </h2>
              <button
                onClick={() => {
                  setSearchInput('')
                  setMinPrice('')
                  setMaxPrice('')
                  setParams(new URLSearchParams())
                }}
                className="text-[11px] uppercase tracking-wider text-[#929D79] hover:text-[#39451F]"
              >
                Reset
              </button>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#6B645A] mb-2">Category</p>
              <div className="space-y-1.5">
                <button
                  onClick={() => updateParam('category', '')}
                  className={`block w-full text-left text-xs py-1 ${!category ? 'font-semibold text-[#39451F]' : 'text-[#6B645A]'}`}
                >
                  All Categories
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => updateParam('category', c.slug)}
                    className={`block w-full text-left text-xs py-1 ${category === c.slug ? 'font-semibold text-[#39451F]' : 'text-[#6B645A] hover:text-[#252E17]'}`}
                  >
                    {c.name} ({c.product_count})
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#6B645A] mb-2">Occasion</p>
              <select
                value={occasion}
                onChange={(e) => updateParam('occasion', e.target.value)}
                className="w-full border border-[#EDE2D2] px-2.5 py-2 text-xs bg-[#FAF6ED]"
              >
                <option value="">All Occasions</option>
                {occasions.map((o) => (
                  <option key={o.id} value={o.slug}>{o.name}</option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#6B645A] mb-2">Price Range (₹)</p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-1/2 border border-[#EDE2D2] px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-1/2 border border-[#EDE2D2] px-2 py-1.5 text-xs"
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
                }}
                className="mt-2 w-full border border-[#39451F] text-[#39451F] py-1.5 text-[11px] uppercase tracking-wider hover:bg-[#39451F] hover:text-white transition"
              >
                Apply Price
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#29251F] cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => updateParam('in_stock', e.target.checked ? 'true' : '')}
                className="accent-[#39451F]"
              />
              In Stock Only
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-96 bg-white animate-pulse border border-[#EDE2D2]" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#EDE2D2] p-14 text-center">
              <X className="w-8 h-8 mx-auto text-[#C6A46B] mb-2" />
              <p className="font-serif-luxury text-2xl text-[#252E17]">No matching creations found</p>
              <p className="text-xs text-[#6B645A] mt-1">Try adjusting your filters or explore our full atelier catalogue.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {data && (data.next || data.previous) && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <button
                    disabled={!data.previous}
                    onClick={() => updateParam('page', String(Math.max(1, page - 1)))}
                    className="px-4 py-2 border border-[#39451F] text-xs uppercase tracking-wider disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-[#6B645A]">Page {page}</span>
                  <button
                    disabled={!data.next}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="px-4 py-2 border border-[#39451F] text-xs uppercase tracking-wider disabled:opacity-40"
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
  )
}
