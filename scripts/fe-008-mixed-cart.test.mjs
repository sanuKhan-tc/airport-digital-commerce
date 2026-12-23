import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import {
  MockMixedCartPreviewAdapter,
  PendingLiveMixedCartAdapter,
  buildSampleMixedCartItems,
} from '../apps/storefront/src/lib/adapters/mixed-cart-adapter.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

test('FE-008 MockMixedCartPreviewAdapter loads mixed product/shuttle/lounge items and excludes blocked items from indicative totals', async () => {
  const adapter = new MockMixedCartPreviewAdapter()
  const loaded = await adapter.loadPreviewCart('en', 'AUH')
  assert.equal(loaded.ok, true)
  assert.equal(loaded.isMockData, true)
  assert.equal(loaded.data.airportCode, 'AUH')

  const kinds = new Set(loaded.data.items.map((item) => item.kind))
  assert.equal(kinds.has('product'), true)
  assert.equal(kinds.has('shuttle'), true)
  assert.equal(kinds.has('lounge'), true)

  // Active items: Montblanc (420 x 1) + Shuttle (20 x 2) = 460 AED
  // Blocked items: Pearl Lounge (expired) + Dior (unavailable) = 2
  assert.equal(loaded.data.totals.activeItemCount, 2)
  assert.equal(loaded.data.totals.blockedItemCount, 2)
  assert.equal(loaded.data.totals.indicativeSubtotalAed, 460)
  assert.equal(loaded.data.totals.productSubtotalAed, 420)
  assert.equal(loaded.data.totals.shuttleSubtotalAed, 40)
  assert.equal(loaded.data.totals.loungeSubtotalAed, 0)

  // Arabic localization
  const loadedAr = await adapter.loadPreviewCart('ar', 'AUH')
  assert.equal(loadedAr.ok, true)
  assert.match(loadedAr.data.disclaimer, /WP-005/)
  assert.equal(loadedAr.data.totals.indicativeSubtotalAed, 460)
})

test('FE-008 quantity updates, validation, removal, and blocked-item cleanup behave deterministically', async () => {
  const adapter = new MockMixedCartPreviewAdapter()
  const loaded = await adapter.loadPreviewCart('en', 'AUH')
  assert.equal(loaded.ok, true)

  // Valid quantity update on Montblanc: 1 -> 2 => 840 + 40 = 880 AED
  const updated = await adapter.updateItemQuantity('en', loaded.data, 'cart-prod-montblanc', 2)
  assert.equal(updated.ok, true)
  assert.equal(updated.data.totals.indicativeSubtotalAed, 880)

  // Out-of-range quantity rejected
  const invalidQty = await adapter.updateItemQuantity('en', updated.data, 'cart-prod-montblanc', 99)
  assert.equal(invalidQty.ok, false)
  assert.equal(invalidQty.error.code, 'INVALID_QUANTITY')

  // Updating quantity of an expired/unavailable item rejected
  const blockedQty = await adapter.updateItemQuantity('en', updated.data, 'cart-lounge-pearl', 1)
  assert.equal(blockedQty.ok, false)
  assert.equal(blockedQty.error.code, 'INVALID_QUANTITY')

  // Removing blocked items leaves only active items
  const cleaned = await adapter.removeBlockedItems('en', updated.data)
  assert.equal(cleaned.ok, true)
  assert.equal(cleaned.data.items.length, 2)
  assert.equal(cleaned.data.totals.blockedItemCount, 0)

  // Removing an individual item updates totals
  const removed = await adapter.removeItem('en', cleaned.data, 'cart-shuttle-city')
  assert.equal(removed.ok, true)
  assert.equal(removed.data.items.length, 1)
  assert.equal(removed.data.totals.indicativeSubtotalAed, 840)
})

test('FE-008 enforces single-airport isolation on switch and cross-airport item additions', async () => {
  const adapter = new MockMixedCartPreviewAdapter()
  const switched = await adapter.switchAirportContext('en', 'AAN')
  assert.equal(switched.ok, true)
  assert.equal(switched.data.airportCode, 'AAN')
  assert.equal(switched.data.items.length, 0)
  assert.equal(switched.data.totals.indicativeSubtotalAed, 0)

  // Attempting to add an AUH item into an AAN cart fails with AIRPORT_MISMATCH
  const auhItem = buildSampleMixedCartItems('en', 'AUH')[0]
  const rejected = await adapter.addPreviewItem('en', switched.data, auhItem)
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'AIRPORT_MISMATCH')
})

test('FE-008 live adapter fails closed pending WP-005 and mock timeout returns typed TIMEOUT', async () => {
  const live = new PendingLiveMixedCartAdapter()
  const liveRes = await live.loadPreviewCart('en', 'AUH')
  assert.equal(liveRes.ok, false)
  assert.equal(liveRes.error.code, 'CONTRACT_PENDING')
  assert.match(liveRes.error.message, /WP-005/)

  const slowMock = new MockMixedCartPreviewAdapter({ simulatedDelayMs: 120 })
  const timedOut = await slowMock.loadPreviewCart('en', 'AUH', { timeoutMs: 20 })
  assert.equal(timedOut.ok, false)
  assert.equal(timedOut.error.code, 'TIMEOUT')
  assert.equal(timedOut.error.retryable, true)
})

test('FE-008 source files enforce in-memory-only, no-PII, and noindex boundaries', () => {
  const compSrc = readFileSync(
    join(repoRoot, 'apps', 'storefront', 'src', 'components', 'storefront', 'MixedCartPreview.tsx'),
    'utf8',
  )
  const pageSrc = readFileSync(
    join(repoRoot, 'apps', 'storefront', 'src', 'pages', 'cart.tsx'),
    'utf8',
  )
  for (const src of [compSrc, pageSrc]) {
    assert.doesNotMatch(src, /\blocalStorage\b/)
    assert.doesNotMatch(src, /\bsessionStorage\b/)
    assert.doesNotMatch(src, /\bdocument\.cookie\b/)
    assert.doesNotMatch(src, /type="(?:email|tel|password)"/)
    assert.doesNotMatch(src, /passport/i)
    assert.doesNotMatch(src, /next\/navigation/)
  }
  assert.match(pageSrc, /noindex, nofollow/)
})
