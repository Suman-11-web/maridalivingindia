import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../services/api'
import type { Category, Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { buildBreadcrumbJsonLd, SITE_URL, usePageSEO } from '../hooks/useSiteSettings'

export function CategoryPage() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page') || 1))

  const {
    data: category,
    isLoading: categoryLoading,
    isError: categoryError,
  } = useQuery<Category>({
    queryKey: ['category', slug],
    queryFn: () => apiRequest(`/categories/${slug}/`),
    enabled: Boolean(slug),
    retry: false,
  })

  const { data: prodRes, isLoading: productsLoading } = useQuery<{
    count: number
    results: Product[]
    next: string | null
    previous: string | null
  }>({
    queryKey: ['category-products', slug, page],
    queryFn: () => apiRequest(`/products/?category=${encodeURIComponent(slug)}&page=${page}`),
    enabled: Boolean(slug) && Boolean(category),
  })

  usePageSEO(
    categoryError
      ? 'Collection Not Found'
      : category?.seo_title || (category?.name ? `${category.name} | Luxury Gift Hampers Bengaluru` : 'Curated Gift Hampers'),
    category?.seo_description ||
      category?.description ||
      (category?.name
        ? `Explore ${category.name} by Mrida Living India. Handcrafted luxury gift hampers curated in Bengaluru with pan-India delivery.`
        : 'Explore curated luxury gift hampers by Mrida Living India in Bengaluru with pan-India delivery.'),
    {
      noIndex: categoryError,
      canonicalPath: slug ? `/category/${slug}` : undefined,
      ogImage: category?.banner_url || undefined,
      jsonLd: category
        ? {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                name: category.name,
                description: category.seo_description || category.description,
                url: `${SITE_URL}/category/${category.slug}`,
              },
              buildBreadcrumbJsonLd([
                { name: 'Home', path: '/' },
                { name: 'Shop', path: '/shop' },
                { name: category.name, path: `/category/${category.slug}` },
              ]),
            ],
          }
        : null,
    }
  )

  if (categoryError) {
    return (
      <div className="luxury-container py-24 text-center">
        <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">Collection Not Found</p>
        <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-2">
          We couldn’t find that collection
        </h1>
        <p className="text-sm text-[#6B645A] mt-3 max-w-md mx-auto">
          This collection link may have moved or is no longer active. Explore our current curated hampers below.
        </p>
        <Link to="/shop" className="mt-7 inline-block btn-olive px-8 py-3.5 text-xs uppercase tracking-[0.2em]">
          Explore All Collections
        </Link>
      </div>
    )
  }

  const products = prodRes?.results || []
  const isLoading = categoryLoading || productsLoading

  const setPage = (nextPage: number) => {
    const next = new URLSearchParams(params)
    next.set('page', String(Math.max(1, nextPage)))
    setParams(next)
  }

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
            <Link to="/" className="hover:underline">Home</Link> /{' '}
            <Link to="/shop" className="hover:underline">Shop</Link> /{' '}
            <span>{category?.name || 'Loading...'}</span>
          </nav>
          <h1 className="font-serif-luxury text-4xl sm:text-6xl">
            {category?.name || (categoryLoading ? 'Loading Collection...' : 'Curated Collection')}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#EDE2D2]/90 leading-relaxed">
            {category?.description || category?.subtitle}
          </p>
        </div>
      </section>

      <section className="luxury-container py-14">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-96 bg-white animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-[#EDE2D2] p-14 text-center">
            <p className="font-serif-luxury text-2xl text-[#252E17]">New creations arriving soon</p>
            <Link to="/shop" className="mt-4 inline-block btn-olive px-6 py-3 text-xs uppercase tracking-widest">
              Explore All Collections
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
            {prodRes && (prodRes.next || prodRes.previous) && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  disabled={!prodRes.previous}
                  onClick={() => setPage(page - 1)}
                  className="px-4 py-2 border border-[#39451F] text-xs uppercase tracking-wider disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs text-[#6B645A]">Page {page}</span>
                <button
                  disabled={!prodRes.next}
                  onClick={() => setPage(page + 1)}
                  className="px-4 py-2 border border-[#39451F] text-xs uppercase tracking-wider disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
