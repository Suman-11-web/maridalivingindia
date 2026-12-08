import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../services/api'
import type { WebsiteSettings } from '../types'

interface SettingsPayload {
  settings: WebsiteSettings
  sections: any[]
  testimonials: any[]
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

export function usePageSEO(title?: string, description?: string) {
  useEffect(() => {
    if (title) {
      document.title = `${title} | Mrida Living India`
    }
    if (description) {
      let meta = document.querySelector('meta[name="description"]')
      if (!meta) {
        meta = document.createElement('meta')
        meta.setAttribute('name', 'description')
        document.head.appendChild(meta)
      }
      meta.setAttribute('content', description)
    }
  }, [title, description])
}
