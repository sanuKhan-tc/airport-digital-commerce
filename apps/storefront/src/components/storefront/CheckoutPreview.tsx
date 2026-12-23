import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { ArrowRightIcon, DirhamIcon, MapPinIcon } from '@/components/icons'
import { Button, LinkButton } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS,
  createCheckoutPreviewAdapter,
  getPickupWindowLabel,
  validateCheckoutPreviewInput,
  type CheckoutPreviewAdapter,
  type CheckoutPreviewConfirmation,
  type CheckoutPreviewErrorDetail,
  type CheckoutPreviewPickupWindow,
  type MockCheckoutPreviewOptions,
} from '@/lib/adapters/checkout-preview-adapter'
import type { MixedCartSnapshot } from '@/lib/adapters/mixed-cart-adapter'
import { cn } from '@/lib/cn'
import { usePreviewCart } from '@/lib/context/PreviewCartContext'
import type { Locale } from '../../../../../packages/contracts/src/airport'
import styles from './CheckoutPreview.module.scss'

type CheckoutStep = 1 | 2 | 3

type CheckoutPreviewProps = {
  locale: Locale
  initialCart: MixedCartSnapshot | null
  initialError: CheckoutPreviewErrorDetail | null
  isMockData: boolean
  adapter?: CheckoutPreviewAdapter
}

export function CheckoutPreview({
  locale,
  initialCart,
  initialError,
  isMockData,
  adapter: providedAdapter,
}: CheckoutPreviewProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'
  const ackCheckboxId = useId()
  const { hasUserSelections, getCartSnapshot, setConnectedCart, resetSession } = usePreviewCart()

  const resolvedInitialCart = hasUserSelections ? getCartSnapshot(locale) : initialCart

  // Page-memory-only checkout preview state (no browser storage, cookies, payment details, or PII)
  const [step, setStep] = useState<CheckoutStep>(1)
  const [cart, setCart] = useState<MixedCartSnapshot | null>(resolvedInitialCart)
  const [pickupWindow, setPickupWindow] = useState<CheckoutPreviewPickupWindow | ''>('')
  const [acknowledged, setAcknowledged] = useState<boolean>(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [adapterError, setAdapterError] = useState<CheckoutPreviewErrorDetail | null>(initialError)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState<boolean>(false)
  const [confirmation, setConfirmation] = useState<CheckoutPreviewConfirmation | null>(null)
  const [simRetryConsumed, setSimRetryConsumed] = useState<boolean>(false)

  const abortRef = useRef<AbortController | null>(null)
  const step1HeadingRef = useRef<HTMLHeadingElement | null>(null)
  const step2HeadingRef = useRef<HTMLHeadingElement | null>(null)
  const confirmHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const validationRef = useRef<HTMLDivElement | null>(null)
  const hasInteractedStepRef = useRef<boolean>(false)

  useEffect(() => {
    if (!hasInteractedStepRef.current) return
    if (step === 1) step1HeadingRef.current?.focus()
    else if (step === 2) step2HeadingRef.current?.focus()
    else if (step === 3) confirmHeadingRef.current?.focus()
  }, [step])

  useEffect(() => {
    if (validationError) {
      validationRef.current?.focus()
    }
  }, [validationError])

  useEffect(() => {
    const nextCart = hasUserSelections ? getCartSnapshot(locale) : initialCart
    setStep(1)
    setCart(nextCart)
    setPickupWindow('')
    setAcknowledged(false)
    setValidationError(null)
    setAdapterError(initialError)
    setStatusMessage(null)
    setConfirmation(null)
    setSimRetryConsumed(false)
  }, [getCartSnapshot, hasUserSelections, initialCart, initialError, locale])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const getActiveAdapter = useCallback(
    (bypassSimulation = false): CheckoutPreviewAdapter => {
      if (providedAdapter) return providedAdapter
      if (!isMockData) return createCheckoutPreviewAdapter('live')

      const simParam =
        !bypassSimulation && !simRetryConsumed && typeof router.query.previewSim === 'string'
          ? router.query.previewSim.trim().toLowerCase()
          : ''

      const mockOptions: MockCheckoutPreviewOptions = {}
      if (simParam === 'timeout') {
        mockOptions.simulateError = 'TIMEOUT'
        mockOptions.simulatedDelayMs = 40
      } else if (simParam === 'unavailable') {
        mockOptions.simulateError = 'UNAVAILABLE'
        mockOptions.simulatedDelayMs = 40
      }
      return createCheckoutPreviewAdapter('mock', mockOptions)
    },
    [isMockData, providedAdapter, router.query.previewSim, simRetryConsumed],
  )

  const formatAed = (amount: number) => amount.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')

  const handleRevalidateExpiredHolds = async () => {
    if (!cart) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setBusy(true)
    setValidationError(null)
    setAdapterError(null)

    const result = await getActiveAdapter().revalidateExpiredHolds(locale, cart, {
      timeoutMs: DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS,
      signal: controller.signal,
    })
    if (controller.signal.aborted) return
    setBusy(false)

    if (!result.ok) {
      setAdapterError(result.error)
      return
    }
    setCart(result.data)
    if (hasUserSelections) setConnectedCart(result.data)
    setStatusMessage(
      isArabic
        ? 'تمت إعادة التحقق من الحجز التجريبي المنتهي. يرجى إزالة أي عناصر غير متوفرة للمتابعة.'
        : 'Revalidated expired mock hold slot. Remove any remaining unavailable items to continue.',
    )
  }

  const handleRemoveBlockedItems = async () => {
    if (!cart) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setBusy(true)
    setValidationError(null)
    setAdapterError(null)

    const result = await getActiveAdapter().removeBlockedItems(locale, cart, {
      timeoutMs: DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS,
      signal: controller.signal,
    })
    if (controller.signal.aborted) return
    setBusy(false)

    if (!result.ok) {
      setAdapterError(result.error)
      return
    }
    setCart(result.data)
    if (hasUserSelections) setConnectedCart(result.data)
    setStatusMessage(
      isArabic
        ? 'تمت إزالة العناصر غير المتوفرة أو المنتهية. يمكنك المتابعة إلى الخطوة التالية.'
        : 'Removed unavailable and expired preview items. You can now continue to step 2.',
    )
  }

  const handleContinueToPreferences = () => {
    setAdapterError(null)
    if (!cart || cart.items.length === 0) {
      setValidationError(
        isArabic
          ? 'لا توجد عناصر نشطة في مراجعة الطلب.'
          : 'There are no active items in the order review.',
      )
      return
    }
    if (cart.totals.blockedItemCount > 0) {
      setValidationError(
        isArabic
          ? 'لا يمكن المتابعة مع وجود عناصر منتهية أو غير متوفرة. استخدم أزرار الاستعادة أعلاه أولاً.'
          : 'Cannot continue while expired holds or unavailable items remain. Use the recovery actions above first.',
      )
      return
    }
    setValidationError(null)
    setStatusMessage(null)
    hasInteractedStepRef.current = true
    setStep(2)
  }

  const handleSubmitPreview = async (bypassSimulation = false) => {
    if (!cart) return
    if (bypassSimulation) setSimRetryConsumed(true)
    setAdapterError(null)

    const check = validateCheckoutPreviewInput(locale, {
      cart,
      pickupWindow,
      acknowledgedPreviewOnly: acknowledged,
    })
    if (!check.valid) {
      setValidationError(check.message)
      return
    }

    setValidationError(null)
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)

    const result = await getActiveAdapter(bypassSimulation).submitMockPreview(
      locale,
      {
        cart,
        pickupWindow: check.pickupWindow,
        acknowledgedPreviewOnly: acknowledged,
      },
      {
        timeoutMs: DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS,
        signal: controller.signal,
      },
    )
    if (controller.signal.aborted) return
    setBusy(false)

    if (!result.ok) {
      setAdapterError(result.error)
      return
    }

    setConfirmation(result.data)
    hasInteractedStepRef.current = true
    setStep(3)
    setStatusMessage(
      isArabic
        ? `تم إنشاء شاشة التأكيد التجريبية بالمرجع ${result.data.mockReference}.`
        : `Generated mock confirmation preview ${result.data.mockReference}.`,
    )
  }

  const handleRestartPreview = async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setValidationError(null)
    setAdapterError(null)
    setSimRetryConsumed(true)

    const result = await getActiveAdapter(true).loadInitialReview(locale, {
      timeoutMs: DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS,
      signal: controller.signal,
    })
    if (controller.signal.aborted) return
    setBusy(false)

    if (!result.ok) {
      setAdapterError(result.error)
      return
    }
    resetSession()
    setCart(result.data)
    setPickupWindow('')
    setAcknowledged(false)
    setConfirmation(null)
    setStep(1)
    setStatusMessage(
      isArabic ? 'تمت إعادة تشغيل معاينة الدفع التجريبية.' : 'Restarted synthetic checkout preview.',
    )
  }

  const hasExpiredHold = Boolean(cart?.items.some((item) => item.status === 'preview_expired'))

  const stepLabels: { id: CheckoutStep; label: string }[] = [
    { id: 1, label: isArabic ? 'مراجعة الطلب والاستعادة' : 'Order Review & Recovery' },
    { id: 2, label: isArabic ? 'تفضيلات الاستلام والتأكيد' : 'Collection & Acknowledgement' },
    { id: 3, label: isArabic ? 'شاشة التأكيد التجريبية' : 'Mock Confirmation' },
  ]

  return (
    <div className="space-y-6" aria-busy={busy}>
      {/* Stepper */}
      <nav aria-label={isArabic ? 'خطوات معاينة الدفع' : 'Checkout preview steps'}>
        <ol className={styles.stepper}>
          {stepLabels.map((item) => {
            const isCurrent = step === item.id
            const isDone = step > item.id
            return (
              <li
                key={item.id}
                aria-current={isCurrent ? 'step' : undefined}
                data-checkout-step={item.id}
                className={cn(
                  styles.stepItem,
                  isCurrent && styles.stepItemActive,
                  isDone && styles.stepItemDone,
                )}
              >
                <span className={styles.stepNum} aria-hidden>
                  {isDone ? '✓' : item.id}
                </span>
                <span>{item.label}</span>
              </li>
            )
          })}
        </ol>
      </nav>

      {/* Live status announcement */}
      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="checkout-status"
          className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs font-medium text-brand-900"
        >
          {statusMessage}
        </div>
      ) : null}

      {/* Adapter error / timeout recovery */}
      {adapterError ? (
        <div role="alert" aria-live="assertive" data-testid="checkout-error">
          <StatePanel
            variant="error"
            title={
              adapterError.code === 'TIMEOUT'
                ? isArabic
                  ? 'انتهت مهلة معاينة الدفع'
                  : 'Checkout preview request timed out'
                : isArabic
                  ? 'تعذر إتمام معاينة الدفع'
                  : 'Checkout preview temporarily unavailable'
            }
            description={adapterError.message}
          />
          {adapterError.retryable ? (
            <div className="mt-3">
              <Button
                type="button"
                variant="primary"
                disabled={busy}
                onClick={() =>
                  step === 2 ? void handleSubmitPreview(true) : void handleRestartPreview()
                }
              >
                {isArabic ? 'إعادة المحاولة' : 'Retry preview'}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Validation alert */}
      {validationError ? (
        <div
          ref={validationRef}
          tabIndex={-1}
          role="alert"
          data-testid="checkout-validation-error"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 focus:outline-2 focus:outline-offset-2 focus:outline-red-700"
        >
          {validationError}
        </div>
      ) : null}

      {/* Step 3: Mock Confirmation Screen */}
      {step === 3 && confirmation ? (
        <section
          aria-labelledby="checkout-confirm-heading"
          data-testid="checkout-mock-confirmation"
          className="space-y-6"
        >
          <div className={styles.confirmationBanner}>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
              {isArabic ? 'شاشة تأكيد تجريبية — ليست حجزاً فعلياً' : 'Mock Confirmation Preview — Not a Real Booking'}
            </p>
            <h2
              ref={confirmHeadingRef}
              tabIndex={-1}
              id="checkout-confirm-heading"
              className="fs-h3 font-medium mt-1 text-emerald-950 focus:outline-2 focus:outline-offset-2 focus:outline-brand-700"
            >
              {isArabic ? 'اكتملت معاينة الدفع بنجاح' : 'Synthetic Checkout Preview Complete'}
            </h2>
            <p className="mt-2 text-sm text-emerald-950">
              {isArabic ? 'المرجع التجريبي:' : 'Mock preview reference:'}{' '}
              <strong data-testid="checkout-mock-reference">{confirmation.mockReference}</strong>
            </p>
          </div>

          <div className={styles.panel}>
            <dl className="divide-y divide-line-200 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-600">{isArabic ? 'المطار' : 'Airport Scope'}</dt>
                <dd className="font-semibold text-ink-900">{confirmation.airportName}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-600">{isArabic ? 'تفضيل الاستلام' : 'Collection Preference'}</dt>
                <dd className="font-semibold text-ink-900">{confirmation.pickupWindowLabel}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-600">{isArabic ? 'عدد العناصر النشطة' : 'Active Preview Items'}</dt>
                <dd className="font-semibold text-ink-900">{confirmation.items.length}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-ink-900">
                  {isArabic ? 'الإجمالي الاسترشادي (تجريبي)' : 'Indicative Total (Mock)'}
                </dt>
                <dd className="inline-flex items-baseline gap-1 text-xl font-bold text-brand-800">
                  <DirhamIcon size={16} aria-hidden />
                  <span>{formatAed(confirmation.indicativeTotalAed)}</span>
                </dd>
              </div>
            </dl>

            <p
              role="note"
              className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-3.5 text-xs leading-relaxed text-brand-900"
            >
              {confirmation.confirmationDisclaimer}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Button type="button" variant="primary" disabled={busy} onClick={() => void handleRestartPreview()}>
                {isArabic ? 'بدء معاينة جديدة' : 'Start new preview'}
              </Button>
              <LinkButton
                href="/cart"
                variant="outline"
                icon={<ArrowRightIcon size={15} className={cn(isArabic && 'rotate-180')} />}
              >
                {isArabic ? 'العودة إلى معاينة السلة' : 'Back to Mixed Cart'}
              </LinkButton>
            </div>
          </div>
        </section>
      ) : !cart || cart.items.length === 0 ? (
        <div data-testid="checkout-empty-cart" className="space-y-4">
          <StatePanel
            variant="empty"
            title={
              isArabic
                ? 'سلة المعاينة فارغة — لا توجد عناصر لإتمام الطلب'
                : 'Your preview cart is empty'
            }
            description={
              isArabic
                ? 'أضف منتجات أو حافلة مطار أو صالة من صفحات المعاينة، أو عد إلى السلة لاستعادة العينة.'
                : 'Add duty-free products, shuttle routes, or lounges from the preview pages, or return to the mixed cart to restore sample items.'
            }
          />
          <div className="flex flex-wrap items-center justify-center gap-3">
            <LinkButton href="/cart" variant="primary">
              {isArabic ? 'العودة إلى معاينة السلة' : 'Back to Mixed Cart'}
            </LinkButton>
            <LinkButton href="/shopping" variant="outline">
              {isArabic ? 'تصفح السوق الحرة' : 'Browse Duty Free'}
            </LinkButton>
            <LinkButton href="/services/shuttle" variant="outline">
              {isArabic ? 'حافلة المطار' : 'Airport Shuttle'}
            </LinkButton>
            <LinkButton href="/services/lounges" variant="outline">
              {isArabic ? 'صالات المطار' : 'Airport Lounges'}
            </LinkButton>
          </div>
        </div>
      ) : (
        <div className={styles.layoutGrid}>
          {/* Left column: Active Step Content */}
          <div className="space-y-5">
            {step === 1 ? (
              <section aria-labelledby="checkout-step1-heading" className={styles.panel}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2
                      ref={step1HeadingRef}
                      tabIndex={-1}
                      id="checkout-step1-heading"
                      className="fs-h4 font-semibold text-ink-900 focus:outline-2 focus:outline-offset-2 focus:outline-brand-700"
                    >
                      {isArabic ? '1. مراجعة الطلب التجريبي' : '1. Synthetic Order Review'}
                    </h2>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-600">
                      <MapPinIcon size={13} aria-hidden />
                      {cart.airportName}
                    </p>
                  </div>
                  <span className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-900">
                    {isArabic ? 'بدون دفع فعلي' : 'No real payment'}
                  </span>
                </div>

                {/* Expired Hold & Unavailable Item Recovery Banner */}
                {cart.totals.blockedItemCount > 0 ? (
                  <div
                    role="alert"
                    data-testid="checkout-recovery-banner"
                    className="mt-4 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-amber-950">
                        {isArabic
                          ? `يتطلب إجراء: ${cart.totals.blockedItemCount} عنصر منتهي أو غير متوفر`
                          : `Action required: ${cart.totals.blockedItemCount} expired hold or unavailable item(s)`}
                      </p>
                      <p className="mt-0.5 text-xs text-amber-900">
                        {isArabic
                          ? 'قم بإعادة التحقق من الحجز التجريبي المنتهي أو إزالة العناصر المحجوبة للمتابعة إلى الخطوة التالية.'
                          : 'Revalidate expired mock holds or remove unavailable items before proceeding to step 2.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {hasExpiredHold ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleRevalidateExpiredHolds()}
                        >
                          {isArabic ? 'إعادة التحقق من الحجز المنتهي (معاينة)' : 'Revalidate expired hold (mock)'}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleRemoveBlockedItems()}
                      >
                        {isArabic ? 'إزالة العناصر غير المتوفرة والمنتهية' : 'Remove unavailable & expired items'}
                      </Button>
                    </div>
                  </div>
                ) : null}

                <ul className="mt-4 space-y-3" aria-label={isArabic ? 'عناصر مراجعة الطلب' : 'Order review items'}>
                  {cart.items.map((item) => {
                    const isBlocked = item.status !== 'preview_available'
                    const statusClass =
                      item.status === 'preview_available'
                        ? styles.statusAvailable
                        : item.status === 'preview_expired'
                          ? styles.statusExpired
                          : styles.statusUnavailable
                    return (
                      <li
                        key={item.id}
                        data-review-item-id={item.id}
                        data-review-item-status={item.status}
                        className={cn(styles.lineRow, isBlocked && styles.lineRowBlocked)}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-brand-700">{item.kindLabel}</span>
                              <span className={cn(styles.statusPill, statusClass)}>{item.statusLabel}</span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-ink-900">{item.title}</p>
                            <p className="text-xs text-ink-600">{item.subtitle}</p>
                          </div>
                          <p className="text-sm font-bold text-ink-900">
                            {isBlocked
                              ? '—'
                              : `${formatAed(item.unitPriceAed * item.quantity)} ${item.currency}`}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={handleContinueToPreferences}
                  >
                    {isArabic ? 'المتابعة إلى تفضيلات الاستلام' : 'Continue to collection preferences'}
                  </Button>
                  <LinkButton href="/cart" variant="outline">
                    {isArabic ? 'تعديل السلة' : 'Edit preview cart'}
                  </LinkButton>
                </div>
              </section>
            ) : (
              <section aria-labelledby="checkout-step2-heading" className={styles.panel}>
                <h2
                  ref={step2HeadingRef}
                  tabIndex={-1}
                  id="checkout-step2-heading"
                  className="fs-h4 font-semibold text-ink-900 focus:outline-2 focus:outline-offset-2 focus:outline-brand-700"
                >
                  {isArabic ? '2. تفضيلات الاستلام والتأكيد التجريبي' : '2. Collection Preferences & Preview Acknowledgement'}
                </h2>
                <p className="mt-1 text-xs text-ink-600">
                  {isArabic
                    ? 'لا يتم جمع أي بيانات دفع أو بطاقات أو جوازات سفر أو بيانات شخصية في هذه المعاينة.'
                    : 'No payment credentials, card numbers, passport data, or passenger personal details are collected in this preview.'}
                </p>

                <fieldset className="mt-5 border-0 p-0">
                  <legend className="text-sm font-bold text-ink-900">
                    {isArabic ? 'اختر نقطة الاستلام التجريبية' : 'Select a mock terminal collection desk'}
                  </legend>
                  <div
                    role="radiogroup"
                    aria-label={isArabic ? 'نقطة الاستلام التجريبية' : 'Mock terminal collection desk'}
                    className="mt-3 space-y-2.5"
                  >
                    {(['terminal_a_arrivals', 'terminal_a_departures'] as const).map((option, idx, list) => {
                      const isSelected = pickupWindow === option
                      const isTabStop = pickupWindow ? isSelected : idx === 0
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          tabIndex={isTabStop ? 0 : -1}
                          data-pickup-option={option}
                          onClick={() => {
                            setPickupWindow(option)
                            setValidationError(null)
                          }}
                          onKeyDown={(e) => {
                            const isForward =
                              e.key === 'ArrowDown' || (isArabic ? e.key === 'ArrowLeft' : e.key === 'ArrowRight')
                            const isBackward =
                              e.key === 'ArrowUp' || (isArabic ? e.key === 'ArrowRight' : e.key === 'ArrowLeft')
                            if (isForward || isBackward) {
                              e.preventDefault()
                              const delta = isForward ? 1 : -1
                              const nextIdx = (idx + delta + list.length) % list.length
                              const nextOption = list[nextIdx]
                              setPickupWindow(nextOption)
                              setValidationError(null)
                              const nextEl = e.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
                                `[data-pickup-option="${nextOption}"]`,
                              )
                              nextEl?.focus()
                            }
                          }}
                          className={cn(styles.optionCard, isSelected && styles.optionCardSelected)}
                        >
                          <span className="block text-sm font-semibold text-ink-900">
                            {getPickupWindowLabel(locale, option)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </fieldset>

                <div className="mt-5 rounded-lg border border-line-200 bg-surface-muted p-4">
                  <label htmlFor={ackCheckboxId} className="flex items-start gap-3 text-xs leading-relaxed text-ink-800 cursor-pointer">
                    <input
                      id={ackCheckboxId}
                      type="checkbox"
                      checked={acknowledged}
                      aria-invalid={Boolean(validationError && !acknowledged)}
                      onChange={(e) => {
                        setAcknowledged(e.target.checked)
                        setValidationError(null)
                      }}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700"
                    />
                    <span>
                      {isArabic
                        ? 'أؤكد فهمي أن هذه معاينة تجريبية فقط بدون دفع فعلي أو حجز مقاعد أو حفظ بيانات.'
                        : 'I understand this is a synthetic checkout preview only — no real payment, reservation, or capacity hold will be created.'}
                    </span>
                  </label>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleSubmitPreview(false)}
                  >
                    {busy
                      ? isArabic
                        ? 'جاري إنشاء التأكيد التجريبي…'
                        : 'Generating mock confirmation…'
                      : isArabic
                        ? 'عرض التأكيد التجريبي'
                        : 'Complete mock preview'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setValidationError(null)
                      hasInteractedStepRef.current = true
                      setStep(1)
                    }}
                  >
                    {isArabic ? 'العودة لمراجعة الطلب' : 'Back to order review'}
                  </Button>
                </div>
              </section>
            )}
          </div>

          {/* Right column: Indicative Order Summary */}
          <aside
            aria-labelledby="checkout-summary-heading"
            data-testid="checkout-summary"
            className={styles.summaryCard}
          >
            <Typography variant="h5" as="h2" id="checkout-summary-heading" className="text-ink-900">
              {isArabic ? 'ملخص الدفع الاسترشادي' : 'Indicative Checkout Summary'}
            </Typography>
            <dl className="mt-4 divide-y divide-line-200 text-sm">
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-600">{isArabic ? 'العناصر النشطة' : 'Active items'}</dt>
                <dd className="font-semibold text-ink-900">{cart.totals.activeItemCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-600">{isArabic ? 'عناصر تتطلب إجراء' : 'Blocked items'}</dt>
                <dd className="font-semibold text-ink-900">{cart.totals.blockedItemCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-ink-900">
                  {isArabic ? 'الإجمالي الاسترشادي' : 'Indicative Total'}
                </dt>
                <dd
                  data-testid="checkout-total"
                  className="inline-flex items-baseline gap-1 text-xl font-bold text-brand-800"
                >
                  <DirhamIcon size={16} aria-hidden />
                  <span>{formatAed(cart.totals.indicativeSubtotalAed)}</span>
                </dd>
              </div>
            </dl>
            <p
              role="note"
              className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs leading-relaxed text-brand-900"
            >
              {cart.disclaimer}
            </p>
          </aside>
        </div>
      )}
    </div>
  )
}
