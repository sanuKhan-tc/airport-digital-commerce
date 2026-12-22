import type { Locale } from '../../../../packages/contracts/src/airport'

export const SITE_NAME = 'Zayed International Airport'
export const SITE_NAME_AR = 'مطار زايد الدولي'
export const SITE_DEFAULT_DESCRIPTION =
  'Everything you need for your journey through Zayed International Airport: flights, parking, transport, duty-free shopping and services.'

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  'https://www.zayedinternationalairport.ae'
).replace(/\/$/, '')

export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/brand/og-default.png`

/** Organization + WebSite JSON-LD graph for Pages Router SEO. */
export function siteJsonLd(locale: Locale = 'en') {
  const name = locale === 'ar' ? SITE_NAME_AR : SITE_NAME
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Airport',
      '@id': `${SITE_URL}/#airport`,
      name,
      alternateName: 'AUH',
      url: SITE_URL,
      iataCode: 'AUH',
      image: DEFAULT_OG_IMAGE,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Abu Dhabi',
        addressCountry: 'AE',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name,
      url: SITE_URL,
      inLanguage: locale,
      publisher: { '@id': `${SITE_URL}/#airport` },
    },
  ]
}
