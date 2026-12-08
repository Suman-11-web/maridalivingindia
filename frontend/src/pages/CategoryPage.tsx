import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../services/api'
import type { Category, Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { usePageSEO } from '../hooks/useSiteSettings'

export function CategoryPage() {
  const { slug = '' } = useParams()
  const { data: category } = useQuery<Category>({
    queryKey: ['category', slug],
    queryFn: () => apiRequest(`/categories/${slug}/`),
    enabled: Boolean(slug),
  })
  const { data: prodRes, isLoading } = useQuery<{ results: Product[] }>({
    queryKey: ['category-products', slug],
    queryFn: () => apiRequest(`/products/?category=${slug}`),
    enabled: Boolean(slug),
  })

  usePageSEO(category?.seo_title || category?.name || 'Collection', category?.seo_description || category?.description)

  const products = prodRes?.results || []

  return (
    <div>
      <section className="relative py-20 bg-[#252E17] text-[#FAF6ED] overflow-hidden">
        {category?.banner_url && (
          <img
            src={category.banner_url}
            alt={category.name}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="luxury-container relative z-10 max-w-3xl">
          <nav className="text-xs text-[#C6A46B] mb-3">
            <Link to="/" className="hover:underline">Home</Link> / <Link to="/shop" className="hover:underline">Shop</Link> / <span>{category?.name}</span>
          </nav>
          <h1 className="font-serif-luxury text-4xl sm:text-6xl">{category?.name || 'Curated Collection'}</h1>
          <p className="mt-3 text-sm sm:text-base text-[#EDE2D2]/90 leading-relaxed">
            {category?.description || category?.subtitle}
          </p>
        </div>
      </section>

      <section className="luxury-container py-14">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => <div key={n} className="h-96 bg-white animate-pulse" />)}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-[#EDE2D2] p-14 text-center">
            <p className="font-serif-luxury text-2xl text-[#252E17]">New creations arriving soon</p>
            <Link to="/shop" className="mt-4 inline-block btn-olive px-6 py-3 text-xs uppercase tracking-widest">
              Explore All Collections
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  )
}
