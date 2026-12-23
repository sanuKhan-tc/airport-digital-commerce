import type { Locale } from '../../../../../packages/contracts/src/airport'

export type AirportSiteCode = 'AUH' | 'AAN'
export type MixedCartLineKind = 'product' | 'shuttle' | 'lounge'
export type MixedCartItemStatus = 'preview_available' | 'preview_unavailable' | 'preview_expired'
export type MixedCartAdapterMode = 'mock' | 'live'

export type MixedCartErrorCode =
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'CONTRACT_PENDING'
  | 'INVALID_QUANTITY'
  | 'AIRPORT_MISMATCH'
  | 'ITEM_NOT_FOUND'

export type MixedCartErrorDetail = {
  code: MixedCartErrorCode
  message: string
  retryable: boolean
}

export type MixedCartLineItem = {
  id: string
  kind: MixedCartLineKind
  kindLabel: string
  airportCode: AirportSiteCode
  title: string
  subtitle: string
  href: string
  unitPriceAed: number
  currency: 'AED'
  quantity: number
  minQuantity: number
  maxQuantity: number
  unitLabel: string
  status: MixedCartItemStatus
  statusLabel: string
  statusDetail?: string
  fulfillmentNote: string
}

export type MixedCartTotals = {
  activeItemCount: number
  activeQuantityTotal: number
  blockedItemCount: number
  indicativeSubtotalAed: number
  productSubtotalAed: number
  shuttleSubtotalAed: number
  loungeSubtotalAed: number
  currency: 'AED'
}

export type MixedCartSnapshot = {
  airportCode: AirportSiteCode
  airportName: string
  locale: Locale
  isMockData: boolean
  items: MixedCartLineItem[]
  totals: MixedCartTotals
  disclaimer: string
}

export type MixedCartResult<T> =
  | {
      ok: true
      source: MixedCartAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: MixedCartAdapterMode
      isMockData: boolean
      error: MixedCartErrorDetail
    }

export type MixedCartRequestOptions = {
  timeoutMs?: number
  signal?: AbortSignal
}

export interface MixedCartPreviewAdapter {
  readonly mode: MixedCartAdapterMode
  loadPreviewCart(
    locale: Locale,
    airportCode?: AirportSiteCode,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>>
  updateItemQuantity(
    locale: Locale,
    cart: MixedCartSnapshot,
    itemId: string,
    nextQuantity: number,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>>
  removeItem(
    locale: Locale,
    cart: MixedCartSnapshot,
    itemId: string,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>>
  removeBlockedItems(
    locale: Locale,
    cart: MixedCartSnapshot,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>>
  switchAirportContext(
    locale: Locale,
    nextAirportCode: AirportSiteCode,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>>
  addPreviewItem(
    locale: Locale,
    cart: MixedCartSnapshot,
    candidate: MixedCartLineItem,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>>
}

export const DEFAULT_MIXED_CART_TIMEOUT_MS = 8000

export function buildProductCartLineId(productSlug: string): string {
  return `cart-prod:${productSlug.trim().toLowerCase()}`
}

export function buildShuttleCartLineId(
  routeSlug: string,
  direction: string,
  departureId: string,
): string {
  return `cart-shuttle:${routeSlug.trim().toLowerCase()}:${direction.trim().toLowerCase()}:${departureId.trim().toLowerCase()}`
}

export function buildLoungeCartLineId(
  loungeSlug: string,
  visitDate: string,
  optionId: string,
): string {
  return `cart-lounge:${loungeSlug.trim().toLowerCase()}:${visitDate.trim()}:${optionId.trim().toLowerCase()}`
}

const DISCLAIMER_EN =
  'Synthetic mixed cart preview kept in page memory only. Indicative totals exclude unavailable or expired preview items. No real checkout, capacity hold, payment, or passenger PII is processed; live cart orchestration is pending WP-005.'

const DISCLAIMER_AR =
  'معاينة تجريبية لسلة مختلطة محفوظة في ذاكرة الصفحة فقط. تستبعد الإجماليات الاسترشادية العناصر غير المتوفرة أو المنتهية صلاحيتها. لا يوجد دفع أو حجز فعلي أو بيانات شخصية للمسافرين؛ التكامل المباشر بانتظار اعتماد WP-005.'

export function getAirportDisplayName(locale: Locale, airportCode: AirportSiteCode): string {
  if (airportCode === 'AAN') {
    return locale === 'ar'
      ? 'مطار العين الدولي (AAN — معاينة موقع فرعي منفصل)'
      : 'Al Ain International Airport (AAN — Separate Child Site Preview)'
  }
  return locale === 'ar'
    ? 'مطار زايد الدولي (AUH — مبنى المسافرين A)'
    : 'Zayed International Airport (AUH — Terminal A)'
}

export function computeMixedCartTotals(items: MixedCartLineItem[]): MixedCartTotals {
  let activeItemCount = 0
  let activeQuantityTotal = 0
  let blockedItemCount = 0
  let productSubtotalAed = 0
  let shuttleSubtotalAed = 0
  let loungeSubtotalAed = 0

  for (const item of items) {
    if (item.status !== 'preview_available') {
      blockedItemCount += 1
      continue
    }
    activeItemCount += 1
    activeQuantityTotal += item.quantity
    const lineTotal = item.unitPriceAed * item.quantity
    if (item.kind === 'product') productSubtotalAed += lineTotal
    else if (item.kind === 'shuttle') shuttleSubtotalAed += lineTotal
    else if (item.kind === 'lounge') loungeSubtotalAed += lineTotal
  }

  return {
    activeItemCount,
    activeQuantityTotal,
    blockedItemCount,
    indicativeSubtotalAed: productSubtotalAed + shuttleSubtotalAed + loungeSubtotalAed,
    productSubtotalAed,
    shuttleSubtotalAed,
    loungeSubtotalAed,
    currency: 'AED',
  }
}

export function buildSampleMixedCartItems(
  locale: Locale,
  airportCode: AirportSiteCode = 'AUH',
): MixedCartLineItem[] {
  // Single-airport isolation: switching to a separate child-site preview starts an empty cart.
  if (airportCode !== 'AUH') {
    return []
  }

  if (locale === 'ar') {
    return [
      {
        id: 'cart-prod-montblanc',
        kind: 'product',
        kindLabel: 'منتج سوق حرة',
        airportCode: 'AUH',
        title: 'مونت بلانك ستار عود أو دو بارفان 100 مل',
        subtitle: 'SKU: AUH-FRG-001 · عطور',
        href: '/shopping/product/montblanc-star-oud',
        unitPriceAed: 420,
        currency: 'AED',
        quantity: 1,
        minQuantity: 1,
        maxQuantity: 10,
        unitLabel: 'قطعة',
        status: 'preview_available',
        statusLabel: 'متوفر في المعاينة',
        fulfillmentNote: 'استلام من مبنى المسافرين A (معاينة)',
      },
      {
        id: 'cart-shuttle-city',
        kind: 'shuttle',
        kindLabel: 'حافلة المطار إكسبريس',
        airportCode: 'AUH',
        title: 'مبنى المسافرين A ← وسط مدينة أبوظبي',
        subtitle: 'من مبنى المسافرين A · موعد تجريبي 08:45 · موقف 3',
        href: '/services/shuttle/auh-abu-dhabi-city',
        unitPriceAed: 20,
        currency: 'AED',
        quantity: 2,
        minQuantity: 1,
        maxQuantity: 6,
        unitLabel: 'مسافر',
        status: 'preview_available',
        statusLabel: 'متوفر في المعاينة',
        fulfillmentNote: 'صالة الوصول مبنى A — موقف 3 (معاينة)',
      },
      {
        id: 'cart-lounge-pearl',
        kind: 'lounge',
        kindLabel: 'صالة المطار',
        airportCode: 'AUH',
        title: 'صالة اللؤلؤة — مبنى المسافرين A',
        subtitle: 'دخول تجريبي لمدة 3 ساعات · الممر B',
        href: '/services/lounges/pearl-lounge-terminal-a',
        unitPriceAed: 260,
        currency: 'AED',
        quantity: 2,
        minQuantity: 1,
        maxQuantity: 6,
        unitLabel: 'ضيف',
        status: 'preview_expired',
        statusLabel: 'منتهي في المعاينة',
        statusDetail:
          'انتهت صلاحية نافذة المعاينة الاسترشادية لهذه الصالة. قم بالإزالة أو إعادة الاختيار من صفحة الصالات.',
        fulfillmentNote: 'صالة المغادرة — الممر B (معاينة)',
      },
      {
        id: 'cart-prod-dior',
        kind: 'product',
        kindLabel: 'منتج سوق حرة',
        airportCode: 'AUH',
        title: 'ديور سوفاج أو دو بارفان 60 مل',
        subtitle: 'SKU: AUH-FRG-002 · عطور',
        href: '/shopping/product/dior-sauvage-60',
        unitPriceAed: 495,
        currency: 'AED',
        quantity: 1,
        minQuantity: 1,
        maxQuantity: 10,
        unitLabel: 'قطعة',
        status: 'preview_unavailable',
        statusLabel: 'غير متوفر في المعاينة',
        statusDetail: 'هذا المنتج معروض كغير متوفر مؤقتاً في المعاينة التجريبية ولا يُحتسب في الإجمالي.',
        fulfillmentNote: 'استلام من مبنى المسافرين A (معاينة)',
      },
    ]
  }

  return [
    {
      id: 'cart-prod-montblanc',
      kind: 'product',
      kindLabel: 'Duty-Free Retail',
      airportCode: 'AUH',
      title: 'Montblanc Star Oud Eau de Parfum 100ml',
      subtitle: 'SKU: AUH-FRG-001 · Fragrance',
      href: '/shopping/product/montblanc-star-oud',
      unitPriceAed: 420,
      currency: 'AED',
      quantity: 1,
      minQuantity: 1,
      maxQuantity: 10,
      unitLabel: 'item',
      status: 'preview_available',
      statusLabel: 'Mock Available',
      fulfillmentNote: 'Terminal A Click & Collect (mock)',
    },
    {
      id: 'cart-shuttle-city',
      kind: 'shuttle',
      kindLabel: 'Airport Shuttle',
      airportCode: 'AUH',
      title: 'Terminal A → Abu Dhabi City Centre',
      subtitle: 'From Terminal A · Mock departure 08:45 · Bay 3',
      href: '/services/shuttle/auh-abu-dhabi-city',
      unitPriceAed: 20,
      currency: 'AED',
      quantity: 2,
      minQuantity: 1,
      maxQuantity: 6,
      unitLabel: 'passenger',
      status: 'preview_available',
      statusLabel: 'Mock Available',
      fulfillmentNote: 'Terminal A Arrivals — Bay 3 (mock)',
    },
    {
      id: 'cart-lounge-pearl',
      kind: 'lounge',
      kindLabel: 'Airport Lounge',
      airportCode: 'AUH',
      title: 'Pearl Lounge — Terminal A',
      subtitle: '3-Hour Standard Access Preview · Concourse B',
      href: '/services/lounges/pearl-lounge-terminal-a',
      unitPriceAed: 260,
      currency: 'AED',
      quantity: 2,
      minQuantity: 1,
      maxQuantity: 6,
      unitLabel: 'guest',
      status: 'preview_expired',
      statusLabel: 'Expired in Preview',
      statusDetail:
        'This synthetic lounge preview slot has expired. Remove it or pick a new window from Lounge Discovery.',
      fulfillmentNote: 'Departures Airside — Concourse B (mock)',
    },
    {
      id: 'cart-prod-dior',
      kind: 'product',
      kindLabel: 'Duty-Free Retail',
      airportCode: 'AUH',
      title: 'Dior Sauvage Eau de Parfum 60ml',
      subtitle: 'SKU: AUH-FRG-002 · Fragrance',
      href: '/shopping/product/dior-sauvage-60',
      unitPriceAed: 495,
      currency: 'AED',
      quantity: 1,
      minQuantity: 1,
      maxQuantity: 10,
      unitLabel: 'item',
      status: 'preview_unavailable',
      statusLabel: 'Unavailable in Preview',
      statusDetail:
        'Temporarily unavailable in the synthetic preview dataset and excluded from the indicative total.',
      fulfillmentNote: 'Terminal A Click & Collect (mock)',
    },
  ]
}

export function getLocalizedCartKindLabel(locale: Locale, kind: MixedCartLineKind): string {
  if (kind === 'product') return locale === 'ar' ? 'منتج سوق حرة' : 'Duty-Free Retail'
  if (kind === 'shuttle') return locale === 'ar' ? 'حافلة المطار إكسبريس' : 'Airport Shuttle'
  return locale === 'ar' ? 'صالة المطار' : 'Airport Lounge'
}

export function getLocalizedCartStatusLabel(
  locale: Locale,
  status: MixedCartItemStatus,
): string {
  if (status === 'preview_available') return locale === 'ar' ? 'متوفر في المعاينة' : 'Mock Available'
  if (status === 'preview_expired') return locale === 'ar' ? 'منتهي في المعاينة' : 'Expired in Preview'
  return locale === 'ar' ? 'غير متوفر في المعاينة' : 'Unavailable in Preview'
}

export function getLocalizedCartUnitLabel(locale: Locale, kind: MixedCartLineKind): string {
  if (kind === 'product') return locale === 'ar' ? 'قطعة' : 'item'
  if (kind === 'shuttle') return locale === 'ar' ? 'مسافر' : 'passenger'
  return locale === 'ar' ? 'ضيف' : 'guest'
}

export function buildMixedCartSnapshot(
  locale: Locale,
  airportCode: AirportSiteCode,
  items: MixedCartLineItem[],
): MixedCartSnapshot {
  const scopedItems = items
    .filter((item) => item.airportCode === airportCode)
    .map((item) => ({
      ...item,
      kindLabel: getLocalizedCartKindLabel(locale, item.kind),
      statusLabel: getLocalizedCartStatusLabel(locale, item.status),
      unitLabel: getLocalizedCartUnitLabel(locale, item.kind),
    }))
  return {
    airportCode,
    airportName: getAirportDisplayName(locale, airportCode),
    locale,
    isMockData: true,
    items: scopedItems,
    totals: computeMixedCartTotals(scopedItems),
    disclaimer: locale === 'ar' ? DISCLAIMER_AR : DISCLAIMER_EN,
  }
}

export function validateMixedCartQuantity(
  item: Pick<MixedCartLineItem, 'minQuantity' | 'maxQuantity'>,
  quantity: unknown,
  locale: Locale = 'en',
): { valid: true; value: number } | { valid: false; message: string } {
  const numeric = typeof quantity === 'number' ? quantity : Number(quantity)
  if (
    !Number.isFinite(numeric) ||
    !Number.isInteger(numeric) ||
    numeric < item.minQuantity ||
    numeric > item.maxQuantity
  ) {
    return {
      valid: false,
      message:
        locale === 'ar'
          ? `يرجى إدخال كمية صحيحة بين ${item.minQuantity} و ${item.maxQuantity}.`
          : `Enter a whole quantity between ${item.minQuantity} and ${item.maxQuantity}.`,
    }
  }
  return { valid: true, value: numeric }
}

export async function withMixedCartTimeout<T>(
  work: () => Promise<T>,
  timeoutMs = DEFAULT_MIXED_CART_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw Object.assign(new Error('Mixed cart request aborted'), { code: 'UNAVAILABLE' as const })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            Object.assign(new Error(`Mixed cart request timed out after ${timeoutMs}ms`), {
              code: 'TIMEOUT' as const,
            }),
          )
        }, timeoutMs)

        if (signal) {
          onAbort = () => {
            reject(
              Object.assign(new Error('Mixed cart request aborted'), {
                code: 'UNAVAILABLE' as const,
              }),
            )
          }
          signal.addEventListener('abort', onAbort, { once: true })
        }
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
    if (onAbort) signal?.removeEventListener('abort', onAbort)
  }
}

function classifyMixedCartError(error: unknown): MixedCartErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Mixed cart preview error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'CONTRACT_PENDING') return { code: 'CONTRACT_PENDING', message, retryable: false }
    if (code === 'INVALID_QUANTITY') return { code: 'INVALID_QUANTITY', message, retryable: false }
    if (code === 'AIRPORT_MISMATCH') return { code: 'AIRPORT_MISMATCH', message, retryable: false }
    if (code === 'ITEM_NOT_FOUND') return { code: 'ITEM_NOT_FOUND', message, retryable: false }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message: error instanceof Error ? error.message : 'Mixed cart preview is temporarily unavailable',
    retryable: true,
  }
}

export type MockMixedCartAdapterOptions = {
  simulatedDelayMs?: number
  simulateError?: MixedCartErrorCode
}

export class MockMixedCartPreviewAdapter implements MixedCartPreviewAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockMixedCartAdapterOptions

  constructor(options: MockMixedCartAdapterOptions = {}) {
    this.options = options
  }

  private async run<T>(
    work: () => T,
    requestOptions?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<T>> {
    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_MIXED_CART_TIMEOUT_MS
    try {
      const data = await withMixedCartTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated mixed cart error: ${this.options.simulateError}`),
              { code: this.options.simulateError },
            )
          }
          return work()
        },
        timeoutMs,
        requestOptions?.signal,
      )
      return { ok: true, source: 'mock', isMockData: true, data }
    } catch (error) {
      return { ok: false, source: 'mock', isMockData: true, error: classifyMixedCartError(error) }
    }
  }

  loadPreviewCart(
    locale: Locale,
    airportCode: AirportSiteCode = 'AUH',
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.run(
      () => buildMixedCartSnapshot(locale, airportCode, buildSampleMixedCartItems(locale, airportCode)),
      options,
    )
  }

  updateItemQuantity(
    locale: Locale,
    cart: MixedCartSnapshot,
    itemId: string,
    nextQuantity: number,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.run(() => {
      const target = cart.items.find((item) => item.id === itemId)
      if (!target) {
        throw Object.assign(
          new Error(locale === 'ar' ? 'العنصر غير موجود في السلة.' : 'Cart item not found.'),
          { code: 'ITEM_NOT_FOUND' as const },
        )
      }
      if (target.status !== 'preview_available') {
        throw Object.assign(
          new Error(
            locale === 'ar'
              ? 'لا يمكن تعديل كمية عنصر غير متوفر أو منتهي الصلاحية.'
              : 'Cannot update quantity for an unavailable or expired preview item.',
          ),
          { code: 'INVALID_QUANTITY' as const },
        )
      }
      const check = validateMixedCartQuantity(target, nextQuantity, locale)
      if (!check.valid) {
        throw Object.assign(new Error(check.message), { code: 'INVALID_QUANTITY' as const })
      }
      const nextItems = cart.items.map((item) =>
        item.id === itemId ? { ...item, quantity: check.value } : item,
      )
      return buildMixedCartSnapshot(locale, cart.airportCode, nextItems)
    }, options)
  }

  removeItem(
    locale: Locale,
    cart: MixedCartSnapshot,
    itemId: string,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.run(() => {
      const nextItems = cart.items.filter((item) => item.id !== itemId)
      return buildMixedCartSnapshot(locale, cart.airportCode, nextItems)
    }, options)
  }

  removeBlockedItems(
    locale: Locale,
    cart: MixedCartSnapshot,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.run(() => {
      const nextItems = cart.items.filter((item) => item.status === 'preview_available')
      return buildMixedCartSnapshot(locale, cart.airportCode, nextItems)
    }, options)
  }

  switchAirportContext(
    locale: Locale,
    nextAirportCode: AirportSiteCode,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.run(
      () => buildMixedCartSnapshot(locale, nextAirportCode, []),
      options,
    )
  }

  addPreviewItem(
    locale: Locale,
    cart: MixedCartSnapshot,
    candidate: MixedCartLineItem,
    options?: MixedCartRequestOptions,
  ): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.run(() => {
      if (candidate.airportCode !== cart.airportCode) {
        throw Object.assign(
          new Error(
            locale === 'ar'
              ? 'لا يمكن خلط عناصر من مطارات مختلفة داخل نفس السلة.'
              : 'Cross-airport items are blocked. Each airport child site owns an isolated cart session.',
          ),
          { code: 'AIRPORT_MISMATCH' as const },
        )
      }
      const check = validateMixedCartQuantity(candidate, candidate.quantity, locale)
      if (!check.valid) {
        throw Object.assign(new Error(check.message), { code: 'INVALID_QUANTITY' as const })
      }
      const existing = cart.items.find((item) => item.id === candidate.id)
      const nextItems = existing
        ? cart.items.map((item) =>
            item.id === candidate.id
              ? { ...item, quantity: Math.min(item.maxQuantity, item.quantity + check.value) }
              : item,
          )
        : [...cart.items, { ...candidate, quantity: check.value }]
      return buildMixedCartSnapshot(locale, cart.airportCode, nextItems)
    }, options)
  }
}

/**
 * Live mixed-cart backend adapter placeholder.
 * Fails closed until WP-005 backend mixed-cart orchestration contracts are approved.
 */
export class PendingLiveMixedCartAdapter implements MixedCartPreviewAdapter {
  readonly mode = 'live' as const

  private failClosed<T>(): Promise<MixedCartResult<T>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'CONTRACT_PENDING',
        message:
          'Live mixed cart and checkout orchestration are pending approved WP-005 backend contracts.',
        retryable: false,
      },
    })
  }

  loadPreviewCart(): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  updateItemQuantity(): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  removeItem(): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  removeBlockedItems(): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  switchAirportContext(): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  addPreviewItem(): Promise<MixedCartResult<MixedCartSnapshot>> {
    return this.failClosed()
  }
}

export function resolveMixedCartAdapterMode(envValue?: string): MixedCartAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createMixedCartPreviewAdapter(
  mode: MixedCartAdapterMode = resolveMixedCartAdapterMode(process.env.MIXED_CART_ADAPTER_MODE),
  mockOptions?: MockMixedCartAdapterOptions,
): MixedCartPreviewAdapter {
  if (mode === 'live') {
    return new PendingLiveMixedCartAdapter()
  }
  return new MockMixedCartPreviewAdapter(mockOptions)
}

export function getMixedCartPreviewAdapter(): MixedCartPreviewAdapter {
  return createMixedCartPreviewAdapter()
}
