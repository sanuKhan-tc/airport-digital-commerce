/**
 * FE-013 — Versioned Storefront Integration Contracts & Strict Runtime Validators
 *
 * Aligned strictly to repository contracts:
 * - docs/contracts/booking-v1.yaml (1.0.0-draft)
 * - docs/contracts/cart-v1.yaml (1.0.0-draft)
 * - docs/contracts/checkout-v1.yaml (1.0.0-draft)
 * - docs/contracts/public-catalog-graphql-plan.md (pending verified WPGraphQL/WooGraphQL schema)
 * - docs/contracts/customer-account-integration-gaps.md (pending Phase 5 identity contract)
 *
 * Never invents GraphQL fields, live endpoints, or unapproved policy rules.
 */

export type IntegrationDomain =
  | 'public_catalog'
  | 'booking'
  | 'cart'
  | 'checkout'
  | 'account'

export type ContractApprovalState = 'draft_disabled' | 'schema_unverified' | 'policy_pending'

export type IntegrationErrorCode =
  | 'CONTRACT_PENDING'
  | 'SCHEMA_NOT_VERIFIED'
  | 'IDENTITY_CONTRACT_NOT_VERIFIED'
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'INVALID_REQUEST'
  | 'UNAUTHORIZED'
  | 'CONFLICT'
  | 'NOT_FOUND'
  | 'PRIVATE_CACHE_HEADER_MISSING'

export type IntegrationErrorDetail = {
  code: IntegrationErrorCode
  message: string
  retryable: boolean
  httpStatus?: number
}

export type IntegrationResult<T> =
  | {
      ok: true
      source: 'mock' | 'live'
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: 'mock' | 'live'
      isMockData: boolean
      error: IntegrationErrorDetail
    }

export type PriceSnapshotV1 = {
  amount: string
  currency: string
  quotedAt: string
}

export type BookingAvailabilitySnapshotV1 = {
  airportSiteId: number
  serviceType: 'shuttle' | 'lounge'
  serviceRef: string
  startsAt: string
  capacity: Record<string, unknown>
  price: PriceSnapshotV1
  expiresAt: string
}

export type BookingCapacityHoldV1 = {
  holdRef: string
  airportSiteId: number
  serviceType: 'shuttle' | 'lounge'
  serviceRef: string
  status: 'held' | 'expired' | 'cancelled'
  expiresAt: string
  price: PriceSnapshotV1
}

export type CartLineV1 = {
  type: 'product' | 'shuttle' | 'lounge'
  reference: string
  quantity: number
  price: PriceSnapshotV1
  holdReference?: string
  holdExpiresAt?: string
}

export type CartSessionV1 = {
  airportSiteId: number
  currency: string
  lines: CartLineV1[]
}

export type CheckoutSummaryV1 = {
  airportSiteId: number
  currency: string
  total: string
  status: 'pending'
}

export type DomainContractStatus = {
  domain: IntegrationDomain
  contractRef: string
  contractVersion: string
  approvalState: ContractApprovalState
  liveEnabled: false
  blocker: string
}

export const STOREFRONT_CONTRACT_REGISTRY: readonly DomainContractStatus[] = [
  {
    domain: 'public_catalog',
    contractRef: 'docs/contracts/public-catalog-graphql-plan.md',
    contractVersion: 'pending-schema',
    approvalState: 'schema_unverified',
    liveEnabled: false,
    blocker:
      'WPGraphQL and WooGraphQL plugins are not installed in the test environment (possibleTypes.json is {}).',
  },
  {
    domain: 'booking',
    contractRef: 'docs/contracts/booking-v1.yaml',
    contractVersion: '1.0.0-draft',
    approvalState: 'draft_disabled',
    liveEnabled: false,
    blocker:
      'Booking availability and hold routes remain disabled pending Operations/provider approval for capacity, TTL, and cancellation rules.',
  },
  {
    domain: 'cart',
    contractRef: 'docs/contracts/cart-v1.yaml',
    contractVersion: '1.0.0-draft',
    approvalState: 'draft_disabled',
    liveEnabled: false,
    blocker:
      'WP-005 cart session routes and persistence store remain disabled pending session store, CSRF, and WP-004 hold decisions.',
  },
  {
    domain: 'checkout',
    contractRef: 'docs/contracts/checkout-v1.yaml',
    contractVersion: '1.0.0-draft',
    approvalState: 'draft_disabled',
    liveEnabled: false,
    blocker:
      'WP-006/WP-007 checkout attempt and payment reconciliation routes remain disabled pending payment provider, idempotency storage, and tax/fee policy approval.',
  },
  {
    domain: 'account',
    contractRef: 'docs/contracts/customer-account-integration-gaps.md',
    contractVersion: 'pending-identity',
    approvalState: 'policy_pending',
    liveEnabled: false,
    blocker:
      'Customer identity provider, session lifecycle, saved traveler/passport retention policy, and authorization endpoints are pending Phase 5 approval.',
  },
] as const

const AMOUNT_REGEX = /^[0-9]+(\.[0-9]+)?$/
const CURRENCY_REGEX = /^[A-Z]{3}$/
const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._~-]{16,128}$/
const ISO_DATETIME_REGEX = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isIsoDateTime(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = value.match(ISO_DATETIME_REGEX)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const daysInMonth = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1]

  return day <= daysInMonth && !Number.isNaN(Date.parse(value))
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1
}

export function isValidIdempotencyKey(key: unknown): key is string {
  return typeof key === 'string' && IDEMPOTENCY_KEY_REGEX.test(key)
}

export function isPrivateNoStoreHeader(cacheControlHeader: string | null | undefined): boolean {
  if (!cacheControlHeader) return false
  const tokens = cacheControlHeader
    .toLowerCase()
    .split(',')
    .map((part) => part.trim())
  return tokens.includes('private') && tokens.includes('no-store')
}

export function validatePriceSnapshotV1(input: unknown): PriceSnapshotV1 | null {
  if (!isRecord(input)) return null
  if (
    typeof input.amount !== 'string' ||
    !AMOUNT_REGEX.test(input.amount) ||
    typeof input.currency !== 'string' ||
    !CURRENCY_REGEX.test(input.currency) ||
    !isIsoDateTime(input.quotedAt)
  ) {
    return null
  }
  return {
    amount: input.amount,
    currency: input.currency,
    quotedAt: input.quotedAt,
  }
}

export function validateBookingAvailabilityV1(
  input: unknown,
): BookingAvailabilitySnapshotV1 | null {
  if (!isRecord(input)) return null
  const price = validatePriceSnapshotV1(input.price)
  if (
    !price ||
    !isPositiveInt(input.airportSiteId) ||
    (input.serviceType !== 'shuttle' && input.serviceType !== 'lounge') ||
    !isNonEmptyString(input.serviceRef) ||
    !isIsoDateTime(input.startsAt) ||
    !isRecord(input.capacity) ||
    !isIsoDateTime(input.expiresAt)
  ) {
    return null
  }
  return {
    airportSiteId: input.airportSiteId,
    serviceType: input.serviceType,
    serviceRef: input.serviceRef,
    startsAt: input.startsAt,
    capacity: input.capacity,
    price,
    expiresAt: input.expiresAt,
  }
}

export function validateBookingHoldV1(input: unknown): BookingCapacityHoldV1 | null {
  if (!isRecord(input)) return null
  const price = validatePriceSnapshotV1(input.price)
  if (
    !price ||
    !isNonEmptyString(input.holdRef) ||
    !isPositiveInt(input.airportSiteId) ||
    (input.serviceType !== 'shuttle' && input.serviceType !== 'lounge') ||
    !isNonEmptyString(input.serviceRef) ||
    (input.status !== 'held' && input.status !== 'expired' && input.status !== 'cancelled') ||
    !isIsoDateTime(input.expiresAt)
  ) {
    return null
  }
  return {
    holdRef: input.holdRef,
    airportSiteId: input.airportSiteId,
    serviceType: input.serviceType,
    serviceRef: input.serviceRef,
    status: input.status,
    expiresAt: input.expiresAt,
    price,
  }
}

export function validateCartSessionV1(input: unknown): CartSessionV1 | null {
  if (!isRecord(input)) return null
  if (
    !isPositiveInt(input.airportSiteId) ||
    typeof input.currency !== 'string' ||
    !CURRENCY_REGEX.test(input.currency) ||
    !Array.isArray(input.lines)
  ) {
    return null
  }

  const lines: CartLineV1[] = []
  for (const raw of input.lines) {
    if (!isRecord(raw)) return null
    const price = validatePriceSnapshotV1(raw.price)
    if (
      !price ||
      (raw.type !== 'product' && raw.type !== 'shuttle' && raw.type !== 'lounge') ||
      !isNonEmptyString(raw.reference) ||
      !isPositiveInt(raw.quantity) ||
      price.currency !== input.currency
    ) {
      return null
    }
    if (raw.holdReference !== undefined && !isNonEmptyString(raw.holdReference)) return null
    if (raw.holdExpiresAt !== undefined && !isIsoDateTime(raw.holdExpiresAt)) return null
    lines.push({
      type: raw.type,
      reference: raw.reference,
      quantity: raw.quantity,
      price,
      ...(raw.holdReference !== undefined ? { holdReference: raw.holdReference } : {}),
      ...(raw.holdExpiresAt !== undefined ? { holdExpiresAt: raw.holdExpiresAt } : {}),
    })
  }

  return {
    airportSiteId: input.airportSiteId,
    currency: input.currency,
    lines,
  }
}

export function validateCheckoutSummaryV1(input: unknown): CheckoutSummaryV1 | null {
  if (!isRecord(input)) return null
  if (
    !isPositiveInt(input.airportSiteId) ||
    typeof input.currency !== 'string' ||
    !CURRENCY_REGEX.test(input.currency) ||
    typeof input.total !== 'string' ||
    !AMOUNT_REGEX.test(input.total) ||
    input.status !== 'pending'
  ) {
    return null
  }
  return {
    airportSiteId: input.airportSiteId,
    currency: input.currency,
    total: input.total,
    status: 'pending',
  }
}
