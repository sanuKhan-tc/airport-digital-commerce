import { primaryNavigation } from '@/data/navigation'
import { airportExpressQuickLinks } from '@/data/quickLinks'

export type SiteSearchHit = {
  id: string
  label: string
  href: string
  group: 'Pages' | 'Popular'
  keywords?: string
}

/** Static searchable pages — no network, safe for instant overlay filtering. */
export function getSiteSearchPages(): SiteSearchHit[] {
  const hits: SiteSearchHit[] = [
    { id: 'home', label: 'Home', href: '/', group: 'Pages' },
    { id: 'shopping', label: 'Shopping / Duty Free', href: '/shopping', group: 'Pages' },
    { id: 'shopping-alcohol', label: 'Alcohol', href: '/shopping/alcohol', group: 'Pages' },
    { id: 'shopping-fragrance', label: 'Fragrance', href: '/shopping/fragrance', group: 'Pages' },
    { id: 'shopping-brands', label: 'Duty Free Brands', href: '/shopping/brands', group: 'Pages' },
    { id: 'shopping-stores', label: 'Stores', href: '/shopping/stores', group: 'Pages' },
    {
      id: 'airport-express',
      label: 'Airport Express',
      href: '/parking-and-transport/airport-express',
      group: 'Pages',
      keywords: 'shuttle bus transport',
    },
    { id: 'account', label: 'My Account', href: '/account', group: 'Pages' },
    { id: 'account-orders', label: 'Orders', href: '/account/orders', group: 'Pages' },
    { id: 'account-wishlist', label: 'Wishlist', href: '/account/wishlist', group: 'Pages' },
    { id: 'track-order', label: 'Track Order', href: '/account/track-order', group: 'Pages' },
  ]

  for (const category of primaryNavigation) {
    hits.push({
      id: `nav-${category.href}`,
      label: category.label,
      href: category.href,
      group: 'Pages',
    })
    for (const item of category.items) {
      hits.push({
        id: `nav-${item.href}`,
        label: item.label,
        href: item.href,
        group: 'Pages',
        keywords: category.label,
      })
    }
  }

  const seen = new Set<string>()
  return hits.filter((hit) => {
    if (seen.has(hit.href)) return false
    seen.add(hit.href)
    return true
  })
}

export function getPopularSearchLinks(): SiteSearchHit[] {
  return airportExpressQuickLinks.map((link) => ({
    id: `popular-${link.href}`,
    label: link.label,
    href: link.href,
    group: 'Popular' as const,
  }))
}

export function filterSiteHits(hits: SiteSearchHit[], query: string, limit = 8): SiteSearchHit[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return []

  return hits
    .filter((hit) => {
      const haystack = `${hit.label} ${hit.keywords ?? ''} ${hit.href}`.toLowerCase()
      return haystack.includes(needle)
    })
    .slice(0, limit)
}

export const OPEN_SEARCH_EVENT = 'adac-open-search'

export type OpenSearchDetail = {
  query?: string
}

/** Open the site search overlay from any SearchField without importing heavy UI. */
export function openSiteSearch(query?: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<OpenSearchDetail>(OPEN_SEARCH_EVENT, {
      detail: { query: query?.trim() || '' },
    }),
  )
}
