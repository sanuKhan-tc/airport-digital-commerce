import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ArrowRightIcon, BusIcon, DirhamIcon, MapPinIcon } from '@/components/icons'
import { Button, LinkButton } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_MIXED_CART_TIMEOUT_MS,
  buildMixedCartSnapshot,
  createMixedCartPreviewAdapter,
  validateMixedCartQuantity,
  type AirportSiteCode,
  type MixedCartErrorDetail,
  type MixedCartLineItem,
  type MixedCartPreviewAdapter,
  type MixedCartSnapshot,
  type MockMixedCartAdapterOptions,
} from '@/lib/adapters/mixed-cart-adapter'
import { cn } from '@/lib/cn'
import { usePreviewCart } from '@/lib/context/PreviewCartContext'
import type { Locale } from '../../../../../packages/contracts/src/airport'
import styles from './MixedCartPreview.module.scss'

type MixedCartPreviewProps = {
  locale: Locale
  initialCart: MixedCartSnapshot | null
  initialError: MixedCartErrorDetail | null
  isMockData: boolean
  adapter?: MixedCartPreviewAdapter
}

export function MixedCartPreview({
  locale,
  initialCart,
  initialError,
  isMockData,
  adapter: providedAdapter,
}: MixedCartPreviewProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'
  const {
    hasUserSelections,
    getCartSnapshot,
    setConnectedCart,
    markItemExpiredPreview,
  } = usePreviewCart()

  const resolvedInitialCart = hasUserSelections ? getCartSnapshot(locale) : initialCart

  // Page-memory-only cart preview state (no browser storage, cookies, or traveler PII)
  const [cart, setCart] = useState<MixedCartSnapshot | null>(resolvedInitialCart)
  const [adapterError, setAdapterError] = useState<MixedCartErrorDetail | null>(initialError)
  const [busy, setBusy] = useState<boolean>(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (resolvedInitialCart?.items ?? []).map((item) => [item.id, String(item.quantity)]),
    ),
  )
  const [qtyErrors, setQtyErrors] = useState<Record<string, string>>({})
  const [simRetryConsumed, setSimRetryConsumed] = useState<boolean>(false)

  const abortRef = useRef<AbortController | null>(null)
  const emptyContainerRef = useRef<HTMLDivElement | null>(null)
  const hadItemsRef = useRef<boolean>((resolvedInitialCart?.items.length ?? 0) > 0)

  useEffect(() => {
    const count = cart?.items.length ?? 0
    if (hadItemsRef.current && count === 0) {
      emptyContainerRef.current?.focus()
    }
    hadItemsRef.current = count > 0
  }, [cart?.items.length])

  useEffect(() => {
    const nextCart = hasUserSelections ? getCartSnapshot(locale) : initialCart
    setCart(nextCart)
    setAdapterError(initialError)
    setStatusMessage(null)
    setQtyDrafts(
      Object.fromEntries((nextCart?.items ?? []).map((item) => [item.id, String(item.quantity)])),
    )
    setQtyErrors({})
    setSimRetryConsumed(false)
  }, [getCartSnapshot, hasUserSelections, initialCart, initialError, locale])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const getActiveAdapter = useCallback(
    (bypassSimulation = false): MixedCartPreviewAdapter => {
      if (providedAdapter) return providedAdapter
      if (!isMockData) return createMixedCartPreviewAdapter('live')

      const simParam =
        !bypassSimulation && !simRetryConsumed && typeof router.query.previewSim === 'string'
          ? router.query.previewSim.trim().toLowerCase()
          : ''

      const mockOptions: MockMixedCartAdapterOptions = {}
      if (simParam === 'timeout') {
        mockOptions.simulateError = 'TIMEOUT'
        mockOptions.simulatedDelayMs = 40
      } else if (simParam === 'unavailable') {
        mockOptions.simulateError = 'UNAVAILABLE'
        mockOptions.simulatedDelayMs = 40
      }
      return createMixedCartPreviewAdapter('mock', mockOptions)
    },
    [isMockData, providedAdapter, router.query.previewSim, simRetryConsumed],
  )

  const syncCartState = (nextCart: MixedCartSnapshot) => {
    setCart(nextCart)
    setConnectedCart(nextCart)
    setQtyDrafts(
      Object.fromEntries(nextCart.items.map((item) => [item.id, String(item.quantity)])),
    )
    setQtyErrors({})
  }

  const runCartMutation = useCallback(
    async (
      action: (
        activeAdapter: MixedCartPreviewAdapter,
        signal: AbortSignal,
      ) => ReturnType<MixedCartPreviewAdapter['loadPreviewCart']>,
      successAnnouncement?: string,
      bypassSimulation = false,
    ) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setBusy(true)
      setAdapterError(null)

      const activeAdapter = getActiveAdapter(bypassSimulation)
      const result = await action(activeAdapter, controller.signal)
      if (controller.signal.aborted) return
      setBusy(false)

      if (!result.ok) {
        setAdapterError(result.error)
        return
      }

      syncCartState(result.data)
      if (successAnnouncement) {
        setStatusMessage(successAnnouncement)
      }
    },
    [getActiveAdapter],
  )

  const handleQuantityChange = (item: MixedCartLineItem, rawValue: string) => {
    setQtyDrafts((prev) => ({ ...prev, [item.id]: rawValue }))
    setStatusMessage(null)

    const trimmed = rawValue.trim()
    const check = validateMixedCartQuantity(
      item,
      trimmed === '' ? Number.NaN : Number(trimmed),
      locale,
    )
    if (!check.valid) {
      setQtyErrors((prev) => ({ ...prev, [item.id]: check.message }))
      return
    }

    setQtyErrors((prev) => {
      const next = { ...prev }
      delete next[item.id]
      return next
    })

    if (!cart) return
    void runCartMutation(
      (activeAdapter, signal) =>
        activeAdapter.updateItemQuantity(locale, cart, item.id, check.value, {
          timeoutMs: DEFAULT_MIXED_CART_TIMEOUT_MS,
          signal,
        }),
      isArabic
        ? `تم تحديث كمية "${item.title}" إلى ${check.value}.`
        : `Updated "${item.title}" quantity to ${check.value}.`,
    )
  }

  const handleStepQuantity = (item: MixedCartLineItem, delta: number) => {
    const parsed = Number.parseInt(qtyDrafts[item.id] ?? String(item.quantity), 10)
    const base = Number.isFinite(parsed) ? parsed : item.quantity
    const next = Math.min(item.maxQuantity, Math.max(item.minQuantity, base + delta))
    handleQuantityChange(item, String(next))
  }

  const handleRemoveItem = (item: MixedCartLineItem) => {
    if (!cart) return
    void runCartMutation(
      (activeAdapter, signal) =>
        activeAdapter.removeItem(locale, cart, item.id, {
          timeoutMs: DEFAULT_MIXED_CART_TIMEOUT_MS,
          signal,
        }),
      isArabic ? `تمت إزالة "${item.title}" من معاينة السلة.` : `Removed "${item.title}" from preview cart.`,
    )
  }

  const handleRemoveBlocked = () => {
    if (!cart) return
    void runCartMutation(
      (activeAdapter, signal) =>
        activeAdapter.removeBlockedItems(locale, cart, {
          timeoutMs: DEFAULT_MIXED_CART_TIMEOUT_MS,
          signal,
        }),
      isArabic
        ? 'تمت إزالة العناصر غير المتوفرة والمنتهية الصلاحية.'
        : 'Removed unavailable and expired preview items.',
    )
  }

  const handleClearCart = () => {
    if (!cart) return
    syncCartState(buildMixedCartSnapshot(locale, cart.airportCode, []))
    setAdapterError(null)
    setStatusMessage(
      isArabic
        ? 'تم تفريغ معاينة السلة في ذاكرة الصفحة.'
        : 'Cleared preview cart in page memory.',
    )
  }

  const handleRestoreSample = (bypassSimulation = false) => {
    if (bypassSimulation) setSimRetryConsumed(true)
    void runCartMutation(
      (activeAdapter, signal) =>
        activeAdapter.loadPreviewCart(locale, 'AUH', {
          timeoutMs: DEFAULT_MIXED_CART_TIMEOUT_MS,
          signal,
        }),
      isArabic
        ? 'تمت استعادة عينة السلة المختلطة لمطار زايد الدولي (AUH).'
        : 'Restored sample AUH mixed cart preview.',
      bypassSimulation,
    )
  }

  const handleAirportSwitch = (nextAirport: AirportSiteCode) => {
    if (cart && cart.airportCode === nextAirport) return
    void runCartMutation(
      (activeAdapter, signal) =>
        activeAdapter.switchAirportContext(locale, nextAirport, {
          timeoutMs: DEFAULT_MIXED_CART_TIMEOUT_MS,
          signal,
        }),
      isArabic
        ? `تم التبديل إلى نطاق مطار ${nextAirport}. تم إنشاء سلة جديدة فارغة للحفاظ على عزل المطارات.`
        : `Switched preview scope to ${nextAirport}. Started a fresh empty cart to preserve single-airport isolation.`,
    )
  }

  const formatAed = (amount: number) => amount.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')

  return (
    <div className="space-y-6" aria-busy={busy}>
      {/* Single-airport isolation bar */}
      <div className={styles.airportBar} data-testid="mixed-cart-airport-bar">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-700">
            <MapPinIcon size={14} aria-hidden />
            {isArabic ? 'نطاق مطار واحد (عزل الموقع الفرعي)' : 'Single-Airport Scope (Child-Site Isolation)'}
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-900">
            {cart?.airportName ??
              (isArabic ? 'مطار زايد الدولي (AUH)' : 'Zayed International Airport (AUH)')}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            {isArabic
              ? 'يؤدي تغيير المطار إلى بدء جلسة سلة جديدة فارغة؛ لا يُسمح بدمج عناصر من مطارين.'
              : 'Switching airports starts a fresh empty cart session; cross-airport carts are not permitted.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={isArabic ? 'معاينة نطاق المطار' : 'Airport scope preview'}>
          {(['AUH', 'AAN'] as const).map((code) => {
            const isActive = (cart?.airportCode ?? 'AUH') === code
            return (
              <button
                key={code}
                type="button"
                disabled={busy}
                aria-pressed={isActive}
                data-airport-switch={code}
                onClick={() => handleAirportSwitch(code)}
                className={cn(styles.airportPill, isActive && styles.airportPillActive)}
              >
                {code === 'AUH'
                  ? isArabic
                    ? 'AUH — أبوظبي'
                    : 'AUH — Zayed Intl'
                  : isArabic
                    ? 'AAN — العين (معاينة)'
                    : 'AAN — Al Ain (Preview)'}
              </button>
            )
          })}
        </div>
      </div>

      {/* Live status announcement */}
      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="mixed-cart-status"
          className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs font-medium text-brand-900"
        >
          {statusMessage}
        </div>
      ) : null}

      {/* Adapter error / timeout recovery */}
      {adapterError ? (
        <div role="alert" aria-live="assertive" data-testid="mixed-cart-error">
          <StatePanel
            variant="error"
            title={
              adapterError.code === 'TIMEOUT'
                ? isArabic
                  ? 'انتهت مهلة تحديث معاينة السلة'
                  : 'Mixed cart preview request timed out'
                : adapterError.code === 'CONTRACT_PENDING'
                  ? isArabic
                    ? 'التكامل المباشر للسلة قيد الانتظار'
                    : 'Live mixed cart integration pending WP-005'
                  : isArabic
                    ? 'تعذر تحديث معاينة السلة المختلطة'
                    : 'Mixed cart preview temporarily unavailable'
            }
            description={adapterError.message}
          />
          {adapterError.retryable ? (
            <div className="mt-3 flex flex-wrap gap-2.5">
              <Button
                type="button"
                variant="primary"
                onClick={() => handleRestoreSample(true)}
              >
                {isArabic ? 'إعادة المحاولة' : 'Retry preview'}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Empty cart state */}
      {!cart || cart.items.length === 0 ? (
        <div
          ref={emptyContainerRef}
          tabIndex={-1}
          data-testid="mixed-cart-empty"
          className="space-y-5 focus:outline-2 focus:outline-offset-2 focus:outline-brand-700"
        >
          <StatePanel
            variant="empty"
            title={
              isArabic
                ? `سلة المعاينة فارغة لنطاق ${cart?.airportCode ?? 'AUH'}`
                : `Your ${cart?.airportCode ?? 'AUH'} preview cart is empty`
            }
            description={
              isArabic
                ? 'استكشف منتجات السوق الحرة أو حافلة المطار أو الصالات، أو قم باستعادة عينة السلة المختلطة لمطار زايد الدولي.'
                : 'Explore duty-free retail, Airport Express shuttle routes, or lounges — or restore the synthetic AUH mixed cart sample.'
            }
          />
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button type="button" variant="primary" disabled={busy} onClick={() => handleRestoreSample(false)}>
              {isArabic ? 'استعادة عينة السلة المختلطة (AUH)' : 'Restore sample AUH mixed cart'}
            </Button>
            <LinkButton
              href="/shopping"
              variant="outline"
              icon={<ArrowRightIcon size={15} className={cn(isArabic && 'rotate-180')} />}
            >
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
          {/* Left column: Mixed line items */}
          <div className="space-y-4">
            {cart.totals.blockedItemCount > 0 ? (
              <div
                role="alert"
                data-testid="mixed-cart-blocked-alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-amber-950">
                    {isArabic
                      ? `يوجد ${cart.totals.blockedItemCount} عنصر غير متوفر أو منتهي الصلاحية في المعاينة`
                      : `${cart.totals.blockedItemCount} preview item(s) unavailable or expired`}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    {isArabic
                      ? 'تم استبعاد هذه العناصر من الإجمالي الاسترشادي أدناه. يمكنك إزالتها بنقرة واحدة.'
                      : 'These items are excluded from your indicative subtotal. Remove them to clean up the preview cart.'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={handleRemoveBlocked}
                >
                  {isArabic ? 'إزالة غير المتوفر والمنتهي' : 'Remove unavailable & expired'}
                </Button>
              </div>
            ) : null}

            <ul className="space-y-4" aria-label={isArabic ? 'عناصر السلة المختلطة' : 'Mixed cart line items'}>
              {cart.items.map((item) => {
                const isBlocked = item.status !== 'preview_available'
                const draftValue = qtyDrafts[item.id] ?? String(item.quantity)
                const itemError = qtyErrors[item.id]
                const errorId = `cart-qty-err-${item.id}`
                const statusClass =
                  item.status === 'preview_available'
                    ? styles.statusAvailable
                    : item.status === 'preview_expired'
                      ? styles.statusExpired
                      : styles.statusUnavailable

                return (
                  <li
                    key={item.id}
                    data-cart-item-id={item.id}
                    data-cart-item-kind={item.kind}
                    data-cart-item-status={item.status}
                    className={cn(styles.lineCard, isBlocked && styles.lineCardBlocked)}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={styles.kindBadge}>
                            {item.kind === 'shuttle' ? <BusIcon size={12} aria-hidden /> : null}
                            {item.kindLabel}
                          </span>
                          <span className={cn(styles.statusPill, statusClass)}>
                            {item.statusLabel}
                          </span>
                        </div>

                        <Link
                          href={item.href}
                          className="mt-2 inline-block text-base font-semibold text-ink-900 hover:text-brand-700 hover:underline"
                        >
                          {item.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-600">{item.subtitle}</p>
                        <p className="mt-1 text-xs text-ink-500">{item.fulfillmentNote}</p>
                      </div>

                      <div className="text-end">
                        <p className="inline-flex items-baseline gap-1 text-base font-bold text-ink-900">
                          <DirhamIcon size={14} aria-hidden />
                          <span>
                            {isBlocked
                              ? '—'
                              : formatAed(item.unitPriceAed * item.quantity)}
                          </span>
                        </p>
                        <p className="text-xs text-ink-500">
                          {formatAed(item.unitPriceAed)} {item.currency} / {item.unitLabel}
                        </p>
                      </div>
                    </div>

                    {item.statusDetail ? (
                      <p role="note" className="mt-3 rounded-lg bg-white/80 px-3 py-2 text-xs text-amber-950">
                        {item.statusDetail}
                      </p>
                    ) : null}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-100 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-ink-600">
                          {isArabic ? 'الكمية:' : 'Qty:'}
                        </span>
                        <button
                          type="button"
                          aria-label={
                            isArabic
                              ? `تقليل كمية ${item.title}`
                              : `Decrease quantity for ${item.title}`
                          }
                          disabled={isBlocked || busy || item.quantity <= item.minQuantity}
                          onClick={() => handleStepQuantity(item, -1)}
                          className={styles.stepperBtn}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={item.minQuantity}
                          max={item.maxQuantity}
                          step={1}
                          disabled={isBlocked || busy}
                          value={draftValue}
                          aria-label={
                            isArabic ? `كمية ${item.title}` : `Quantity for ${item.title}`
                          }
                          aria-invalid={Boolean(itemError)}
                          aria-describedby={itemError ? errorId : undefined}
                          onChange={(e) => handleQuantityChange(item, e.target.value)}
                          className={cn(styles.qtyInput, itemError && styles.qtyInputError)}
                        />
                        <button
                          type="button"
                          aria-label={
                            isArabic
                              ? `زيادة كمية ${item.title}`
                              : `Increase quantity for ${item.title}`
                          }
                          disabled={isBlocked || busy || item.quantity >= item.maxQuantity}
                          onClick={() => handleStepQuantity(item, 1)}
                          className={styles.stepperBtn}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveItem(item)}
                        className={styles.removeBtn}
                      >
                        {isArabic ? 'إزالة' : 'Remove'}
                      </button>
                    </div>

                    {itemError ? (
                      <p id={errorId} role="alert" className="mt-2 text-xs font-semibold text-red-700">
                        {itemError}
                      </p>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Right column: Indicative totals summary */}
          <aside
            aria-labelledby="mixed-cart-summary-heading"
            data-testid="mixed-cart-summary"
            className={styles.summaryCard}
          >
            <Typography variant="h5" as="h2" id="mixed-cart-summary-heading" className="text-ink-900">
              {isArabic ? 'الملخص الاسترشادي (معاينة فقط)' : 'Indicative Summary (Preview Only)'}
            </Typography>
            <p className="mt-1 text-xs text-ink-500">
              {isArabic
                ? `العناصر النشطة: ${cart.totals.activeItemCount} · إجمالي الوحدات: ${cart.totals.activeQuantityTotal}`
                : `Active items: ${cart.totals.activeItemCount} · Total units: ${cart.totals.activeQuantityTotal}`}
            </p>

            <dl className="mt-4 divide-y divide-line-200 text-sm">
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-600">{isArabic ? 'منتجات السوق الحرة' : 'Duty-Free Retail'}</dt>
                <dd className="font-semibold text-ink-900">
                  {formatAed(cart.totals.productSubtotalAed)} {cart.totals.currency}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-600">{isArabic ? 'حافلة المطار إكسبريس' : 'Airport Shuttle'}</dt>
                <dd className="font-semibold text-ink-900">
                  {formatAed(cart.totals.shuttleSubtotalAed)} {cart.totals.currency}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-600">{isArabic ? 'صالات المطار' : 'Airport Lounges'}</dt>
                <dd className="font-semibold text-ink-900">
                  {formatAed(cart.totals.loungeSubtotalAed)} {cart.totals.currency}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-ink-900">
                  {isArabic ? 'الإجمالي الاسترشادي' : 'Indicative Subtotal'}
                </dt>
                <dd
                  data-testid="mixed-cart-subtotal"
                  className="inline-flex items-baseline gap-1 text-xl font-bold text-brand-800"
                >
                  <DirhamIcon size={16} aria-hidden />
                  <span>{formatAed(cart.totals.indicativeSubtotalAed)}</span>
                </dd>
              </div>
            </dl>

            <div
              role="note"
              data-testid="cart-memory-notice"
              className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-3.5 text-xs leading-relaxed text-brand-900"
            >
              {cart.disclaimer}{' '}
              {isArabic
                ? 'تبقى الاختيارات محفوظة أثناء التنقل داخل الموقع وتُعاد إلى الحالة الافتراضية عند تحديث الصفحة بالكامل.'
                : 'Selections stay in page memory across client navigation and reset on a full page refresh.'}
            </div>

            <div className="mt-5 space-y-2.5">
              <LinkButton
                href="/checkout"
                variant="primary"
                fullWidth
                className="whitespace-normal text-center"
                data-testid="cart-proceed-checkout"
                icon={<ArrowRightIcon size={15} className={cn(isArabic && 'rotate-180')} />}
              >
                {isArabic ? 'المتابعة لمعاينة إتمام الطلب' : 'Proceed to checkout preview'}
              </LinkButton>
              {hasUserSelections &&
              cart.items.some(
                (i) => (i.kind === 'shuttle' || i.kind === 'lounge') && i.status === 'preview_available',
              ) ? (
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  className="whitespace-normal text-center"
                  disabled={busy}
                  data-testid="cart-simulate-expired"
                  onClick={() => {
                    const target = cart.items.find(
                      (i) =>
                        (i.kind === 'shuttle' || i.kind === 'lounge') &&
                        i.status === 'preview_available',
                    )
                    if (!target) return
                    markItemExpiredPreview(target.id, locale)
                    setStatusMessage(
                      isArabic
                        ? `تمت محاكاة انتهاء صلاحية "${target.title}" في المعاينة.`
                        : `Simulated expired preview window for "${target.title}".`,
                    )
                  }}
                >
                  {isArabic ? 'محاكاة انتهاء صلاحية اختيار (تجريبي)' : 'Simulate expired selection (mock)'}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                fullWidth
                disabled={busy}
                onClick={handleClearCart}
              >
                {isArabic ? 'تفريغ معاينة السلة' : 'Clear preview cart'}
              </Button>
              <Button
                type="button"
                variant="outline"
                fullWidth
                disabled={busy}
                onClick={() => handleRestoreSample(false)}
              >
                {isArabic ? 'إعادة تحميل العينة' : 'Reset sample preview'}
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
