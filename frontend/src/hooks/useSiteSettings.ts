import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../services/api'
import type { WebsiteSettings } from '../types'

interface SettingsPayload {
  settings: WebsiteSettings
  sections: any[]
  testimonials: any[]
}

const SITE_URL = (import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : 'https://mridalivingindia.com')).replace(/\/$/, '')

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let meta = document.querySelector(`meta[${attr}="${key}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute(attr, key)
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', content)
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
  }, [query.data])

  return query
}

export function usePageSEO(
  title?: string,
  description?: string,
  options?: { noIndex?: boolean; ogImage?: string; jsonLd?: Record<string, any> | null }
) {
  useEffect(() => {
    const cleanTitle = (title || '').trim()
    const hasBrandSuffix = /mrida living india/i.test(cleanTitle)
    const fullTitle = cleanTitle
      ? hasBrandSuffix
        ? cleanTitle
        : `${cleanTitle} | Mrida Living India`
      : 'Mrida Living India | Your Vision, Beautifully Curated.'
    document.title = fullTitle

    if (description) {
      upsertMeta('name', 'description', description)
      upsertMeta('property', 'og:description', description)
    }
    upsertMeta('property', 'og:title', fullTitle)

    const path = typeof window !== 'undefined' ? window.location.pathname : '/'
    const canonicalUrl = `${SITE_URL}${path}`
    upsertMeta('property', 'og:url', canonicalUrl)
    if (options?.ogImage) {
      upsertMeta('property', 'og:image', options.ogImage)
    }

    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', canonicalUrl)

    const shouldNoIndex =
      options?.noIndex ||
      /^\/(admin|checkout|cart|order|track-order)/.test(path)
    upsertMeta('name', 'robots', shouldNoIndex ? 'noindex, nofollow' : 'index, follow')

    const scriptId = 'mrida-jsonld-structured-data'
    const existingScript = document.getElementById(scriptId)
    if (options?.jsonLd) {
      const script = existingScript || document.createElement('script')
      script.id = scriptId
      script.setAttribute('type', 'application/ld+json')
      script.textContent = JSON.stringify(options.jsonLd)
      if (!existingScript) document.head.appendChild(script)
    } else if (existingScript) {
      existingScript.remove()
    }
  }, [title, description, options?.noIndex, options?.ogImage, options?.jsonLd])
}
