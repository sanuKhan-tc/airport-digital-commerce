import type { Locale } from '../../../../../packages/contracts/src/airport'
import {
  getAllProductSlugs,
  getCatalogCategories,
  getCatalogProducts,
  getProductBySlug as getMockProductBySlug,
  getRelatedProducts as getMockRelatedProducts,
  queryCatalog,
  type CatalogCategoryMeta,
  type CatalogPageResult,
  type CatalogProduct,
  type CatalogQuery,
  type StockStatus,
} from './catalog-adapter.ts'

export type CatalogAdapterMode = 'mock' | 'live'

export type CatalogAdapterErrorCode =
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'SCHEMA_NOT_VERIFIED'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'

export type CatalogAdapterErrorDetail = {
  code: CatalogAdapterErrorCode
  message: string
  retryable: boolean
}

export type CatalogPriceSnapshot = {
  /** Authoritative ISO currency code from backend store configuration. */
  currency: string
  /** Authoritative current price amount. */
  current: number
  /** Authoritative regular price amount. */
  regular: number
  /** Authoritative sale price amount, or null when not on sale. */
  sale: number | null
}

export type CatalogAvailabilitySnapshot = {
  status: StockStatus
  quantity: number | null
  managed: boolean
  purchasable: boolean
}

export type CatalogTerm = {
  id: string
  slug: string
  name: string
  count: number
}

export type AuthoritativeCatalogProduct = CatalogProduct & {
  priceSnapshot: CatalogPriceSnapshot
  availability: CatalogAvailabilitySnapshot
}

export type AuthoritativeCatalogPage = Omit<CatalogPageResult, 'items'> & {
  items: AuthoritativeCatalogProduct[]
}

export type CatalogResult<T> =
  | {
      ok: true
      source: CatalogAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: CatalogAdapterMode
      isMockData: boolean
      error: CatalogAdapterErrorDetail
    }

export type CatalogRequestOptions = {
  /** Bounded timeout in milliseconds (default: 8000ms). */
  timeoutMs?: number
  signal?: AbortSignal
}

export interface PublicCatalogAdapter {
  readonly mode: CatalogAdapterMode
  listProducts(
    locale: Locale,
    query?: CatalogQuery,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogPage>>
  getProductBySlug(
    locale: Locale,
    slug: string,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogProduct | null>>
  listCategories(
    locale: Locale,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<(CatalogCategoryMeta & { count: number })[]>>
  listBrands(
    locale: Locale,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<CatalogTerm[]>>
  getRelatedProducts(
    locale: Locale,
    product: CatalogProduct,
    limit?: number,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogProduct[]>>
  listProductSlugs(): Promise<CatalogResult<string[]>>
}

export const DEFAULT_CATALOG_TIMEOUT_MS = 8000

function toAuthoritativeProduct(product: CatalogProduct): AuthoritativeCatalogProduct {
  const hasSale = product.previousPrice != null && product.previousPrice > product.price
  return {
    ...product,
    priceSnapshot: {
      currency: 'AED',
      current: product.price,
      regular: hasSale ? product.previousPrice! : product.price,
      sale: hasSale ? product.price : null,
    },
    availability: {
      status: product.stockStatus,
      quantity: product.stockQuantity,
      managed: true,
      purchasable: product.stockStatus !== 'out_of_stock',
    },
  }
}

/**
 * Enforces a bounded timeout on any async catalog operation, returning a typed
 * TIMEOUT error rather than letting requests hang indefinitely.
 */
export async function withCatalogTimeout<T>(
  work: () => Promise<T>,
  timeoutMs = DEFAULT_CATALOG_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw Object.assign(new Error('Catalog request aborted'), { code: 'UNAVAILABLE' as const })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            Object.assign(new Error(`Catalog request timed out after ${timeoutMs}ms`), {
              code: 'TIMEOUT' as const,
            }),
          )
        }, timeoutMs)

        if (signal) {
          onAbort = () => {
            reject(
              Object.assign(new Error('Catalog request aborted'), {
                code: 'UNAVAILABLE' as const,
              }),
            )
          }
          signal.addEventListener('abort', onAbort, { once: true })
        }
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
    if (onAbort) signal?.removeEventListener('abort', onAbort)
  }
}

function classifyError(error: unknown): CatalogAdapterErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Catalog service error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'SCHEMA_NOT_VERIFIED') {
      return { code: 'SCHEMA_NOT_VERIFIED', message, retryable: false }
    }
    if (code === 'NETWORK_ERROR') return { code: 'NETWORK_ERROR', message, retryable: true }
    if (code === 'INVALID_RESPONSE') return { code: 'INVALID_RESPONSE', message, retryable: false }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message: error instanceof Error ? error.message : 'Catalog service is temporarily unavailable',
    retryable: true,
  }
}

export type MockCatalogAdapterOptions = {
  /** Optional simulated delay in ms (for timeout/loading contract tests). */
  simulatedDelayMs?: number
  /** Optional simulated error code (for error/unavailable contract tests). */
  simulateError?: CatalogAdapterErrorCode
}

/**
 * Local development and CI mock adapter implementing the exact PublicCatalogAdapter
 * boundary with authoritative mock price and availability snapshots.
 */
export class MockPublicCatalogAdapter implements PublicCatalogAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockCatalogAdapterOptions

  constructor(options: MockCatalogAdapterOptions = {}) {
    this.options = options
  }

  private async run<T>(
    work: () => T,
    requestOptions?: CatalogRequestOptions,
  ): Promise<CatalogResult<T>> {
    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_CATALOG_TIMEOUT_MS
    try {
      const data = await withCatalogTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated catalog error: ${this.options.simulateError}`),
              { code: this.options.simulateError },
            )
          }
          return work()
        },
        timeoutMs,
        requestOptions?.signal,
      )
      return { ok: true, source: 'mock', isMockData: true, data }
    } catch (error) {
      return { ok: false, source: 'mock', isMockData: true, error: classifyError(error) }
    }
  }

  listProducts(
    locale: Locale,
    query?: CatalogQuery,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogPage>> {
    return this.run(() => {
      const page = queryCatalog(locale, query)
      return {
        ...page,
        items: page.items.map(toAuthoritativeProduct),
      }
    }, options)
  }

  getProductBySlug(
    locale: Locale,
    slug: string,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogProduct | null>> {
    return this.run(() => {
      const product = getMockProductBySlug(locale, slug)
      return product ? toAuthoritativeProduct(product) : null
    }, options)
  }

  listCategories(
    locale: Locale,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<(CatalogCategoryMeta & { count: number })[]>> {
    return this.run(() => {
      const all = getCatalogProducts(locale)
      return getCatalogCategories(locale).map((cat) => ({
        ...cat,
        count: all.filter((item) => item.category === cat.id).length,
      }))
    }, options)
  }

  listBrands(
    locale: Locale,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<CatalogTerm[]>> {
    return this.run(() => {
      const all = getCatalogProducts(locale)
      const map = new Map<string, CatalogTerm>()
      for (const item of all) {
        const existing = map.get(item.brandSlug)
        if (existing) existing.count += 1
        else {
          map.set(item.brandSlug, {
            id: item.brandSlug,
            slug: item.brandSlug,
            name: item.brand,
            count: 1,
          })
        }
      }
      return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
    }, options)
  }

  getRelatedProducts(
    locale: Locale,
    product: CatalogProduct,
    limit = 3,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogProduct[]>> {
    return this.run(
      () => getMockRelatedProducts(locale, product, limit).map(toAuthoritativeProduct),
      options,
    )
  }

  listProductSlugs(): Promise<CatalogResult<string[]>> {
    return this.run(() => getAllProductSlugs())
  }
}

/**
 * Live WPGraphQL / WooGraphQL adapter placeholder.
 * Fails closed without inventing GraphQL queries or field names until WPGraphQL and
 * WooGraphQL are installed on a target environment and their schema is introspected
 * into `apps/storefront/possibleTypes.json` and reviewed in `docs/contracts/`.
 */
export class PendingGraphQLCatalogAdapter implements PublicCatalogAdapter {
  readonly mode = 'live' as const

  private failClosed<T>(): Promise<CatalogResult<T>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'SCHEMA_NOT_VERIFIED',
        message:
          'Live WPGraphQL/WooGraphQL public catalog integration is pending installed plugin versions and verified schema introspection.',
        retryable: false,
      },
    })
  }

  listProducts(): Promise<CatalogResult<AuthoritativeCatalogPage>> {
    return this.failClosed()
  }

  getProductBySlug(): Promise<CatalogResult<AuthoritativeCatalogProduct | null>> {
    return this.failClosed()
  }

  listCategories(): Promise<CatalogResult<(CatalogCategoryMeta & { count: number })[]>> {
    return this.failClosed()
  }

  listBrands(): Promise<CatalogResult<CatalogTerm[]>> {
    return this.failClosed()
  }

  getRelatedProducts(): Promise<CatalogResult<AuthoritativeCatalogProduct[]>> {
    return this.failClosed()
  }

  listProductSlugs(): Promise<CatalogResult<string[]>> {
    return this.failClosed()
  }
}

export function resolveCatalogAdapterMode(envValue?: string): CatalogAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createPublicCatalogAdapter(
  mode: CatalogAdapterMode = resolveCatalogAdapterMode(process.env.CATALOG_ADAPTER_MODE),
  mockOptions?: MockCatalogAdapterOptions,
): PublicCatalogAdapter {
  if (mode === 'live') {
    return new PendingGraphQLCatalogAdapter()
  }
  return new MockPublicCatalogAdapter(mockOptions)
}

export function getPublicCatalogAdapter(): PublicCatalogAdapter {
  return createPublicCatalogAdapter()
}
