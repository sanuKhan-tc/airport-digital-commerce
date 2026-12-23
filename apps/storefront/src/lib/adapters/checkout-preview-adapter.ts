import type { Locale } from '../../../../../packages/contracts/src/airport'
import {
  DEFAULT_MIXED_CART_TIMEOUT_MS,
  buildMixedCartSnapshot,
  buildSampleMixedCartItems,
  withMixedCartTimeout,
  type AirportSiteCode,
  type MixedCartLineItem,
  type MixedCartSnapshot,
} from './mixed-cart-adapter.ts'

export type CheckoutPreviewAdapterMode = 'mock' | 'live'
export type CheckoutPreviewPickupWindow = 'terminal_a_arrivals' | 'terminal_a_departures'

export type CheckoutPreviewErrorCode =
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'CONTRACT_PENDING'
  | 'BLOCKED_ITEMS_PRESENT'
  | 'INVALID_INPUT'
  | 'EMPTY_CART'

export type CheckoutPreviewErrorDetail = {
  code: CheckoutPreviewErrorCode
  message: string
  retryable: boolean
}

export type CheckoutPreviewInput = {
  cart: MixedCartSnapshot
  pickupWindow: CheckoutPreviewPickupWindow | ''
  acknowledgedPreviewOnly: boolean
}

export type CheckoutPreviewConfirmation = {
  mockReference: string
  airportCode: AirportSiteCode
  airportName: string
  pickupWindow: CheckoutPreviewPickupWindow
  pickupWindowLabel: string
  items: MixedCartLineItem[]
  indicativeTotalAed: number
  currency: 'AED'
  isMockData: true
  confirmationDisclaimer: string
}

export type CheckoutPreviewResult<T> =
  | {
      ok: true
      source: CheckoutPreviewAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: CheckoutPreviewAdapterMode
      isMockData: boolean
      error: CheckoutPreviewErrorDetail
    }

export type CheckoutPreviewRequestOptions = {
  timeoutMs?: number
  signal?: AbortSignal
}

export interface CheckoutPreviewAdapter {
  readonly mode: CheckoutPreviewAdapterMode
  loadInitialReview(
    locale: Locale,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<MixedCartSnapshot>>
  revalidateExpiredHolds(
    locale: Locale,
    cart: MixedCartSnapshot,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<MixedCartSnapshot>>
  removeBlockedItems(
    locale: Locale,
    cart: MixedCartSnapshot,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<MixedCartSnapshot>>
  submitMockPreview(
    locale: Locale,
    input: CheckoutPreviewInput,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<CheckoutPreviewConfirmation>>
}

export const DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS = DEFAULT_MIXED_CART_TIMEOUT_MS

const CONFIRMATION_DISCLAIMER_EN =
  'Mock confirmation preview only — no real order, payment, booking, or capacity hold has been created. Live checkout and payment orchestration require approved backend contracts.'

const CONFIRMATION_DISCLAIMER_AR =
  'تأكيد معاينة تجريبي فقط — لم يتم إنشاء أي طلب فعلي أو دفعة أو حجز أو تثبيت سعة. يتطلب الدفع والحجز المباشر اعتماد العقود الخلفية.'

export function getPickupWindowLabel(
  locale: Locale,
  windowId: CheckoutPreviewPickupWindow,
): string {
  if (windowId === 'terminal_a_departures') {
    return locale === 'ar'
      ? 'مبنى المسافرين A — مكتب المغادرة داخل المنطقة الجمركية (معاينة)'
      : 'Terminal A — Departures Airside Collection Desk (Mock)'
  }
  return locale === 'ar'
    ? 'مبنى المسافرين A — مكتب الوصول الرئيسي (معاينة)'
    : 'Terminal A — Arrivals Main Collection Desk (Mock)'
}

export function validateCheckoutPreviewInput(
  locale: Locale,
  input: CheckoutPreviewInput,
): { valid: true; pickupWindow: CheckoutPreviewPickupWindow } | { valid: false; code: CheckoutPreviewErrorCode; message: string } {
  if (input.cart.items.length === 0) {
    return {
      valid: false,
      code: 'EMPTY_CART',
      message:
        locale === 'ar'
          ? 'لا توجد عناصر نشطة في مراجعة الطلب التجريبية.'
          : 'There are no active items in your checkout preview.',
    }
  }

  if (input.cart.totals.blockedItemCount > 0) {
    return {
      valid: false,
      code: 'BLOCKED_ITEMS_PRESENT',
      message:
        locale === 'ar'
          ? 'يرجى معالجة العناصر المنتهية أو غير المتوفرة قبل المتابعة.'
          : 'Resolve or remove expired holds and unavailable items before continuing.',
    }
  }

  if (
    input.pickupWindow !== 'terminal_a_arrivals' &&
    input.pickupWindow !== 'terminal_a_departures'
  ) {
    return {
      valid: false,
      code: 'INVALID_INPUT',
      message:
        locale === 'ar'
          ? 'يرجى اختيار نقطة استلام تجريبية للمتابعة.'
          : 'Select a mock terminal collection preference before continuing.',
    }
  }

  if (!input.acknowledgedPreviewOnly) {
    return {
      valid: false,
      code: 'INVALID_INPUT',
      message:
        locale === 'ar'
          ? 'يرجى تأكيد أن هذه معاينة تجريبية بدون دفع أو حجز فعلي.'
          : 'Confirm that you understand this is a synthetic preview with no real payment or booking.',
    }
  }

  return { valid: true, pickupWindow: input.pickupWindow }
}

function classifyCheckoutError(error: unknown): CheckoutPreviewErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Checkout preview error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'CONTRACT_PENDING') return { code: 'CONTRACT_PENDING', message, retryable: false }
    if (code === 'BLOCKED_ITEMS_PRESENT') {
      return { code: 'BLOCKED_ITEMS_PRESENT', message, retryable: false }
    }
    if (code === 'INVALID_INPUT') return { code: 'INVALID_INPUT', message, retryable: false }
    if (code === 'EMPTY_CART') return { code: 'EMPTY_CART', message, retryable: false }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message: error instanceof Error ? error.message : 'Checkout preview is temporarily unavailable',
    retryable: true,
  }
}

export type MockCheckoutPreviewOptions = {
  simulatedDelayMs?: number
  simulateError?: CheckoutPreviewErrorCode
}

export class MockCheckoutPreviewAdapter implements CheckoutPreviewAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockCheckoutPreviewOptions

  constructor(options: MockCheckoutPreviewOptions = {}) {
    this.options = options
  }

  private async run<T>(
    work: () => T,
    requestOptions?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<T>> {
    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS
    try {
      const data = await withMixedCartTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated checkout preview error: ${this.options.simulateError}`),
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
      return { ok: false, source: 'mock', isMockData: true, error: classifyCheckoutError(error) }
    }
  }

  loadInitialReview(
    locale: Locale,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<MixedCartSnapshot>> {
    return this.run(
      () => buildMixedCartSnapshot(locale, 'AUH', buildSampleMixedCartItems(locale, 'AUH')),
      options,
    )
  }

  revalidateExpiredHolds(
    locale: Locale,
    cart: MixedCartSnapshot,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<MixedCartSnapshot>> {
    return this.run(() => {
      const nextItems: MixedCartLineItem[] = cart.items.map((item) => {
        if (item.status !== 'preview_expired') return item
        return {
          ...item,
          status: 'preview_available',
          statusLabel: locale === 'ar' ? 'تمت إعادة التحقق (معاينة)' : 'Revalidated (Mock)',
          statusDetail: undefined,
        }
      })
      return buildMixedCartSnapshot(locale, cart.airportCode, nextItems)
    }, options)
  }

  removeBlockedItems(
    locale: Locale,
    cart: MixedCartSnapshot,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<MixedCartSnapshot>> {
    return this.run(() => {
      const nextItems = cart.items.filter((item) => item.status === 'preview_available')
      return buildMixedCartSnapshot(locale, cart.airportCode, nextItems)
    }, options)
  }

  submitMockPreview(
    locale: Locale,
    input: CheckoutPreviewInput,
    options?: CheckoutPreviewRequestOptions,
  ): Promise<CheckoutPreviewResult<CheckoutPreviewConfirmation>> {
    return this.run(() => {
      const check = validateCheckoutPreviewInput(locale, input)
      if (!check.valid) {
        throw Object.assign(new Error(check.message), { code: check.code })
      }
      return {
        mockReference: `PREVIEW-${input.cart.airportCode}-${String(input.cart.totals.indicativeSubtotalAed).padStart(4, '0')}`,
        airportCode: input.cart.airportCode,
        airportName: input.cart.airportName,
        pickupWindow: check.pickupWindow,
        pickupWindowLabel: getPickupWindowLabel(locale, check.pickupWindow),
        items: input.cart.items,
        indicativeTotalAed: input.cart.totals.indicativeSubtotalAed,
        currency: 'AED',
        isMockData: true,
        confirmationDisclaimer:
          locale === 'ar' ? CONFIRMATION_DISCLAIMER_AR : CONFIRMATION_DISCLAIMER_EN,
      }
    }, options)
  }
}

/**
 * Live checkout backend adapter placeholder.
 * Fails closed until backend checkout, hold, and payment contracts are approved.
 */
export class PendingLiveCheckoutPreviewAdapter implements CheckoutPreviewAdapter {
  readonly mode = 'live' as const

  private failClosed<T>(): Promise<CheckoutPreviewResult<T>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'CONTRACT_PENDING',
        message:
          'Live checkout, capacity holds, and payment orchestration are pending approved backend contracts.',
        retryable: false,
      },
    })
  }

  loadInitialReview(): Promise<CheckoutPreviewResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  revalidateExpiredHolds(): Promise<CheckoutPreviewResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  removeBlockedItems(): Promise<CheckoutPreviewResult<MixedCartSnapshot>> {
    return this.failClosed()
  }

  submitMockPreview(): Promise<CheckoutPreviewResult<CheckoutPreviewConfirmation>> {
    return this.failClosed()
  }
}

export function resolveCheckoutPreviewAdapterMode(envValue?: string): CheckoutPreviewAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createCheckoutPreviewAdapter(
  mode: CheckoutPreviewAdapterMode = resolveCheckoutPreviewAdapterMode(
    process.env.CHECKOUT_PREVIEW_ADAPTER_MODE,
  ),
  mockOptions?: MockCheckoutPreviewOptions,
): CheckoutPreviewAdapter {
  if (mode === 'live') {
    return new PendingLiveCheckoutPreviewAdapter()
  }
  return new MockCheckoutPreviewAdapter(mockOptions)
}

export function getCheckoutPreviewAdapter(): CheckoutPreviewAdapter {
  return createCheckoutPreviewAdapter()
}
