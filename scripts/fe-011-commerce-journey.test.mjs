import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src')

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
