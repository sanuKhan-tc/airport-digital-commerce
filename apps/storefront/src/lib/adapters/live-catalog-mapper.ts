import type { Locale } from '../../../../../packages/contracts/src/airport'
import type {
  CatalogCategoryId,
  CatalogCategoryMeta,
  ProductSpec,
  StockStatus,
} from './catalog-adapter.ts'
import type {
  AuthoritativeCatalogPage,
  AuthoritativeCatalogProduct,
  CatalogAvailabilitySnapshot,
  CatalogPriceSnapshot,
  CatalogTerm,
} from './public-catalog.ts'

/**
 * Normalized, schema-agnostic DTO expected from a future OPS-005 verified
 * WPGraphQL/WooGraphQL Apollo Client 3 transport.
 * No GraphQL field names or queries are invented here.
 */
export type VerifiedCatalogProductRecord = {
  id: string
  slug: string
  sku: string
  airportSiteId: number
  name: string
  brand?: string | null
  brandSlug?: string | null
  category: CatalogCategoryId
  categoryLabel: string
  currency: string
  currentPrice: string | number
  regularPrice: string | number
  salePrice?: string | number | null
  wooStockStatus: 'instock' | 'outofstock' | 'onbackorder'
  stockQuantity: number | null
  manageStock: boolean
  purchasable: boolean
  image: string
  gallery?: string[]
  description: string
  highlights?: string[]
  specs?: ProductSpec[]
  collectionNote: string
  badge?: string | null
  tag?: string | null
  featured?: boolean
  ageRestricted?: boolean
}

export type VerifiedCatalogPagePayload = {
  airportSiteId: number
  locale: Locale
  items: VerifiedCatalogProductRecord[]
  totalItems: number
  page: number
  pageSize: number
  totalPages: number
  availableBrands: CatalogTerm[]
  categories: (CatalogCategoryMeta & { count: number })[]
}

export type VerifiedSchemaEvidence = {
  /** Parsed contents of apps/storefront/possibleTypes.json */
  possibleTypes: Record<string, string[]>
  /** Explicit verification marker supplied only after OPS-005 schema inspection */
  verifiedByOps005?: boolean
  /** Verified GraphQL plugin versions from OPS-005 */
  wpGraphqlVersion?: string
  wooGraphqlVersion?: string
}

const SAFE_IMAGE_URL_REGEX = /^(?:\/assets\/|https:\/\/)/i
const ISO_CURRENCY_REGEX = /^[A-Z]{3}$/

export function isVerifiedCatalogSchemaEvidence(
  evidence: VerifiedSchemaEvidence | null | undefined,
): boolean {
  if (!evidence || evidence.verifiedByOps005 !== true) return false
  if (!evidence.possibleTypes || typeof evidence.possibleTypes !== 'object') return false
  const keys = Object.keys(evidence.possibleTypes)
  if (keys.length === 0) return false
  return keys.some(
    (key) => Array.isArray(evidence.possibleTypes[key]) && evidence.possibleTypes[key].length > 0,
  )
}

export function parseAuthoritativePriceAmount(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isFinite(num) || num < 0) return null
  return Math.round(num * 100) / 100
}

export function mapStockStatusFromWoo(
  wooStatus: 'instock' | 'outofstock' | 'onbackorder',
  stockQuantity: number | null,
  manageStock: boolean,
  lowStockThreshold = 5,
): StockStatus {
  if (wooStatus === 'outofstock') return 'out_of_stock'
  if (wooStatus === 'onbackorder') return 'low_stock'
  if (manageStock && stockQuantity !== null) {
    if (stockQuantity <= 0) return 'out_of_stock'
    if (stockQuantity <= lowStockThreshold) return 'low_stock'
  }
  return 'in_stock'
}

export function sanitizeCatalogImageUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!SAFE_IMAGE_URL_REGEX.test(trimmed)) return null
  if (trimmed.includes('figma.com')) return null
  return trimmed
}

export function mapVerifiedCatalogRecordToProduct(
  record: VerifiedCatalogProductRecord,
  expectedAirportSiteId: number,
): AuthoritativeCatalogProduct | null {
  if (!record || typeof record !== 'object') return null
  if (
    !Number.isInteger(record.airportSiteId) ||
    record.airportSiteId !== expectedAirportSiteId
  ) {
    return null
  }
  if (!record.id?.trim() || !record.slug?.trim() || !record.name?.trim()) return null
  if (!ISO_CURRENCY_REGEX.test(record.currency)) return null

  const current = parseAuthoritativePriceAmount(record.currentPrice)
  const regular = parseAuthoritativePriceAmount(record.regularPrice)
  const sale = parseAuthoritativePriceAmount(record.salePrice ?? null)
  if (current === null || regular === null) return null

  const primaryImage = sanitizeCatalogImageUrl(record.image)
  if (!primaryImage) return null

  const safeGallery = (record.gallery ?? [])
    .map((img) => sanitizeCatalogImageUrl(img))
    .filter((img): img is string => img !== null)
  const gallery = safeGallery.length > 0 ? safeGallery : [primaryImage]

  const stockStatus = mapStockStatusFromWoo(
    record.wooStockStatus,
    record.stockQuantity,
    record.manageStock,
  )

  const priceSnapshot: CatalogPriceSnapshot = {
    currency: record.currency,
    current,
    regular,
    sale: sale !== null && sale < regular ? sale : null,
  }

  const availability: CatalogAvailabilitySnapshot = {
    status: stockStatus,
    quantity: record.stockQuantity,
    managed: record.manageStock,
    purchasable: record.purchasable && stockStatus !== 'out_of_stock',
  }

  return {
    id: record.id.trim(),
    slug: record.slug.trim(),
    sku: (record.sku || '').trim(),
    brand: (record.brand || '').trim(),
    brandSlug: (record.brandSlug || '').trim(),
    name: record.name.trim(),
    category: record.category,
    categoryLabel: record.categoryLabel.trim(),
    price: current,
    ...(priceSnapshot.sale !== null ? { previousPrice: regular } : {}),
    ...(record.badge ? { badge: record.badge } : {}),
    ...(record.tag ? { tag: record.tag } : {}),
    stockStatus,
    stockQuantity: record.stockQuantity ?? 0,
    ...(record.featured ? { featured: true } : {}),
    ...(record.ageRestricted ? { ageRestricted: true } : {}),
    image: primaryImage,
    gallery,
    description: record.description,
    highlights: record.highlights ?? [],
    specs: record.specs ?? [],
    collectionNote: record.collectionNote,
    href: `/shopping/product/${record.slug.trim()}`,
    priceSnapshot,
    availability,
  }
}

export function mapVerifiedCatalogPage(
  payload: VerifiedCatalogPagePayload,
  expectedAirportSiteId: number,
): AuthoritativeCatalogPage | null {
  if (!payload || payload.airportSiteId !== expectedAirportSiteId) return null
  if (!Array.isArray(payload.items)) return null

  const mappedItems: AuthoritativeCatalogProduct[] = []
  for (const raw of payload.items) {
    const mapped = mapVerifiedCatalogRecordToProduct(raw, expectedAirportSiteId)
    if (!mapped) {
      // Fail closed if any item violates airport isolation or schema invariants
      return null
    }
    mappedItems.push(mapped)
  }

  return {
    locale: payload.locale,
    isMockData: false,
    items: mappedItems,
    totalItems: payload.totalItems,
    page: payload.page,
    pageSize: payload.pageSize,
    totalPages: payload.totalPages,
    availableBrands: Array.isArray(payload.availableBrands)
      ? payload.availableBrands.map((b) => ({
          slug: b.slug,
          name: b.name,
          count: b.count,
        }))
      : [],
    categories: Array.isArray(payload.categories) ? payload.categories : [],
  }
}
