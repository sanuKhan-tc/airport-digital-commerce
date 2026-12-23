import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import {
  MAX_PREVIEW_PASSENGERS,
  MIN_PREVIEW_PASSENGERS,
  MockShuttleDiscoveryAdapter,
  PendingLiveShuttleAdapter,
  getSupportedSelectionDirections,
  validateShuttlePassengerCount,
} from '../apps/storefront/src/lib/adapters/shuttle-adapter.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

test('FE-006 supported directions and passenger count validation enforce preview bounds', () => {
  assert.deepEqual(getSupportedSelectionDirections('bidirectional'), ['from_airport', 'to_airport'])
  assert.deepEqual(getSupportedSelectionDirections('from_airport'), ['from_airport'])
  assert.deepEqual(getSupportedSelectionDirections('to_airport'), ['to_airport'])

  assert.deepEqual(validateShuttlePassengerCount(MIN_PREVIEW_PASSENGERS, 'en'), {
    valid: true,
    count: 1,
  })
  assert.deepEqual(validateShuttlePassengerCount(MAX_PREVIEW_PASSENGERS, 'ar'), {
    valid: true,
    count: 6,
  })

  for (const invalid of [0, -2, 7, 1.5, Number.NaN]) {
    const res = validateShuttlePassengerCount(invalid, 'en')
    assert.equal(res.valid, false, `Expected ${invalid} to fail validation`)
  }
})

test('FE-006 MockShuttleDiscoveryAdapter returns departures, builds EN/AR indicative summary, and rejects invalid or unavailable slots', async () => {
  const adapter = new MockShuttleDiscoveryAdapter()

  // Bidirectional route supports both directions and shifts return schedule
  const outbound = await adapter.getSelectionDepartures('en', 'auh-abu-dhabi-city', 'from_airport')
  const inbound = await adapter.getSelectionDepartures('en', 'auh-abu-dhabi-city', 'to_airport')
  assert.equal(outbound.ok, true)
  assert.equal(inbound.ok, true)
  assert.ok(outbound.data.some((slot) => slot.availability === 'preview_unavailable'))
  assert.ok(outbound.data.some((slot) => slot.availability === 'preview_available'))
  assert.notEqual(outbound.data[1].time, inbound.data[1].time)

  // Unavailable route returns empty departures
  const unavailableRoute = await adapter.getSelectionDepartures('en', 'auh-al-ain-express', 'from_airport')
  assert.equal(unavailableRoute.ok, true)
  assert.equal(unavailableRoute.data.length, 0)

  // Unsupported direction rejected
  const wrongDir = await adapter.getSelectionDepartures('en', 'auh-dubai-ibn-battuta', 'to_airport')
  assert.equal(wrongDir.ok, false)
  assert.equal(wrongDir.error.code, 'INVALID_INPUT')

  // Unavailable slot rejected
  const unavailableSlot = inbound.data.find((slot) => slot.availability === 'preview_unavailable')
  assert.ok(unavailableSlot)
  const rejectedUnavailable = await adapter.buildSelectionSummary('en', {
    routeSlug: 'auh-abu-dhabi-city',
    direction: 'to_airport',
    departureId: unavailableSlot.id,
    passengers: 2,
  })
  assert.equal(rejectedUnavailable.ok, false)
  assert.equal(rejectedUnavailable.error.code, 'DEPARTURE_UNAVAILABLE')

  // Invalid passenger count rejected
  const availableSlot = inbound.data.find((slot) => slot.availability === 'preview_available')
  assert.ok(availableSlot)
  const rejectedCount = await adapter.buildSelectionSummary('en', {
    routeSlug: 'auh-abu-dhabi-city',
    direction: 'to_airport',
    departureId: availableSlot.id,
    passengers: 9,
  })
  assert.equal(rejectedCount.ok, false)
  assert.equal(rejectedCount.error.code, 'INVALID_INPUT')

  // Valid return selection swaps pickup/drop-off and calculates indicative total
  const summaryEn = await adapter.buildSelectionSummary('en', {
    routeSlug: 'auh-abu-dhabi-city',
    direction: 'to_airport',
    departureId: availableSlot.id,
    passengers: 3,
  })
  assert.equal(summaryEn.ok, true)
  assert.equal(summaryEn.data.isMockData, true)
  assert.equal(summaryEn.data.indicativeUnitFareAed, 20)
  assert.equal(summaryEn.data.indicativeTotalFareAed, 60)
  assert.equal(summaryEn.data.directionLabel, 'To Terminal A')
  assert.match(summaryEn.data.dropoffPoint, /Terminal A/)
  assert.match(summaryEn.data.previewDisclaimer, /No reservation/i)

  // Arabic indicative summary
  const inboundAr = await adapter.getSelectionDepartures('ar', 'auh-abu-dhabi-city', 'to_airport')
  assert.equal(inboundAr.ok, true)
  const slotAr = inboundAr.data.find((slot) => slot.availability === 'preview_available')
  assert.ok(slotAr)
  const summaryAr = await adapter.buildSelectionSummary('ar', {
    routeSlug: 'auh-abu-dhabi-city',
    direction: 'to_airport',
    departureId: slotAr.id,
    passengers: 2,
  })
  assert.equal(summaryAr.ok, true)
  assert.equal(summaryAr.data.indicativeTotalFareAed, 40)
  assert.match(summaryAr.data.previewDisclaimer, /ملخص معاينة استرشادي/)
})

test('FE-006 live adapter fails closed and mock timeout/error states return typed results', async () => {
  const live = new PendingLiveShuttleAdapter()
  const liveDeps = await live.getSelectionDepartures('en', 'auh-abu-dhabi-city', 'from_airport')
  assert.equal(liveDeps.ok, false)
  assert.equal(liveDeps.error.code, 'CONTRACT_PENDING')

  const liveSummary = await live.buildSelectionSummary('en', {
    routeSlug: 'auh-abu-dhabi-city',
    direction: 'from_airport',
    departureId: 'any',
    passengers: 1,
  })
  assert.equal(liveSummary.ok, false)
  assert.equal(liveSummary.error.code, 'CONTRACT_PENDING')

  const slowMock = new MockShuttleDiscoveryAdapter({ simulatedDelayMs: 120 })
  const timedOut = await slowMock.buildSelectionSummary(
    'en',
    {
      routeSlug: 'auh-abu-dhabi-city',
      direction: 'from_airport',
      departureId: 'auh-abu-dhabi-city:from_airport:0845',
      passengers: 1,
    },
    { timeoutMs: 20 },
  )
  assert.equal(timedOut.ok, false)
  assert.equal(timedOut.error.code, 'TIMEOUT')
  assert.equal(timedOut.error.retryable, true)
})

test('FE-006 ShuttleSelectionPreview enforces page-memory-only and no-PII boundaries', () => {
  const source = readFileSync(
    join(repoRoot, 'apps', 'storefront', 'src', 'components', 'storefront', 'ShuttleSelectionPreview.tsx'),
    'utf8',
  )
  assert.doesNotMatch(source, /\blocalStorage\b/)
  assert.doesNotMatch(source, /\bsessionStorage\b/)
  assert.doesNotMatch(source, /\bdocument\.cookie\b/)
  assert.doesNotMatch(source, /type="(?:email|tel|password)"/)
  assert.doesNotMatch(source, /passport/i)
  assert.doesNotMatch(source, /next\/navigation/)
})
