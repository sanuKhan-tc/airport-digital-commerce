import type { Locale } from '../../../../packages/contracts/src/airport'

export const SITE_NAME = 'Zayed International Airport'
export const SITE_NAME_AR = 'مطار زايد الدولي'
export const SITE_DEFAULT_DESCRIPTION =
  'Everything you need for your journey through Zayed International Airport: flights, parking, transport, duty-free shopping and services.'

/**
 * Production origin must be explicitly configured via SITE_URL or NEXT_PUBLIC_SITE_URL.
 * When unset (or while mock data is active), canonical URLs are suppressed and pages stay noindex.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  ''
).replace(/\/$/, '')

export const DEFAULT_OG_IMAGE = SITE_URL
  ? `${SITE_URL}/assets/brand/og-default.png`
  : '/assets/brand/og-default.png'

/** Organization + WebSite JSON-LD graph for Pages Router SEO. */
export function siteJsonLd(locale: Locale = 'en') {
  const name = locale === 'ar' ? SITE_NAME_AR : SITE_NAME
  const airportNode: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Airport',
    name,
    alternateName: 'AUH',
    iataCode: 'AUH',
    image: DEFAULT_OG_IMAGE,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Abu Dhabi',
      addressCountry: 'AE',
    },
  }

  const websiteNode: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name,
    inLanguage: locale,
  }

  if (SITE_URL) {
    airportNode['@id'] = `${SITE_URL}/#airport`
    airportNode.url = SITE_URL
    websiteNode['@id'] = `${SITE_URL}/#website`
    websiteNode.url = SITE_URL
    websiteNode.publisher = { '@id': `${SITE_URL}/#airport` }
  }

  return [airportNode, websiteNode]
}
