import type { Locale } from '../../../../../packages/contracts/src/airport'
import type { CatalogCategoryMeta, CatalogProduct, CatalogQuery } from './catalog-adapter.ts'
import {
  DEFAULT_CATALOG_TIMEOUT_MS,
  withCatalogTimeout,
  type AuthoritativeCatalogPage,
  type AuthoritativeCatalogProduct,
  type CatalogAdapterErrorDetail,
  type CatalogRequestOptions,
  type CatalogResult,
  type CatalogTerm,
  type PublicCatalogAdapter,
} from './public-catalog.ts'
import {
  isVerifiedCatalogSchemaEvidence,
  mapVerifiedCatalogPage,
  mapVerifiedCatalogRecordToProduct,
  validateCatalogBrands,
  validateCatalogCategories,
  type VerifiedCatalogPagePayload,
  type VerifiedCatalogProductRecord,
  type VerifiedSchemaEvidence,
} from './live-catalog-mapper.ts'

/**
 * Transport interface to be implemented with Apollo Client 3 + FaustWP once
 * OPS-005 delivers verified WPGraphQL/WooGraphQL schema evidence.
 */
export interface VerifiedCatalogTransport {
  fetchProductsPage(
    locale: Locale,
    airportSiteId: number,
    query?: CatalogQuery,
    signal?: AbortSignal,
  ): Promise<VerifiedCatalogPagePayload>
  fetchProductBySlug(
    locale: Locale,
    airportSiteId: number,
    slug: string,
    signal?: AbortSignal,
  ): Promise<VerifiedCatalogProductRecord | null>
  fetchCategories(
    locale: Locale,
    airportSiteId: number,
    signal?: AbortSignal,
  ): Promise<(CatalogCategoryMeta & { count: number })[]>
  fetchBrands(
    locale: Locale,
    airportSiteId: number,
    signal?: AbortSignal,
  ): Promise<CatalogTerm[]>
  fetchRelatedProducts(
    locale: Locale,
    airportSiteId: number,
    product: CatalogProduct,
    limit: number,
    signal?: AbortSignal,
  ): Promise<VerifiedCatalogProductRecord[]>
  fetchProductSlugs(airportSiteId: number, signal?: AbortSignal): Promise<string[]>
}

export type LivePublicCatalogAdapterConfig = {
  /** Trusted active WordPress multisite child-site ID (never client-supplied). */
  airportSiteId: number
  /** Verified WPGraphQL/WooGraphQL schema evidence from OPS-005. */
  schemaEvidence?: VerifiedSchemaEvidence | null
  /** Verified Apollo Client 3 / FaustWP transport (absent until OPS-005). */
  transport?: VerifiedCatalogTransport | null
}

function classifyLiveCatalogError(error: unknown): CatalogAdapterErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    if (code === 'TIMEOUT') {
      return {
        code: 'TIMEOUT',
        message: 'Live catalog request timed out.',
        retryable: true,
      }
    }
    if (code === 'SCHEMA_NOT_VERIFIED') {
      return {
        code: 'SCHEMA_NOT_VERIFIED',
        message:
          'Live WPGraphQL/WooGraphQL public catalog integration is pending verified schema evidence from OPS-005.',
        retryable: false,
      }
    }
    if (code === 'INVALID_RESPONSE') {
      return {
        code: 'INVALID_RESPONSE',
        message: 'Live catalog response failed airport-scope or schema validation.',
        retryable: false,
      }
    }
    if (code === 'NETWORK_ERROR') {
      return {
        code: 'NETWORK_ERROR',
        message: 'Unable to reach live catalog endpoint.',
        retryable: true,
      }
    }
    if (code === 'UNAVAILABLE') {
      return {
        code: 'UNAVAILABLE',
        message: 'Live catalog request was cancelled or is temporarily unavailable.',
        retryable: true,
      }
    }
  }
  return {
    code: 'UNAVAILABLE',
    message: 'Live catalog service is temporarily unavailable.',
    retryable: true,
  }
}

/**
 * Schema-gated live PublicCatalogAdapter.
 * Fails closed with SCHEMA_NOT_VERIFIED unless verified OPS-005 schema evidence
 * AND a verified transport are explicitly provided.
 */
export class LivePublicCatalogAdapter implements PublicCatalogAdapter {
  readonly mode = 'live' as const
  private readonly airportSiteId: number
  private readonly schemaEvidence: VerifiedSchemaEvidence | null
  private readonly transport: VerifiedCatalogTransport | null

  constructor(config: LivePublicCatalogAdapterConfig) {
    this.airportSiteId = config.airportSiteId
    this.schemaEvidence = config.schemaEvidence ?? null
    this.transport = config.transport ?? null
  }

  private hasVerifiedBackend(): boolean {
    return (
      Number.isInteger(this.airportSiteId) &&
      this.airportSiteId >= 1 &&
      Boolean(this.transport) &&
      isVerifiedCatalogSchemaEvidence(this.schemaEvidence)
    )
  }

  private async run<T>(
    work: (transport: VerifiedCatalogTransport, signal: AbortSignal) => Promise<T>,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<T>> {
    if (!this.hasVerifiedBackend() || !this.transport) {
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: {
          code: 'SCHEMA_NOT_VERIFIED',
          message:
            'Live WPGraphQL/WooGraphQL public catalog integration is pending verified schema evidence from OPS-005.',
          retryable: false,
        },
      }
    }

    const timeoutMs = options?.timeoutMs ?? DEFAULT_CATALOG_TIMEOUT_MS
    const controller = new AbortController()
    const onExternalAbort = () => controller.abort()
    options?.signal?.addEventListener('abort', onExternalAbort, { once: true })

    try {
      const data = await withCatalogTimeout(
        () => work(this.transport!, controller.signal),
        timeoutMs,
        options?.signal,
      )
      return { ok: true, source: 'live', isMockData: false, data }
    } catch (error) {
      controller.abort()
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: classifyLiveCatalogError(error),
      }
    } finally {
      options?.signal?.removeEventListener('abort', onExternalAbort)
    }
  }

  listProducts(
    locale: Locale,
    query?: CatalogQuery,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogPage>> {
    return this.run(async (transport, signal) => {
      const rawPage = await transport.fetchProductsPage(locale, this.airportSiteId, query, signal)
      const mapped = mapVerifiedCatalogPage(rawPage, this.airportSiteId)
      if (!mapped) {
        throw Object.assign(new Error('Invalid or cross-airport catalog page'), {
          code: 'INVALID_RESPONSE' as const,
        })
      }
      return mapped
    }, options)
  }

  getProductBySlug(
    locale: Locale,
    slug: string,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogProduct | null>> {
    const normalized = slug.trim()
    if (!normalized) {
      return Promise.resolve({ ok: true, source: 'live', isMockData: false, data: null })
    }
    return this.run(async (transport, signal) => {
      const raw = await transport.fetchProductBySlug(locale, this.airportSiteId, normalized, signal)
      if (raw === null) return null
      const mapped = mapVerifiedCatalogRecordToProduct(raw, this.airportSiteId)
      if (!mapped) {
        throw Object.assign(new Error('Invalid or cross-airport catalog product'), {
          code: 'INVALID_RESPONSE' as const,
        })
      }
      return mapped
    }, options)
  }

  listCategories(
    locale: Locale,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<(CatalogCategoryMeta & { count: number })[]>> {
    return this.run(async (transport, signal) => {
      const raw = await transport.fetchCategories(locale, this.airportSiteId, signal)
      const validated = validateCatalogCategories(raw)
      if (!validated) {
        throw Object.assign(new Error('Invalid catalog categories metadata'), {
          code: 'INVALID_RESPONSE' as const,
        })
      }
      return validated
    }, options)
  }

  listBrands(
    locale: Locale,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<CatalogTerm[]>> {
    return this.run(async (transport, signal) => {
      const raw = await transport.fetchBrands(locale, this.airportSiteId, signal)
      const validated = validateCatalogBrands(raw)
      if (!validated) {
        throw Object.assign(new Error('Invalid catalog brands metadata'), {
          code: 'INVALID_RESPONSE' as const,
        })
      }
      return validated
    }, options)
  }

  getRelatedProducts(
    locale: Locale,
    product: CatalogProduct,
    limit = 3,
    options?: CatalogRequestOptions,
  ): Promise<CatalogResult<AuthoritativeCatalogProduct[]>> {
    return this.run(async (transport, signal) => {
      const rawItems = await transport.fetchRelatedProducts(
        locale,
        this.airportSiteId,
        product,
        limit,
        signal,
      )
      const mapped: AuthoritativeCatalogProduct[] = []
      for (const raw of rawItems) {
        const item = mapVerifiedCatalogRecordToProduct(raw, this.airportSiteId)
        if (!item) {
          throw Object.assign(new Error('Invalid or cross-airport related product'), {
            code: 'INVALID_RESPONSE' as const,
          })
        }
        mapped.push(item)
      }
      return mapped
    }, options)
  }

  listProductSlugs(options?: CatalogRequestOptions): Promise<CatalogResult<string[]>> {
    return this.run((transport, signal) => transport.fetchProductSlugs(this.airportSiteId, signal), options)
  }
}
