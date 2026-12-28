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
const DECIMAL_PRICE_REGEX = /^\d+(?:\.\d+)?$/
const SUPPORTED_WOO_STOCK_STATUSES = new Set(['instock', 'outofstock', 'onbackorder'])
const SUPPORTED_CATEGORY_IDS = new Set<CatalogCategoryId>(['fragrance', 'alcohol'])
const SUPPORTED_LOCALES = new Set<Locale>(['en', 'ar'])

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

export function parseAuthoritativePriceAmount(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return null
    return Math.round(value * 100) / 100
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!DECIMAL_PRICE_REGEX.test(trimmed)) return null
    const num = Number(trimmed)
    if (!Number.isFinite(num) || num < 0) return null
    return Math.round(num * 100) / 100
  }
  return null
}

function isValidInventoryQuantity(value: unknown): value is number | null {
  if (value === null) return true
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

export function mapStockStatusFromWoo(
  wooStatus: unknown,
  stockQuantity: unknown,
  manageStock: unknown,
  lowStockThreshold = 5,
): StockStatus | null {
  if (typeof wooStatus !== 'string' || !SUPPORTED_WOO_STOCK_STATUSES.has(wooStatus)) return null
  if (typeof manageStock !== 'boolean') return null
  if (!isValidInventoryQuantity(stockQuantity)) return null
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) return null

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

export function validateCatalogBrands(raw: unknown): CatalogTerm[] | null {
  if (!Array.isArray(raw)) return null
  const validated: CatalogTerm[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null
    const candidate = entry as Record<string, unknown>
    if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null
    if (typeof candidate.slug !== 'string' || !candidate.slug.trim()) return null
    if (typeof candidate.name !== 'string' || !candidate.name.trim()) return null
    if (
      typeof candidate.count !== 'number' ||
      !Number.isInteger(candidate.count) ||
      candidate.count < 0
    ) {
      return null
    }
    validated.push({
      id: candidate.id.trim(),
      slug: candidate.slug.trim(),
      name: candidate.name.trim(),
      count: candidate.count,
    })
  }
  return validated
}

export function validateCatalogCategories(
  raw: unknown,
): (CatalogCategoryMeta & { count: number })[] | null {
  if (!Array.isArray(raw)) return null
  const validated: (CatalogCategoryMeta & { count: number })[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null
    const candidate = entry as Record<string, unknown>
    if (
      typeof candidate.id !== 'string' ||
      !SUPPORTED_CATEGORY_IDS.has(candidate.id as CatalogCategoryId)
    ) {
      return null
    }
    if (typeof candidate.label !== 'string' || !candidate.label.trim()) return null
    if (typeof candidate.description !== 'string') return null
    const safeImage = sanitizeCatalogImageUrl(
      typeof candidate.image === 'string' ? candidate.image : null,
    )
    if (!safeImage) return null
    if (
      typeof candidate.count !== 'number' ||
      !Number.isInteger(candidate.count) ||
      candidate.count < 0
    ) {
      return null
    }
    validated.push({
      id: candidate.id as CatalogCategoryId,
      label: candidate.label.trim(),
      description: candidate.description,
      image: safeImage,
      count: candidate.count,
    })
  }
  return validated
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
  if (!SUPPORTED_CATEGORY_IDS.has(record.category)) return null
  if (typeof record.categoryLabel !== 'string' || !record.categoryLabel.trim()) return null
  if (typeof record.currency !== 'string' || !ISO_CURRENCY_REGEX.test(record.currency)) return null
  if (typeof record.manageStock !== 'boolean' || typeof record.purchasable !== 'boolean') {
    return null
  }

  const current = parseAuthoritativePriceAmount(record.currentPrice)
  const regular = parseAuthoritativePriceAmount(record.regularPrice)
  if (current === null || regular === null) return null

  let sale: number | null = null
  if (record.salePrice !== null && record.salePrice !== undefined) {
    sale = parseAuthoritativePriceAmount(record.salePrice)
    if (sale === null) return null
  }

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
  if (!stockStatus) return null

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
  if (!payload || typeof payload !== 'object') return null
  if (payload.airportSiteId !== expectedAirportSiteId) return null
  if (!SUPPORTED_LOCALES.has(payload.locale)) return null
  if (!Array.isArray(payload.items)) return null

  if (
    typeof payload.totalItems !== 'number' ||
    !Number.isInteger(payload.totalItems) ||
    payload.totalItems < 0
  ) {
    return null
  }
  if (typeof payload.page !== 'number' || !Number.isInteger(payload.page) || payload.page < 1) {
    return null
  }
  if (
    typeof payload.pageSize !== 'number' ||
    !Number.isInteger(payload.pageSize) ||
    payload.pageSize < 1
  ) {
    return null
  }
  if (
    typeof payload.totalPages !== 'number' ||
    !Number.isInteger(payload.totalPages) ||
    payload.totalPages < 1
  ) {
    return null
  }
  if (payload.items.length > payload.pageSize || payload.items.length > payload.totalItems) {
    return null
  }
  const expectedTotalPages = Math.max(1, Math.ceil(payload.totalItems / payload.pageSize))
  if (payload.totalPages !== expectedTotalPages || payload.page > payload.totalPages) {
    return null
  }

  const availableBrands = validateCatalogBrands(payload.availableBrands)
  if (!availableBrands) return null

  const categories = validateCatalogCategories(payload.categories)
  if (!categories) return null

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
    availableBrands,
    categories,
  }
}
