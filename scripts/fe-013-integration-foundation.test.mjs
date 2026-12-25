import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import {
  STOREFRONT_CONTRACT_REGISTRY,
  isPrivateNoStoreHeader,
  isValidIdempotencyKey,
  validateBookingAvailabilityV1,
  validateBookingHoldV1,
  validateCartSessionV1,
  validateCheckoutSummaryV1,
} from '../apps/storefront/src/lib/integration/storefront-contracts.ts'
import { executeServerContractRequest } from '../apps/storefront/src/lib/integration/server-fetch.ts'
import {
  createBookingV1Client,
  createCartV1Client,
  createCheckoutV1Client,
  createStorefrontIntegrationSuite,
  getIntegrationReadinessReport,
} from '../apps/storefront/src/lib/integration/storefront-integration-registry.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

test('FE-013 runtime validators strictly enforce booking-v1, cart-v1, checkout-v1, and idempotency schemas', () => {
  assert.equal(isValidIdempotencyKey('idemp-key-1234567890'), true)
  assert.equal(isValidIdempotencyKey('short'), false)
  assert.equal(isValidIdempotencyKey('bad key with spaces 123456'), false)

  assert.equal(isPrivateNoStoreHeader('private, no-store'), true)
  assert.equal(isPrivateNoStoreHeader('no-store, private, max-age=0'), true)
  assert.equal(isPrivateNoStoreHeader('public, max-age=60'), false)
  assert.equal(isPrivateNoStoreHeader(null), false)

  assert.ok(validateBookingAvailabilityV1({
    airportSiteId: 1,
    serviceType: 'shuttle',
    serviceRef: 'route-1',
    startsAt: '2026-12-24T08:45:00+04:00',
    capacity: { remainingSeats: 1 },
    price: { amount: '20.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
    expiresAt: '2026-12-23T12:15:00Z',
  }))
  assert.equal(validateBookingAvailabilityV1({
    airportSiteId: 1,
    serviceType: 'shuttle',
    serviceRef: 'route-1',
    startsAt: '2026-12-24',
    capacity: { remainingSeats: 1 },
    price: { amount: '20.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
    expiresAt: '2026-12-23T12:15:00Z',
  }), null)
  assert.equal(validateBookingAvailabilityV1({
    airportSiteId: 1,
    serviceType: 'shuttle',
    serviceRef: 'route-1',
    startsAt: '2026-12-24T08:45:00',
    capacity: { remainingSeats: 1 },
    price: { amount: '20.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
    expiresAt: '2026-12-23T12:15:00Z',
  }), null)
  assert.equal(validateBookingAvailabilityV1({
    airportSiteId: 1,
    serviceType: 'shuttle',
    serviceRef: 'route-1',
    startsAt: '2026-02-31T08:45:00Z',
    capacity: { remainingSeats: 1 },
    price: { amount: '20.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
    expiresAt: '2026-12-23T12:15:00Z',
  }), null)

  const validAvail = validateBookingAvailabilityV1({
    airportSiteId: 1,
    serviceType: 'shuttle',
    serviceRef: 'auh-abu-dhabi-city',
    startsAt: '2026-12-24T08:45:00Z',
    capacity: { remainingSeats: 12 },
    price: { amount: '20.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
    expiresAt: '2026-12-23T12:15:00Z',
  })
  assert.ok(validAvail)
  assert.equal(validateBookingAvailabilityV1({ airportSiteId: 0 }), null)

  const validHold = validateBookingHoldV1({
    holdRef: 'hold-001',
    airportSiteId: 1,
    serviceType: 'lounge',
    serviceRef: 'pearl-lounge',
    status: 'held',
    expiresAt: '2026-12-23T12:15:00Z',
    price: { amount: '245.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
  })
  assert.ok(validHold)
  assert.equal(validateBookingHoldV1({ ...validHold, status: 'confirmed' }), null)

  const validCart = validateCartSessionV1({
    airportSiteId: 1,
    currency: 'AED',
    lines: [
      {
        type: 'product',
        reference: 'montblanc-star-oud',
        quantity: 2,
        price: { amount: '625.00', currency: 'AED', quotedAt: '2026-12-23T12:00:00Z' },
      },
    ],
  })
  assert.ok(validCart)
  // Cross-currency line must be rejected
  assert.equal(
    validateCartSessionV1({
      ...validCart,
      lines: [
        {
          type: 'product',
          reference: 'montblanc-star-oud',
          quantity: 1,
          price: { amount: '100.00', currency: 'USD', quotedAt: '2026-12-23T12:00:00Z' },
        },
      ],
    }),
    null,
  )

  const validCheckout = validateCheckoutSummaryV1({
    airportSiteId: 1,
    currency: 'AED',
    total: '1250.00',
    status: 'pending',
  })
  assert.ok(validCheckout)
  // Browser/client must never accept non-pending status from checkout-v1 attempt
  assert.equal(validateCheckoutSummaryV1({ ...validCheckout, status: 'paid' }), null)
})

test('FE-013 server transport enforces private no-store, safe error mapping, timeout, and AbortSignal cleanup', async () => {
  // 1. Missing private, no-store fails closed
  const missingCacheRes = await executeServerContractRequest({
    url: 'https://example.invalid/cart/v1/session',
    validate: validateCartSessionV1,
    fetchImpl: async () =>
      new Response(JSON.stringify({ airportSiteId: 1, currency: 'AED', lines: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' },
      }),
  })
  assert.equal(missingCacheRes.ok, false)
  assert.equal(missingCacheRes.error.code, 'PRIVATE_CACHE_HEADER_MISSING')

  // 2. Valid private, no-store response passes through server clients
  const cartClient = createCartV1Client({
    baseUrl: 'https://example.invalid/wp-json/airport-commerce',
    liveEnabled: true,
    fetchImpl: async () =>
      new Response(JSON.stringify({ airportSiteId: 1, currency: 'AED', lines: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
      }),
  })
  const cartRes = await cartClient.getSession()
  assert.equal(cartRes.ok, true)
  assert.equal(cartRes.data.airportSiteId, 1)

  // 3. HTTP 409 Conflict maps to non-retryable CONFLICT; 503 maps to retryable UNAVAILABLE
  const checkoutClient = createCheckoutV1Client({
    baseUrl: 'https://example.invalid/wp-json/airport-commerce',
    liveEnabled: true,
    fetchImpl: async () =>
      new Response(JSON.stringify({ code: 'hold_expired', message: 'Booking hold expired.' }), {
        status: 409,
        headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
      }),
  })
  const conflictRes = await checkoutClient.createAttempt({
    idempotencyKey: 'valid-idempotency-key-0001',
  })
  assert.equal(conflictRes.ok, false)
  assert.equal(conflictRes.error.code, 'CONFLICT')
  assert.equal(conflictRes.error.retryable, false)

  const upstreamFailure = await executeServerContractRequest({
    url: 'https://example.invalid/checkout/v1/attempts',
    validate: validateCheckoutSummaryV1,
    fetchImpl: async () =>
      new Response(JSON.stringify({
        code: 'provider_error',
        message: 'secret=upstream-token passenger=passenger@example.invalid',
      }), {
        status: 503,
        headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
      }),
  })
  assert.equal(upstreamFailure.ok, false)
  assert.equal(upstreamFailure.error.code, 'UNAVAILABLE')
  assert.equal(upstreamFailure.error.message, 'The service is temporarily unavailable.')
  assert.doesNotMatch(upstreamFailure.error.message, /upstream-token|passenger@example\.invalid/)

  // 4. Invalid Idempotency-Key rejected client-side before network
  const badKeyRes = await checkoutClient.createAttempt({ idempotencyKey: 'short' })
  assert.equal(badKeyRes.ok, false)
  assert.equal(badKeyRes.error.code, 'INVALID_REQUEST')

  // 5. Timeout and AbortSignal listener cleanup
  let added = 0
  let removed = 0
  const fakeSignal = {
    aborted: false,
    addEventListener(type, fn) {
      if (type === 'abort' && typeof fn === 'function') added += 1
    },
    removeEventListener(type, fn) {
      if (type === 'abort' && typeof fn === 'function') removed += 1
    },
  }
  const timedOut = await executeServerContractRequest({
    url: 'https://example.invalid/booking/v1/availability',
    timeoutMs: 15,
    signal: fakeSignal,
    validate: validateBookingAvailabilityV1,
    fetchImpl: (_url, init) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true })
      }),
  })
  assert.equal(timedOut.ok, false)
  assert.equal(timedOut.error.code, 'TIMEOUT')
  assert.equal(timedOut.error.retryable, true)
  assert.equal(added, 1)
  assert.equal(removed, 1)

  // 6. Stalled response.json() body hitting timeout must return TIMEOUT, not INVALID_RESPONSE
  const stalledBodyTimeout = await executeServerContractRequest({
    url: 'https://example.invalid/cart/v1/session',
    timeoutMs: 20,
    validate: validateCartSessionV1,
    fetchImpl: async () =>
      ({
        ok: true,
        status: 200,
        headers: new Headers({
          'content-type': 'application/json',
          'cache-control': 'private, no-store',
        }),
        json: () => new Promise(() => {}),
      }),
  })
  assert.equal(stalledBodyTimeout.ok, false)
  assert.equal(stalledBodyTimeout.error.code, 'TIMEOUT')
  assert.equal(stalledBodyTimeout.error.retryable, true)

  // 7. External AbortSignal cancellation during stalled response.json() returns UNAVAILABLE, not INVALID_RESPONSE
  const abortController = new AbortController()
  const stalledBodyAbortPromise = executeServerContractRequest({
    url: 'https://example.invalid/cart/v1/session',
    timeoutMs: 5000,
    signal: abortController.signal,
    validate: validateCartSessionV1,
    fetchImpl: async () =>
      ({
        ok: true,
        status: 200,
        headers: new Headers({
          'content-type': 'application/json',
          'cache-control': 'private, no-store',
        }),
        json: () => new Promise(() => {}),
      }),
  })
  setTimeout(() => abortController.abort(), 15)
  const stalledBodyAborted = await stalledBodyAbortPromise
  assert.equal(stalledBodyAborted.ok, false)
  assert.equal(stalledBodyAborted.error.code, 'UNAVAILABLE')
  assert.equal(stalledBodyAborted.error.retryable, true)

  // 8. Genuine malformed JSON body (no timeout or abort) still returns INVALID_RESPONSE
  const malformedJson = await executeServerContractRequest({
    url: 'https://example.invalid/cart/v1/session',
    validate: validateCartSessionV1,
    fetchImpl: async () =>
      new Response('not-json', {
        status: 200,
        headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
      }),
  })
  assert.equal(malformedJson.ok, false)
  assert.equal(malformedJson.error.code, 'INVALID_RESPONSE')
})

test('FE-013 live integration suite fails closed across all 5 domains while mock mode remains intact', async () => {
  const liveSuite = createStorefrontIntegrationSuite('live')
  const [cat, shut, lng, lngSel, cart, chk, acc, b1, c1, ck1] = await Promise.all([
    liveSuite.catalog.listProducts('en'),
    liveSuite.shuttle.listRoutes('en'),
    liveSuite.lounge.listLounges('en'),
    liveSuite.loungeSelection.previewVisitOptions('en', {
      loungeSlug: 'pearl-lounge',
      visitDate: '2026-12-24',
      partySize: { adults: 1, children: 0 },
    }),
    liveSuite.cart.loadPreviewCart('en', 'AUH'),
    liveSuite.checkout.loadInitialReview('en'),
    liveSuite.account.getProfileOverview('en'),
    liveSuite.bookingV1.checkAvailability({
      serviceType: 'shuttle',
      serviceRef: 'auh-abu-dhabi-city',
      startsAt: '2026-12-24T08:45:00Z',
      partySize: 1,
    }),
    liveSuite.cartV1.getSession(),
    liveSuite.checkoutV1.createAttempt({ idempotencyKey: 'valid-idempotency-key-0002' }),
  ])

  for (const res of [cat, shut, lng, lngSel, cart, chk, acc, b1, c1, ck1]) {
    assert.equal(res.ok, false, 'Live mode must fail closed when contracts/schema are unverified')
  }

  // Mock suite works cleanly for local development
  const mockSuite = createStorefrontIntegrationSuite('mock')
  const [mCat, mShut, mCart, mChk, mAcc] = await Promise.all([
    mockSuite.catalog.listProducts('en'),
    mockSuite.shuttle.listRoutes('en'),
    mockSuite.cart.loadPreviewCart('en', 'AUH'),
    mockSuite.checkout.loadInitialReview('en'),
    mockSuite.account.getProfileOverview('en'),
  ])
  for (const res of [mCat, mShut, mCart, mChk, mAcc]) {
    assert.equal(res.ok, true)
    assert.equal(res.isMockData, true)
  }

  const report = getIntegrationReadinessReport({})
  assert.equal(report.allLiveContractsDisabled, true)
  assert.equal(STOREFRONT_CONTRACT_REGISTRY.length, 5)
  assert.equal(
    readFileSync(join(repoRoot, 'apps', 'storefront', 'possibleTypes.json'), 'utf8').trim(),
    '{}',
  )
})
