import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../services/api'
import type { WebsiteSettings } from '../types'

interface SettingsPayload {
  settings: WebsiteSettings
  sections: any[]
  testimonials: any[]
}

export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ||
  (typeof window !== 'undefined' && window.location.origin.startsWith('http')
    ? window.location.origin
    : 'https://maridalivingindia.vercel.app')
).replace(/\/$/, '')

export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/hero-bg.webp`

export function toAbsoluteUrl(url?: string | null): string {
  if (!url) return DEFAULT_OG_IMAGE
  if (/^https?:\/\//i.test(url)) return url
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let meta = document.querySelector(`meta[${attr}="${key}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute(attr, key)
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', content)
}

export function buildOrganizationGraph(settings?: WebsiteSettings) {
  const sameAs = [
    settings?.instagram_url,
    settings?.facebook_url,
    settings?.linkedin_url,
    settings?.pinterest_url,
  ].filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)))

  const org: Record<string, any> = {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: settings?.brand_name || 'Mrida Living India',
    url: `${SITE_URL}/`,
    logo: toAbsoluteUrl(settings?.logo_url || '/images/brand/mrida-emblem.webp'),
    description:
      settings?.default_seo_description ||
      'Luxury gifting and customized gift hamper atelier in Bengaluru, Karnataka, India offering wedding hampers, return gifts, corporate gifting, festive hampers, and artisanal candle collections.',
    telephone: settings?.contact_phone || '+91 63607 46618',
    areaServed: [
      { '@type': 'City', name: 'Bengaluru' },
      { '@type': 'State', name: 'Karnataka' },
      { '@type': 'Country', name: 'India' },
    ],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Bengaluru',
      addressRegion: 'Karnataka',
      addressCountry: 'IN',
    },
  }
  if (settings?.contact_email) {
    org.email = settings.contact_email
  }
  if (sameAs.length > 0) {
    org.sameAs = sameAs
  }

  const website: Record<string, any> = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: settings?.brand_name || 'Mrida Living India',
    url: `${SITE_URL}/`,
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/shop?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  return [org, website]
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
    })),
  }
}

export function useSiteSettings() {
  const query = useQuery<SettingsPayload>({
    queryKey: ['website-settings'],
    queryFn: () => apiRequest<SettingsPayload>('/website-settings/'),
    staleTime: 5 * 60 * 1000,
  })

  useEffect(() => {
    const s = query.data?.settings
    if (!s) return
    const root = document.documentElement
    root.style.setProperty('--color-olive', s.color_primary_olive || '#39451F')
    root.style.setProperty('--color-forest', s.color_deep_forest || '#252E17')
    root.style.setProperty('--color-gold', s.color_champagne_gold || '#C6A46B')
    root.style.setProperty('--color-ivory', s.color_warm_ivory || '#FAF6ED')
    root.style.setProperty('--color-beige', s.color_soft_beige || '#EDE2D2')
    root.style.setProperty('--color-sage', s.color_muted_sage || '#929D79')
    root.style.setProperty('--color-dark', s.color_dark_text || '#29251F')
    if (s.heading_font) {
      root.style.setProperty('--font-heading', `"${s.heading_font}", Georgia, serif`)
    }
    if (s.body_font) {
      root.style.setProperty('--font-body', `"${s.body_font}", -apple-system, sans-serif`)
    }
    if (s.google_site_verification && s.google_site_verification.trim()) {
      upsertMeta('name', 'google-site-verification', s.google_site_verification.trim())
    }
  }, [query.data])

  return query
}

export function usePageSEO(
  title?: string,
  description?: string,
  options?: {
    noIndex?: boolean
    ogImage?: string
    ogType?: 'website' | 'product' | 'article'
    canonicalPath?: string
    jsonLd?: Record<string, any> | null
  }
) {
  const serializedJsonLd = options?.jsonLd ? JSON.stringify(options.jsonLd) : ''

  useEffect(() => {
    const cleanTitle = (title || '').trim()
    const hasBrandSuffix = /mrida living india/i.test(cleanTitle)
    const fullTitle = cleanTitle
      ? hasBrandSuffix
        ? cleanTitle
        : `${cleanTitle} | Mrida Living India`
      : 'Mrida Living India | Premium Gift Hampers & Customized Corporate Gifting in Bengaluru'
    document.title = fullTitle

    const resolvedDescription =
      (description || '').trim() ||
      'Discover luxury gift hampers, customized corporate gifting, wedding return gifts, festive hampers, and Build Your Own Hamper by Mrida Living India in Bengaluru with pan-India delivery.'

    upsertMeta('name', 'description', resolvedDescription)
    upsertMeta('property', 'og:site_name', 'Mrida Living India')
    upsertMeta('property', 'og:locale', 'en_IN')
    upsertMeta('property', 'og:type', options?.ogType || 'website')
    upsertMeta('property', 'og:title', fullTitle)
    upsertMeta('property', 'og:description', resolvedDescription)

    const rawPath =
      options?.canonicalPath ||
      (typeof window !== 'undefined' ? window.location.pathname : '/')
    const normalizedPath =
      rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '')
    const canonicalUrl = `${SITE_URL}${normalizedPath}`
    upsertMeta('property', 'og:url', canonicalUrl)

    const resolvedOgImage = toAbsoluteUrl(options?.ogImage)
    upsertMeta('property', 'og:image', resolvedOgImage)

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', fullTitle)
    upsertMeta('name', 'twitter:description', resolvedDescription)
    upsertMeta('name', 'twitter:image', resolvedOgImage)

    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', canonicalUrl)

    const shouldNoIndex =
      Boolean(options?.noIndex) ||
      /^\/(admin|checkout|cart|order|track-order)/.test(normalizedPath)
    upsertMeta(
      'name',
      'robots',
      shouldNoIndex ? 'noindex, nofollow' : 'index, follow'
    )

    const scriptId = 'mrida-jsonld-structured-data'
    const existingScript = document.getElementById(scriptId)
    if (serializedJsonLd) {
      const script = existingScript || document.createElement('script')
      script.id = scriptId
      script.setAttribute('type', 'application/ld+json')
      script.textContent = serializedJsonLd
      if (!existingScript) document.head.appendChild(script)
    } else if (existingScript) {
      existingScript.remove()
    }
  }, [
    title,
    description,
    options?.noIndex,
    options?.ogImage,
    options?.ogType,
    options?.canonicalPath,
    serializedJsonLd,
  ])
}
