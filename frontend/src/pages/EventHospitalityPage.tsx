import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../services/api'
import { usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'
import { NotFoundPage } from './StaticPages'
import type { Product } from '../types'

/**
 * Reserved route for the upcoming Event & Hospitality Gifting segment.
 * Remains strictly unpublished and hidden (renders NotFoundPage) until
 * `WebsiteSettings.show_event_hospitality_segment` is explicitly enabled
 * after the client shares the approved catalogue.
 */
export function EventHospitalityPage() {
  const { data: siteData, isLoading } = useSiteSettings()
  const isPublished = Boolean(siteData?.settings?.show_event_hospitality_segment)

  usePageSEO(
    'Event & Hospitality Gifting',
    'Curated event and hospitality gifting hampers by Mrida Living.'
  )

  const { data: productsRes } = useQuery<{ results?: Product[] }>({
    queryKey: ['event-hospitality-catalogue-products'],
    queryFn: () => apiRequest('/products/?catalogue_segment=EVENT_HOSPITALITY'),
    enabled: isPublished,
    staleTime: 30_000,
  })

  if (isLoading) {
    return <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#6B645A]">Loading...</div>
  }

  if (!isPublished) {
    return <NotFoundPage />
  }

  const items = productsRes?.results || []

  return (
    <div className="luxury-container py-16 space-y-8">
      <div className="max-w-2xl">
        <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">
          Event &amp; Hospitality Gifting
        </p>
        <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">
          Event &amp; Hospitality Collection
        </h1>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-[#6B645A]">
          No Event &amp; Hospitality collections are published yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article key={item.id} className="bg-white rounded-2xl border border-[#E8DFCE] p-5">
              <h2 className="font-serif-luxury text-2xl text-[#252E17]">{item.title}</h2>
              {item.short_description && (
                <p className="text-xs text-[#6B645A] mt-2">{item.short_description}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
