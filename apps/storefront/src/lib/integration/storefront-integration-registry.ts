import {
  createCustomerAccountAdapter,
  resolveAccountAdapterMode,
  type CustomerAccountAdapter,
} from '../adapters/account-adapter.ts'
import {
  createCheckoutPreviewAdapter,
  resolveCheckoutPreviewAdapterMode,
  type CheckoutPreviewAdapter,
} from '../adapters/checkout-preview-adapter.ts'
import {
  createLoungeDiscoveryAdapter,
  resolveLoungeAdapterMode,
  type LoungeDiscoveryAdapter,
} from '../adapters/lounge-adapter.ts'
import {
  createLoungeSelectionPreviewAdapter,
  resolveLoungeSelectionMode,
  type LoungeSelectionPreviewAdapter,
} from '../adapters/lounge-selection-adapter.ts'
import {
  createMixedCartPreviewAdapter,
  resolveMixedCartAdapterMode,
  type MixedCartPreviewAdapter,
} from '../adapters/mixed-cart-adapter.ts'
import {
  createPublicCatalogAdapter,
  resolveCatalogAdapterMode,
  type PublicCatalogAdapter,
} from '../adapters/public-catalog.ts'
import {
  createShuttleDiscoveryAdapter,
  resolveShuttleAdapterMode,
  type ShuttleDiscoveryAdapter,
} from '../adapters/shuttle-adapter.ts'
import {
  STOREFRONT_CONTRACT_REGISTRY,
  validateBookingAvailabilityV1,
  validateBookingHoldV1,
  validateCartSessionV1,
  validateCheckoutSummaryV1,
  type BookingAvailabilitySnapshotV1,
  type BookingCapacityHoldV1,
  type CartSessionV1,
  type CheckoutSummaryV1,
  type DomainContractStatus,
  type IntegrationResult,
} from './storefront-contracts.ts'
import {
  DEFAULT_SERVER_CONTRACT_TIMEOUT_MS,
  executeServerContractRequest,
} from './server-fetch.ts'

export type StorefrontIntegrationMode = 'mock' | 'live'

export type ServerBookingClient = {
  checkAvailability(params: {
    serviceType: 'shuttle' | 'lounge'
    serviceRef: string
    startsAt: string
    partySize: number
    timeoutMs?: number
    signal?: AbortSignal
  }): Promise<IntegrationResult<BookingAvailabilitySnapshotV1>>
  createHold(params: {
    idempotencyKey: string
    serviceType: 'shuttle' | 'lounge'
    serviceRef: string
    startsAt: string
    partySize: number
    timeoutMs?: number
    signal?: AbortSignal
  }): Promise<IntegrationResult<BookingCapacityHoldV1>>
}

export type ServerCartClient = {
  getSession(options?: {
    timeoutMs?: number
    signal?: AbortSignal
  }): Promise<IntegrationResult<CartSessionV1>>
  addLine(params: {
    type: 'product' | 'shuttle' | 'lounge'
    reference: string
    quantity: number
    holdReference?: string
    timeoutMs?: number
    signal?: AbortSignal
  }): Promise<IntegrationResult<CartSessionV1>>
}

export type ServerCheckoutClient = {
  createAttempt(params: {
    idempotencyKey: string
    timeoutMs?: number
    signal?: AbortSignal
  }): Promise<IntegrationResult<CheckoutSummaryV1>>
}

export type StorefrontIntegrationSuite = {
  catalog: PublicCatalogAdapter
  shuttle: ShuttleDiscoveryAdapter
  lounge: LoungeDiscoveryAdapter
  loungeSelection: LoungeSelectionPreviewAdapter
  cart: MixedCartPreviewAdapter
  checkout: CheckoutPreviewAdapter
  account: CustomerAccountAdapter
  bookingV1: ServerBookingClient
  cartV1: ServerCartClient
  checkoutV1: ServerCheckoutClient
}

export type IntegrationReadinessReport = {
  generatedAt: string
  allLiveContractsDisabled: true
  activeModes: {
    catalog: StorefrontIntegrationMode
    shuttle: StorefrontIntegrationMode
    lounge: StorefrontIntegrationMode
    loungeSelection: StorefrontIntegrationMode
    cart: StorefrontIntegrationMode
    checkout: StorefrontIntegrationMode
    account: StorefrontIntegrationMode
  }
  contracts: readonly DomainContractStatus[]
}

function failClosedContract<T>(domainLabel: string, contractRef: string): Promise<IntegrationResult<T>> {
  return Promise.resolve({
    ok: false,
    source: 'live',
    isMockData: false,
    error: {
      code: 'CONTRACT_PENDING',
      message: `${domainLabel} live integration is disabled until ${contractRef} is approved and enabled on the backend.`,
      retryable: false,
    },
  })
}

export type VerifiedServerClientsConfig = {
  baseUrl?: string
  liveEnabled?: boolean
  fetchImpl?: typeof fetch
}

/**
 * Contract-bound server clients for booking-v1, cart-v1, and checkout-v1.
 * Fail closed by default unless both an explicit baseUrl and verified liveEnabled flag
 * are supplied (intended for deterministic contract testing or post-approval activation).
 */
export function createBookingV1Client(config: VerifiedServerClientsConfig = {}): ServerBookingClient {
  const base = config.baseUrl?.replace(/\/+$/, '')
  const enabled = Boolean(config.liveEnabled && base)

  return {
    checkAvailability(params) {
      if (!enabled || !base) {
        return failClosedContract('Booking v1 availability', 'docs/contracts/booking-v1.yaml')
      }
      const query = new URLSearchParams({
        serviceType: params.serviceType,
        serviceRef: params.serviceRef,
        startsAt: params.startsAt,
        partySize: String(params.partySize),
      })
      return executeServerContractRequest({
        url: `${base}/booking/v1/availability?${query.toString()}`,
        method: 'GET',
        requirePrivateNoStore: true,
        timeoutMs: params.timeoutMs ?? DEFAULT_SERVER_CONTRACT_TIMEOUT_MS,
        signal: params.signal,
        validate: validateBookingAvailabilityV1,
        fetchImpl: config.fetchImpl,
      })
    },
    createHold(params) {
      if (!enabled || !base) {
        return failClosedContract('Booking v1 hold', 'docs/contracts/booking-v1.yaml')
      }
      // Never send airport identity or browser price fields; server resolves them from trusted context.
      return executeServerContractRequest({
        url: `${base}/booking/v1/holds`,
        method: 'POST',
        idempotencyKey: params.idempotencyKey,
        body: {
          serviceType: params.serviceType,
          serviceRef: params.serviceRef,
          startsAt: params.startsAt,
          partySize: params.partySize,
        },
        requirePrivateNoStore: true,
        timeoutMs: params.timeoutMs ?? DEFAULT_SERVER_CONTRACT_TIMEOUT_MS,
        signal: params.signal,
        validate: validateBookingHoldV1,
        fetchImpl: config.fetchImpl,
      })
    },
  }
}

export function createCartV1Client(config: VerifiedServerClientsConfig = {}): ServerCartClient {
  const base = config.baseUrl?.replace(/\/+$/, '')
  const enabled = Boolean(config.liveEnabled && base)

  return {
    getSession(options = {}) {
      if (!enabled || !base) {
        return failClosedContract('Cart v1 session', 'docs/contracts/cart-v1.yaml')
      }
      return executeServerContractRequest({
        url: `${base}/cart/v1/session`,
        method: 'GET',
        requirePrivateNoStore: true,
        timeoutMs: options.timeoutMs ?? DEFAULT_SERVER_CONTRACT_TIMEOUT_MS,
        signal: options.signal,
        validate: validateCartSessionV1,
        fetchImpl: config.fetchImpl,
      })
    },
    addLine(params) {
      if (!enabled || !base) {
        return failClosedContract('Cart v1 line mutation', 'docs/contracts/cart-v1.yaml')
      }
      // Never transmit browser prices, currency, totals, or airport IDs.
      return executeServerContractRequest({
        url: `${base}/cart/v1/lines`,
        method: 'POST',
        body: {
          type: params.type,
          reference: params.reference,
          quantity: params.quantity,
          ...(params.holdReference ? { holdReference: params.holdReference } : {}),
        },
        requirePrivateNoStore: true,
        timeoutMs: params.timeoutMs ?? DEFAULT_SERVER_CONTRACT_TIMEOUT_MS,
        signal: params.signal,
        validate: validateCartSessionV1,
        fetchImpl: config.fetchImpl,
      })
    },
  }
}

export function createCheckoutV1Client(
  config: VerifiedServerClientsConfig = {},
): ServerCheckoutClient {
  const base = config.baseUrl?.replace(/\/+$/, '')
  const enabled = Boolean(config.liveEnabled && base)

  return {
    createAttempt(params) {
      if (!enabled || !base) {
        return failClosedContract('Checkout v1 attempt', 'docs/contracts/checkout-v1.yaml')
      }
      // Request body intentionally contains no airport ID, prices, currency, totals, or payment status.
      return executeServerContractRequest({
        url: `${base}/checkout/v1/attempts`,
        method: 'POST',
        idempotencyKey: params.idempotencyKey,
        requirePrivateNoStore: true,
        timeoutMs: params.timeoutMs ?? DEFAULT_SERVER_CONTRACT_TIMEOUT_MS,
        signal: params.signal,
        validate: validateCheckoutSummaryV1,
        fetchImpl: config.fetchImpl,
      })
    },
  }
}

export function createStorefrontIntegrationSuite(
  overrideMode?: StorefrontIntegrationMode,
): StorefrontIntegrationSuite {
  return {
    catalog: createPublicCatalogAdapter(overrideMode),
    shuttle: createShuttleDiscoveryAdapter(overrideMode),
    lounge: createLoungeDiscoveryAdapter(overrideMode),
    loungeSelection: createLoungeSelectionPreviewAdapter(overrideMode),
    cart: createMixedCartPreviewAdapter(overrideMode),
    checkout: createCheckoutPreviewAdapter(overrideMode),
    account: createCustomerAccountAdapter(overrideMode),
    // Server v1 clients always remain fail-closed until backend contracts are approved and enabled.
    bookingV1: createBookingV1Client({ liveEnabled: false }),
    cartV1: createCartV1Client({ liveEnabled: false }),
    checkoutV1: createCheckoutV1Client({ liveEnabled: false }),
  }
}

export function getIntegrationReadinessReport(
  env: Record<string, string | undefined> = process.env,
): IntegrationReadinessReport {
  return {
    generatedAt: new Date().toISOString(),
    allLiveContractsDisabled: true,
    activeModes: {
      catalog: resolveCatalogAdapterMode(env.CATALOG_ADAPTER_MODE),
      shuttle: resolveShuttleAdapterMode(env.SHUTTLE_ADAPTER_MODE),
      lounge: resolveLoungeAdapterMode(env.LOUNGE_ADAPTER_MODE),
      loungeSelection: resolveLoungeSelectionMode(env.LOUNGE_SELECTION_ADAPTER_MODE),
      cart: resolveMixedCartAdapterMode(env.MIXED_CART_ADAPTER_MODE),
      checkout: resolveCheckoutPreviewAdapterMode(env.CHECKOUT_PREVIEW_ADAPTER_MODE),
      account: resolveAccountAdapterMode(env.ACCOUNT_ADAPTER_MODE),
    },
    contracts: STOREFRONT_CONTRACT_REGISTRY,
  }
}
