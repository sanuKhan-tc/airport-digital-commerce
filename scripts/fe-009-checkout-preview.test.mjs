import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import {
  MockCheckoutPreviewAdapter,
  PendingLiveCheckoutPreviewAdapter,
} from '../apps/storefront/src/lib/adapters/checkout-preview-adapter.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

test('FE-009 checkout preview enforces blocked-item recovery, validation, and mock confirmation in EN and AR', async () => {
  const adapter = new MockCheckoutPreviewAdapter()

  const initial = await adapter.loadInitialReview('en')
  assert.equal(initial.ok, true)
  assert.equal(initial.data.totals.activeItemCount, 2)
  assert.equal(initial.data.totals.blockedItemCount, 2)
  assert.equal(initial.data.totals.indicativeSubtotalAed, 460)

  // Blocked while expired/unavailable items exist
  const blockedSubmit = await adapter.submitMockPreview('en', {
    cart: initial.data,
    pickupWindow: 'terminal_a_arrivals',
    acknowledgedPreviewOnly: true,
  })
  assert.equal(blockedSubmit.ok, false)
  assert.equal(blockedSubmit.error.code, 'BLOCKED_ITEMS_PRESENT')

  // Revalidate expired lounge hold -> 460 + (260 * 2) = 980 AED, 1 unavailable item left
  const revalidated = await adapter.revalidateExpiredHolds('en', initial.data)
  assert.equal(revalidated.ok, true)
  assert.equal(revalidated.data.totals.activeItemCount, 3)
  assert.equal(revalidated.data.totals.blockedItemCount, 1)
  assert.equal(revalidated.data.totals.indicativeSubtotalAed, 980)

  // Remove remaining unavailable item -> 0 blocked
  const cleaned = await adapter.removeBlockedItems('en', revalidated.data)
  assert.equal(cleaned.ok, true)
  assert.equal(cleaned.data.totals.blockedItemCount, 0)
  assert.equal(cleaned.data.items.length, 3)

  // Missing pickup preference rejected
  const missingPickup = await adapter.submitMockPreview('en', {
    cart: cleaned.data,
    pickupWindow: '',
    acknowledgedPreviewOnly: true,
  })
  assert.equal(missingPickup.ok, false)
  assert.equal(missingPickup.error.code, 'INVALID_INPUT')

  // Missing preview acknowledgement rejected
  const missingAck = await adapter.submitMockPreview('en', {
    cart: cleaned.data,
    pickupWindow: 'terminal_a_arrivals',
    acknowledgedPreviewOnly: false,
  })
  assert.equal(missingAck.ok, false)
  assert.equal(missingAck.error.code, 'INVALID_INPUT')

  // Valid submission generates mock confirmation
  const confirmed = await adapter.submitMockPreview('en', {
    cart: cleaned.data,
    pickupWindow: 'terminal_a_arrivals',
    acknowledgedPreviewOnly: true,
  })
  assert.equal(confirmed.ok, true)
  assert.equal(confirmed.data.isMockData, true)
  assert.equal(confirmed.data.mockReference, 'PREVIEW-AUH-0980')
  assert.equal(confirmed.data.indicativeTotalAed, 980)
  assert.match(confirmed.data.confirmationDisclaimer, /Mock confirmation preview only/i)

  // Arabic flow
  const initialAr = await adapter.loadInitialReview('ar')
  assert.equal(initialAr.ok, true)
  const cleanedAr = await adapter.removeBlockedItems('ar', initialAr.data)
  assert.equal(cleanedAr.ok, true)
  const confirmedAr = await adapter.submitMockPreview('ar', {
    cart: cleanedAr.data,
    pickupWindow: 'terminal_a_departures',
    acknowledgedPreviewOnly: true,
  })
  assert.equal(confirmedAr.ok, true)
  assert.equal(confirmedAr.data.mockReference, 'PREVIEW-AUH-0460')
  assert.match(confirmedAr.data.confirmationDisclaimer, /تأكيد معاينة تجريبي/)
})

test('FE-009 live checkout adapter fails closed and mock timeout returns typed TIMEOUT', async () => {
  const live = new PendingLiveCheckoutPreviewAdapter()
  const liveRes = await live.loadInitialReview('en')
  assert.equal(liveRes.ok, false)
  assert.equal(liveRes.error.code, 'CONTRACT_PENDING')

  const slowMock = new MockCheckoutPreviewAdapter({ simulatedDelayMs: 120 })
  const timedOut = await slowMock.loadInitialReview('en', { timeoutMs: 20 })
  assert.equal(timedOut.ok, false)
  assert.equal(timedOut.error.code, 'TIMEOUT')
  assert.equal(timedOut.error.retryable, true)
})

test('FE-009 source files enforce no-storage, no-PII/payment inputs, noindex, and private no-store', () => {
  const compSrc = readFileSync(
    join(repoRoot, 'apps', 'storefront', 'src', 'components', 'storefront', 'CheckoutPreview.tsx'),
    'utf8',
  )
  const pageSrc = readFileSync(
    join(repoRoot, 'apps', 'storefront', 'src', 'pages', 'checkout.tsx'),
    'utf8',
  )
  for (const src of [compSrc, pageSrc]) {
    assert.doesNotMatch(src, /\blocalStorage\b/)
    assert.doesNotMatch(src, /\bsessionStorage\b/)
    assert.doesNotMatch(src, /\bdocument\.cookie\b/)
    assert.doesNotMatch(src, /type="(?:email|tel|password)"/)
    assert.doesNotMatch(src, /cvv|cardNumber|credit-card/i)
    assert.doesNotMatch(src, /next\/navigation/)
  }
  assert.match(pageSrc, /noindex, nofollow/)
  assert.match(pageSrc, /private, no-store/)
})
