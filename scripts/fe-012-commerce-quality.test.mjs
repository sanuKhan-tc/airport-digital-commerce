import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import {
  buildMixedCartSnapshot,
  buildSampleMixedCartItems,
} from '../apps/storefront/src/lib/adapters/mixed-cart-adapter.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src')

test('FE-012 buildMixedCartSnapshot re-localizes item kind, status, and unit labels when switching EN <-> AR', () => {
  const enItems = buildSampleMixedCartItems('en', 'AUH')
  const arSnapshot = buildMixedCartSnapshot('ar', 'AUH', enItems)

  assert.equal(arSnapshot.items.find((i) => i.kind === 'product')?.kindLabel, 'منتج سوق حرة')
  assert.equal(arSnapshot.items.find((i) => i.kind === 'shuttle')?.kindLabel, 'حافلة المطار إكسبريس')
  assert.equal(arSnapshot.items.find((i) => i.kind === 'lounge')?.kindLabel, 'صالة المطار')
  assert.equal(
    arSnapshot.items.find((i) => i.status === 'preview_available')?.statusLabel,
    'متوفر في المعاينة',
  )
  assert.equal(
    arSnapshot.items.find((i) => i.status === 'preview_expired')?.statusLabel,
    'منتهي في المعاينة',
  )
  assert.equal(
    arSnapshot.items.find((i) => i.status === 'preview_unavailable')?.statusLabel,
    'غير متوفر في المعاينة',
  )

  const backToEn = buildMixedCartSnapshot('en', 'AUH', arSnapshot.items)
  assert.equal(backToEn.items.find((i) => i.kind === 'product')?.kindLabel, 'Duty-Free Retail')
  assert.equal(
    backToEn.items.find((i) => i.status === 'preview_available')?.statusLabel,
    'Mock Available',
  )
})

test('FE-012 verifies keyboard focus hooks, radiogroup semantics, mobile button wrapping, and stable page key', () => {
  const buttonStyles = readFileSync(join(storefrontSrc, 'components', 'ui', 'button-styles.ts'), 'utf8')
  const appSrc = readFileSync(join(storefrontSrc, 'pages', '_app.tsx'), 'utf8')
  const checkoutSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'CheckoutPreview.tsx'), 'utf8')
  const shuttleSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'ShuttleSelectionPreview.tsx'), 'utf8')
  const cartSrc = readFileSync(join(storefrontSrc, 'components', 'storefront', 'MixedCartPreview.tsx'), 'utf8')

  assert.match(buttonStyles, /min-h-11/)
  assert.match(buttonStyles, /max-w-full/)
  assert.match(appSrc, /router\.asPath\.split\('\?'\)\[0\]/)
  assert.match(checkoutSrc, /role="radiogroup"/)
  assert.match(checkoutSrc, /tabIndex=\{isTabStop \? 0 : -1\}/)
  assert.match(checkoutSrc, /step2HeadingRef\.current\?\.focus\(\)/)
  assert.match(checkoutSrc, /confirmHeadingRef\.current\?\.focus\(\)/)
  assert.match(shuttleSrc, /summaryHeadingRef\.current\?\.focus\(\)/)
  assert.match(cartSrc, /emptyContainerRef\.current\?\.focus\(\)/)
})
