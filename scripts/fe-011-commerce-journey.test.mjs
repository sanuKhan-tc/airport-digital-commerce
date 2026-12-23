import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import {
  MockMixedCartPreviewAdapter,
  buildLoungeCartLineId,
  buildMixedCartSnapshot,
  buildProductCartLineId,
  buildShuttleCartLineId,
} from '../apps/storefront/src/lib/adapters/mixed-cart-adapter.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src')

test('FE-011 generates distinct line IDs for distinct shuttle departures/directions and lounge dates/options, combining only identical selections with exact totals', async () => {
  const prodId = buildProductCartLineId('montblanc-star-oud')
  assert.equal(prodId, 'cart-prod:montblanc-star-oud')

  // Distinct directions & departures on same shuttle route produce distinct IDs
  const shuttleOut1 = buildShuttleCartLineId('auh-abu-dhabi-city', 'from_airport', 'auh-abu-dhabi-city:from_airport:0845')
  const shuttleOut2 = buildShuttleCartLineId('auh-abu-dhabi-city', 'from_airport', 'auh-abu-dhabi-city:from_airport:0915')
  const shuttleIn1 = buildShuttleCartLineId('auh-abu-dhabi-city', 'to_airport', 'auh-abu-dhabi-city:to_airport:0900')
  assert.notEqual(shuttleOut1, shuttleOut2)
  assert.notEqual(shuttleOut1, shuttleIn1)
  assert.equal(
    shuttleOut1,
    buildShuttleCartLineId('auh-abu-dhabi-city', 'from_airport', 'auh-abu-dhabi-city:from_airport:0845'),
  )

  // Distinct dates & options on same lounge produce distinct IDs
  const loungeOpt1Date1 = buildLoungeCartLineId('pearl-lounge', '2026-12-24', 'pearl-lounge:standard-3h')
  const loungeOpt2Date1 = buildLoungeCartLineId('pearl-lounge', '2026-12-24', 'pearl-lounge:extended-6h')
  const loungeOpt1Date2 = buildLoungeCartLineId('pearl-lounge', '2026-12-25', 'pearl-lounge:standard-3h')
  assert.notEqual(loungeOpt1Date1, loungeOpt2Date1)
  assert.notEqual(loungeOpt1Date1, loungeOpt1Date2)
  assert.equal(
    loungeOpt1Date1,
    buildLoungeCartLineId('pearl-lounge', '2026-12-24', 'pearl-lounge:standard-3h'),
  )

  // Verify MockMixedCartPreviewAdapter keeps distinct items separate, combines identical ones, and keeps exact totals
  const adapter = new MockMixedCartPreviewAdapter()
  let cart = buildMixedCartSnapshot('en', 'AUH', [])

  const add = async (item) => {
    const res = await adapter.addPreviewItem('en', cart, item)
    assert.equal(res.ok, true)
    cart = res.data
  }

  await add({
    id: shuttleOut1,
    kind: 'shuttle',
    kindLabel: 'Airport Shuttle',
    airportCode: 'AUH',
    title: 'Terminal A -> City',
    subtitle: 'From Terminal A · 08:45',
    href: '/services/shuttle/auh-abu-dhabi-city',
    unitPriceAed: 20,
    currency: 'AED',
    quantity: 1,
    minQuantity: 1,
    maxQuantity: 6,
    unitLabel: 'passenger',
    status: 'preview_available',
    statusLabel: 'Mock Available',
    fulfillmentNote: 'Bay 3',
  })
  // Identical selection combines -> qty 2 (40 AED)
  await add({
    id: shuttleOut1,
    kind: 'shuttle',
    kindLabel: 'Airport Shuttle',
    airportCode: 'AUH',
    title: 'Terminal A -> City',
    subtitle: 'From Terminal A · 08:45',
    href: '/services/shuttle/auh-abu-dhabi-city',
    unitPriceAed: 20,
    currency: 'AED',
    quantity: 1,
    minQuantity: 1,
    maxQuantity: 6,
    unitLabel: 'passenger',
    status: 'preview_available',
    statusLabel: 'Mock Available',
    fulfillmentNote: 'Bay 3',
  })
  // Different direction on same route -> separate line (20 AED)
  await add({
    id: shuttleIn1,
    kind: 'shuttle',
    kindLabel: 'Airport Shuttle',
    airportCode: 'AUH',
    title: 'Terminal A -> City',
    subtitle: 'To Terminal A · 09:00',
    href: '/services/shuttle/auh-abu-dhabi-city',
    unitPriceAed: 20,
    currency: 'AED',
    quantity: 1,
    minQuantity: 1,
    maxQuantity: 6,
    unitLabel: 'passenger',
    status: 'preview_available',
    statusLabel: 'Mock Available',
    fulfillmentNote: 'Return Bay',
  })
  // Two distinct lounge options on same lounge -> separate lines (245 + 390 = 635 AED)
  await add({
    id: loungeOpt1Date1,
    kind: 'lounge',
    kindLabel: 'Airport Lounge',
    airportCode: 'AUH',
    title: 'Pearl Lounge',
    subtitle: '3-Hour Standard · 2026-12-24',
    href: '/services/lounges/pearl-lounge',
    unitPriceAed: 245,
    currency: 'AED',
    quantity: 1,
    minQuantity: 1,
    maxQuantity: 8,
    unitLabel: 'guest',
    status: 'preview_available',
    statusLabel: 'Mock Available',
    fulfillmentNote: 'Concourse B',
  })
  await add({
    id: loungeOpt2Date1,
    kind: 'lounge',
    kindLabel: 'Airport Lounge',
    airportCode: 'AUH',
    title: 'Pearl Lounge',
    subtitle: '6-Hour Extended · 2026-12-24',
    href: '/services/lounges/pearl-lounge',
    unitPriceAed: 390,
    currency: 'AED',
    quantity: 1,
    minQuantity: 1,
    maxQuantity: 8,
    unitLabel: 'guest',
    status: 'preview_available',
    statusLabel: 'Mock Available',
    fulfillmentNote: 'Concourse B',
  })

  assert.equal(cart.items.length, 4)
  assert.equal(cart.items.find((i) => i.id === shuttleOut1)?.quantity, 2)
  assert.equal(cart.items.find((i) => i.id === shuttleIn1)?.quantity, 1)
  assert.equal(cart.totals.shuttleSubtotalAed, 60)
  assert.equal(cart.totals.loungeSubtotalAed, 635)
  assert.equal(cart.totals.indicativeSubtotalAed, 695)
})

test('FE-011 connected commerce journey wires PDP, Shuttle, Lounge, Cart, and Checkout through in-memory PreviewCartProvider', () => {
  const appSrc = readFileSync(join(storefrontSrc, 'pages', '_app.tsx'), 'utf8')
  const ctxSrc = readFileSync(join(storefrontSrc, 'lib', 'context', 'PreviewCartContext.tsx'), 'utf8')
  const pdpSrc = readFileSync(join(storefrontSrc, 'pages', 'shopping', 'product', '[slug].tsx'), 'utf8')
  const shuttleSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'ShuttleSelectionPreview.tsx'), 'utf8')
  const loungeSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'LoungeSelectionPreview.tsx'), 'utf8')
  const cartSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'MixedCartPreview.tsx'), 'utf8')
  const checkoutSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'CheckoutPreview.tsx'), 'utf8')

  assert.match(appSrc, /PreviewCartProvider/)
  assert.match(ctxSrc, /AIRPORT_MISMATCH/)
  assert.match(pdpSrc, /pdp-add-preview-cart/)
  assert.match(shuttleSrc, /shuttle-add-preview-cart/)
  assert.match(loungeSrc, /lounge-add-preview-cart/)
  assert.match(cartSrc, /cart-proceed-checkout/)
  assert.match(cartSrc, /cart-memory-notice/)
  assert.match(checkoutSrc, /checkout-empty-cart/)
})

test('FE-011 enforces zero browser storage, zero cookies, zero PII/payment inputs, and Pages Router across connected files', () => {
  const files = [
    join(storefrontSrc, 'lib', 'context', 'PreviewCartContext.tsx'),
    join(storefrontSrc, 'components', 'storefront', 'MixedCartPreview.tsx'),
    join(storefrontSrc, 'components', 'storefront', 'CheckoutPreview.tsx'),
    join(storefrontSrc, 'components', 'storefront', 'ShuttleSelectionPreview.tsx'),
    join(storefrontSrc, 'components', 'storefront', 'LoungeSelectionPreview.tsx'),
    join(storefrontSrc, 'pages', 'shopping', 'product', '[slug].tsx'),
  ]

  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    assert.doesNotMatch(src, /\blocalStorage\b/, `localStorage forbidden in ${file}`)
    assert.doesNotMatch(src, /\bsessionStorage\b/, `sessionStorage forbidden in ${file}`)
    assert.doesNotMatch(src, /\bdocument\.cookie\b/, `document.cookie forbidden in ${file}`)
    assert.doesNotMatch(src, /type="(?:email|tel|password)"/, `PII/auth input forbidden in ${file}`)
    assert.doesNotMatch(src, /next\/navigation/, `App Router hook forbidden in ${file}`)
  }
})
