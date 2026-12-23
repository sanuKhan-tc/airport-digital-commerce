import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { DirhamIcon, MinusIcon, PlusIcon } from '@/components/icons'
import { Badge } from '@/components/ui/Badge'
import { Button, LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import { usePreviewCart } from '@/lib/context/PreviewCartContext'
import type { LoungeDetail } from '@/lib/adapters/lounge-adapter'
import {
  computeIndicativeSummary,
  createLoungeSelectionPreviewAdapter,
  DEFAULT_SELECTION_TIMEOUT_MS,
  getDateValidationMessage,
  getDefaultPreviewDate,
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_TOTAL_GUESTS,
  MIN_ADULTS,
  MIN_CHILDREN,
  MockLoungeSelectionPreviewAdapter,
  validateVisitDate,
  type LoungeSelectionErrorDetail,
  type LoungeSelectionPreviewResponse,
  type LoungeVisitOption,
} from '@/lib/adapters/lounge-selection-adapter'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'
import styles from './LoungeSelectionPreview.module.scss'

type LoungeSelectionPreviewProps = {
  lounge: LoungeDetail
  locale: Locale
  isMockData: boolean
  initialVisitDate: string
  minVisitDate: string
  maxVisitDate: string
}

type PreviewSimulation = 'error' | 'timeout' | 'loading' | null

function parseSimulation(
  value: string | string[] | undefined,
  isMockData: boolean,
): PreviewSimulation {
  if (!isMockData) return null
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === 'error' || raw === 'timeout' || raw === 'loading') return raw
  return null
}

function getErrorCopy(error: LoungeSelectionErrorDetail, isArabic: boolean) {
  if (error.code === 'TIMEOUT') {
    return {
      title: isArabic ? 'انتهت مهلة معاينة خيارات الزيارة' : 'Visit preview request timed out',
      description: isArabic
        ? 'استغرقت خدمة معاينة الصالة وقتاً أطول من المعتاد. يرجى المحاولة مرة أخرى.'
        : 'The lounge preview service took too long to respond. Please try again.',
    }
  }
  if (error.code === 'CONTRACT_NOT_VERIFIED') {
    return {
      title: isArabic ? 'التكامل الحي للمعاينة غير مفعّل بعد' : 'Live lounge selection pending contract',
      description: isArabic
        ? 'يتطلب الاختيار الحي اعتماد عقود السعة والأهلية في المرحلة 4.'
        : 'Live availability and selection require approved Phase 4 capacity and eligibility contracts.',
    }
  }
  return {
    title: isArabic ? 'تعذر تحميل خيارات المعاينة' : 'Visit preview temporarily unavailable',
    description: isArabic
      ? 'خدمة معاينة الصالة غير متوفرة حالياً. يرجى المحاولة لاحقاً.'
      : 'The lounge preview service is temporarily unavailable. Please try again shortly.',
  }
}

export function LoungeSelectionPreview({
  lounge,
  locale,
  isMockData,
  initialVisitDate,
  minVisitDate,
  maxVisitDate,
}: LoungeSelectionPreviewProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'

  const [visitDate, setVisitDate] = useState(initialVisitDate)
  const [adults, setAdults] = useState(1)
  const [children, setChildren] = useState(0)
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null)
  const [previewData, setPreviewData] = useState<LoungeSelectionPreviewResponse | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [adapterError, setAdapterError] = useState<LoungeSelectionErrorDetail | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [cartFeedback, setCartFeedback] = useState<string | null>(null)
  const { addPreviewItem } = usePreviewCart()
  const [retryCount, setRetryCount] = useState(0)
  const [simulationDismissed, setSimulationDismissed] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const totalGuests = adults + children
  const activeSimulation = simulationDismissed
    ? null
    : parseSimulation(router.query.previewState, isMockData)

  const loadPreview = useCallback(
    async (
      nextDate: string,
      nextAdults: number,
      nextChildren: number,
      simulation: PreviewSimulation,
    ) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      const dateCheck = validateVisitDate(nextDate)
      if (!dateCheck.valid) {
        setDateError(getDateValidationMessage(dateCheck.reason, locale))
        setPreviewData(null)
        setSelectedOptionId(null)
        setAdapterError(null)
        setIsLoading(false)
        return
      }

      setDateError(null)
      setAdapterError(null)
      setIsLoading(true)

      const adapter =
        simulation === 'error'
          ? new MockLoungeSelectionPreviewAdapter({
              simulatedDelayMs: 60,
              simulateError: 'UNAVAILABLE',
            })
          : simulation === 'timeout'
            ? new MockLoungeSelectionPreviewAdapter({ simulatedDelayMs: 120 })
            : simulation === 'loading'
              ? new MockLoungeSelectionPreviewAdapter({ simulatedDelayMs: 1500 })
              : isMockData
                ? new MockLoungeSelectionPreviewAdapter({ simulatedDelayMs: 60 })
                : createLoungeSelectionPreviewAdapter('live')

      const timeoutMs = simulation === 'timeout' ? 20 : DEFAULT_SELECTION_TIMEOUT_MS
      const result = await adapter.previewVisitOptions(
        locale,
        {
          loungeSlug: lounge.slug,
          visitDate: dateCheck.normalized,
          partySize: { adults: nextAdults, children: nextChildren },
        },
        { timeoutMs, signal: controller.signal },
      )

      if (controller.signal.aborted) return

      setIsLoading(false)
      if (!result.ok) {
        setPreviewData(null)
        setSelectedOptionId(null)
        setAdapterError(result.error)
        return
      }

      setPreviewData(result.data)
      setSelectedOptionId((prev) => {
        const stillAvailable = result.data.options.find(
          (opt) => opt.id === prev && opt.status === 'preview_available',
        )
        if (stillAvailable) return stillAvailable.id
        const firstAvailable = result.data.options.find(
          (opt) => opt.status === 'preview_available',
        )
        return firstAvailable ? firstAvailable.id : null
      })
    },
    [isMockData, locale, lounge.slug],
  )

  useEffect(() => {
    void loadPreview(visitDate, adults, children, activeSimulation)
    return () => {
      abortRef.current?.abort()
    }
  }, [visitDate, adults, children, activeSimulation, retryCount, loadPreview])

  const selectedOption: LoungeVisitOption | null = useMemo(() => {
    if (!previewData || !selectedOptionId) return null
    return (
      previewData.options.find(
        (opt) => opt.id === selectedOptionId && opt.status === 'preview_available',
      ) ?? null
    )
  }, [previewData, selectedOptionId])

  const indicativeSummary = useMemo(() => {
    if (!selectedOption || !previewData) return null
    return computeIndicativeSummary(
      previewData.loungeName,
      previewData.visitDate,
      selectedOption,
      previewData.partySize,
      locale,
    )
  }, [selectedOption, previewData, locale])

  const availableCount = previewData
    ? previewData.options.filter((opt) => opt.status === 'preview_available').length
    : 0

  function handleRetry() {
    setSimulationDismissed(true)
    setRetryCount((count) => count + 1)
  }

  function resetToDefaultDate() {
    setVisitDate(getDefaultPreviewDate())
    setDateError(null)
  }

  const errorCopy = adapterError ? getErrorCopy(adapterError, isArabic) : null

  return (
    <section
      id="lounge-selection-preview"
      data-testid="lounge-selection-preview"
      aria-labelledby="lounge-selection-preview-heading"
      className={styles.section}
    >
      <Container>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge tone="brand">
              {isArabic ? 'معاينة تجريبية للاختيار (FE-007)' : 'Synthetic Selection Preview (FE-007)'}
            </Badge>
            <Typography
              variant="h3"
              as="h2"
              id="lounge-selection-preview-heading"
              className="mt-2 text-ink-900"
            >
              {isArabic ? 'معاينة خيارات الزيارة والملخص الإرشادي' : 'Preview Visit Options & Indicative Summary'}
            </Typography>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-700">
              {isArabic
                ? 'اختر تاريخ الزيارة وعدد الضيوف لاستعراض خيارات الدخول التجريبية والتكلفة الإرشادية بدون حجز أو دفع أو جمع بيانات جواز السفر.'
                : 'Choose a preview visit date and party size to explore mock visit options and an indicative estimate — no real booking, eligibility decision, cart, payment, or passport collection.'}
            </p>
          </div>
        </div>

        <div className={styles.layout}>
          {/* Left column: Date, Party Size, and Mock Visit Options */}
          <div className={styles.panel}>
            <div className={styles.controlsGrid}>
              <div>
                <label
                  htmlFor="lounge-visit-date"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                >
                  {isArabic ? 'تاريخ الزيارة (للمعاينة)' : 'Preview visit date'}
                </label>
                <input
                  id="lounge-visit-date"
                  data-testid="lounge-visit-date"
                  type="date"
                  value={visitDate}
                  min={minVisitDate}
                  max={maxVisitDate}
                  aria-invalid={Boolean(dateError)}
                  aria-describedby={dateError ? 'lounge-date-error' : 'lounge-date-hint'}
                  onChange={(event) => setVisitDate(event.target.value)}
                  className="catalog-input"
                />
              </div>

              <div>
                <span
                  id="lounge-adults-label"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                >
                  {isArabic ? 'البالغون' : 'Adults'}
                </span>
                <div
                  className={styles.stepper}
                  role="group"
                  aria-labelledby="lounge-adults-label"
                >
                  <button
                    type="button"
                    data-testid="adults-decrement"
                    disabled={adults <= MIN_ADULTS}
                    onClick={() => setAdults((v) => Math.max(MIN_ADULTS, v - 1))}
                    aria-label={isArabic ? 'تقليل عدد البالغين' : 'Decrease adults'}
                    className={styles.stepperBtn}
                  >
                    <MinusIcon size={15} aria-hidden />
                  </button>
                  <span data-testid="adults-count" className={styles.stepperValue}>
                    {adults}
                  </span>
                  <button
                    type="button"
                    data-testid="adults-increment"
                    disabled={adults >= MAX_ADULTS || totalGuests >= MAX_TOTAL_GUESTS}
                    onClick={() =>
                      setAdults((v) =>
                        totalGuests < MAX_TOTAL_GUESTS ? Math.min(MAX_ADULTS, v + 1) : v,
                      )
                    }
                    aria-label={isArabic ? 'زيادة عدد البالغين' : 'Increase adults'}
                    className={styles.stepperBtn}
                  >
                    <PlusIcon size={15} aria-hidden />
                  </button>
                </div>
              </div>

              <div>
                <span
                  id="lounge-children-label"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                >
                  {isArabic ? 'الأطفال' : 'Children'}
                </span>
                <div
                  className={styles.stepper}
                  role="group"
                  aria-labelledby="lounge-children-label"
                >
                  <button
                    type="button"
                    data-testid="children-decrement"
                    disabled={children <= MIN_CHILDREN}
                    onClick={() => setChildren((v) => Math.max(MIN_CHILDREN, v - 1))}
                    aria-label={isArabic ? 'تقليل عدد الأطفال' : 'Decrease children'}
                    className={styles.stepperBtn}
                  >
                    <MinusIcon size={15} aria-hidden />
                  </button>
                  <span data-testid="children-count" className={styles.stepperValue}>
                    {children}
                  </span>
                  <button
                    type="button"
                    data-testid="children-increment"
                    disabled={children >= MAX_CHILDREN || totalGuests >= MAX_TOTAL_GUESTS}
                    onClick={() =>
                      setChildren((v) =>
                        totalGuests < MAX_TOTAL_GUESTS ? Math.min(MAX_CHILDREN, v + 1) : v,
                      )
                    }
                    aria-label={isArabic ? 'زيادة عدد الأطفال' : 'Increase children'}
                    className={styles.stepperBtn}
                  >
                    <PlusIcon size={15} aria-hidden />
                  </button>
                </div>
              </div>
            </div>

            <p id="lounge-date-hint" className="mt-2.5 text-xs text-ink-500">
              {isArabic
                ? `إجمالي الضيوف: ${totalGuests} من ${MAX_TOTAL_GUESTS} (معاينة متاحة حتى ${maxVisitDate}).`
                : `Total party size: ${totalGuests} of ${MAX_TOTAL_GUESTS} guests (preview window through ${maxVisitDate}).`}
            </p>

            {dateError ? (
              <div
                id="lounge-date-error"
                data-testid="lounge-date-error"
                role="alert"
                className={styles.validationError}
              >
                <p className="font-semibold">{dateError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetToDefaultDate}
                  className="mt-2.5"
                >
                  {isArabic ? 'استخدام تاريخ الغد' : 'Use tomorrow’s date'}
                </Button>
              </div>
            ) : isLoading ? (
              <div className="mt-5" data-testid="lounge-preview-loading">
                <StatePanel
                  variant="loading"
                  title={isArabic ? 'جارٍ تحميل خيارات المعاينة…' : 'Loading preview visit options…'}
                />
              </div>
            ) : adapterError && errorCopy ? (
              <div className="mt-5" data-testid="lounge-preview-error">
                <StatePanel
                  variant="error"
                  title={errorCopy.title}
                  description={errorCopy.description}
                  actionLabel={
                    adapterError.retryable ? (isArabic ? 'إعادة المحاولة' : 'Try again') : undefined
                  }
                  onAction={adapterError.retryable ? handleRetry : undefined}
                />
              </div>
            ) : previewData ? (
              <>
                {availableCount === 0 ? (
                  <div
                    role="status"
                    data-testid="lounge-all-unavailable"
                    className={styles.validationError}
                  >
                    <p className="font-semibold">
                      {isArabic
                        ? 'لا توجد خيارات معاينة متاحة للاختيار لهذه الصالة حالياً.'
                        : 'No selectable preview options are currently available for this lounge.'}
                    </p>
                  </div>
                ) : null}

                <div
                  className={styles.optionsList}
                  role="radiogroup"
                  aria-label={isArabic ? 'خيارات الزيارة التجريبية' : 'Mock visit options'}
                >
                  {previewData.options.map((option) => {
                    const isUnavailable = option.status === 'unavailable'
                    const isSelected = !isUnavailable && selectedOptionId === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-disabled={isUnavailable}
                        disabled={isUnavailable}
                        data-testid="lounge-visit-option"
                        data-option-code={option.code}
                        data-option-status={option.status}
                        onClick={() => {
                          if (!isUnavailable) setSelectedOptionId(option.id)
                        }}
                        className={cn(
                          styles.optionCard,
                          isSelected && styles.optionSelected,
                          isUnavailable && styles.optionUnavailable,
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-base font-semibold text-ink-900">{option.title}</p>
                            <p className="mt-0.5 text-xs font-medium text-ink-500">
                              {option.windowLabel}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={cn(
                                styles.statusPill,
                                isUnavailable ? styles.statusUnavailable : styles.statusAvailable,
                              )}
                            >
                              {option.statusLabel}
                            </span>
                            {option.indicativeUnitPriceAed != null ? (
                              <span className="inline-flex items-center gap-1 text-sm font-bold text-ink-900">
                                <DirhamIcon size={13} aria-hidden />
                                <span>
                                  {option.indicativeUnitPriceAed.toLocaleString(
                                    isArabic ? 'ar-AE' : 'en-AE',
                                  )}
                                </span>
                                <span className="text-xs font-normal text-ink-500">
                                  {isArabic ? '/ ضيف (إرشادي)' : '/ guest (indicative)'}
                                </span>
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <p className="mt-2 text-sm text-ink-700">{option.description}</p>

                        {isUnavailable && option.unavailableReason ? (
                          <p className="mt-2 text-xs font-semibold text-[#8c1d1d]">
                            {option.unavailableReason}
                          </p>
                        ) : null}

                        <ul className="mt-2.5 flex flex-wrap gap-2">
                          {option.includedHighlights.map((highlight) => (
                            <li
                              key={highlight}
                              className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-ink-700"
                            >
                              {highlight}
                            </li>
                          ))}
                        </ul>
                      </button>
                    )
                  })}
                </div>
              </>
            ) : null}
          </div>

          {/* Right column: Indicative Summary */}
          <aside
            data-testid="lounge-indicative-summary"
            aria-live="polite"
            className={cn(styles.panel, styles.summarySticky)}
          >
            <Typography variant="h5" as="h3" className="text-ink-900">
              {isArabic ? 'الملخص الإرشادي التجريبي' : 'Indicative Preview Summary'}
            </Typography>

            {indicativeSummary ? (
              <div className="mt-4">
                <div className={styles.summaryRow}>
                  <span className="text-ink-500">{isArabic ? 'الصالة' : 'Lounge'}</span>
                  <strong className="font-semibold text-ink-900">
                    {indicativeSummary.loungeName}
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className="text-ink-500">{isArabic ? 'تاريخ المعاينة' : 'Preview date'}</span>
                  <strong className="font-semibold text-ink-900">
                    {indicativeSummary.visitDate}
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className="text-ink-500">{isArabic ? 'عدد الضيوف' : 'Party size'}</span>
                  <strong className="font-semibold text-ink-900">
                    {isArabic
                      ? `${indicativeSummary.adults} بالغ، ${indicativeSummary.children} طفل (${indicativeSummary.totalGuests})`
                      : `${indicativeSummary.adults} adult${indicativeSummary.adults === 1 ? '' : 's'}, ${indicativeSummary.children} child${indicativeSummary.children === 1 ? '' : 'ren'} (${indicativeSummary.totalGuests} total)`}
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className="text-ink-500">{isArabic ? 'الخيار المختار' : 'Selected option'}</span>
                  <strong className="text-end font-semibold text-ink-900">
                    {indicativeSummary.optionTitle}
                  </strong>
                </div>

                <div className={styles.summaryTotal}>
                  <span className="text-sm font-semibold text-ink-700">
                    {isArabic ? 'التقدير الإرشادي (تجريبي)' : 'Indicative estimate'}
                  </span>
                  <strong
                    data-testid="indicative-total"
                    className="inline-flex items-center gap-1.5 text-xl font-bold text-brand-800"
                  >
                    <DirhamIcon size={16} aria-hidden />
                    <span>
                      {indicativeSummary.indicativeTotalAed.toLocaleString(
                        isArabic ? 'ar-AE' : 'en-AE',
                      )}
                    </span>
                  </strong>
                </div>

                <p className="mt-3 text-xs text-ink-500">{indicativeSummary.disclaimer}</p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="primary"
                    data-testid="lounge-add-preview-cart"
                    onClick={() => {
                      const unitPrice =
                        indicativeSummary.totalGuests > 0
                          ? Math.round(
                              indicativeSummary.indicativeTotalAed / indicativeSummary.totalGuests,
                            )
                          : indicativeSummary.indicativeTotalAed
                      const outcome = addPreviewItem(
                        {
                          id: `cart-lounge-${lounge.slug}`,
                          kind: 'lounge',
                          kindLabel: isArabic ? 'صالة المطار' : 'Airport Lounge',
                          airportCode: 'AUH',
                          title: indicativeSummary.loungeName,
                          subtitle: `${indicativeSummary.optionTitle} · ${indicativeSummary.visitDate}`,
                          href: `/services/lounges/${lounge.slug}`,
                          unitPriceAed: unitPrice,
                          currency: 'AED',
                          quantity: indicativeSummary.totalGuests,
                          minQuantity: 1,
                          maxQuantity: 6,
                          unitLabel: isArabic ? 'ضيف' : 'guest',
                          status: 'preview_available',
                          statusLabel: isArabic ? 'متوفر في المعاينة' : 'Mock Available',
                          fulfillmentNote: `${lounge.location.concourseLabel} (${lounge.location.zoneLabel})`,
                        },
                        locale,
                      )
                      setCartFeedback(
                        outcome.ok
                          ? isArabic
                            ? 'تمت إضافة اختيار الصالة إلى معاينة السلة.'
                            : 'Added lounge selection to preview cart.'
                          : outcome.message,
                      )
                    }}
                  >
                    {isArabic ? 'إضافة الصالة إلى معاينة السلة' : 'Add lounge preview to cart'}
                  </Button>
                  <LinkButton href="/cart" variant="outline" data-testid="lounge-view-preview-cart">
                    {isArabic ? 'عرض معاينة السلة' : 'View preview cart'}
                  </LinkButton>
                </div>
                {cartFeedback ? (
                  <p
                    role="status"
                    aria-live="polite"
                    data-testid="lounge-cart-feedback"
                    className="mt-2 text-xs font-semibold text-brand-800"
                  >
                    {cartFeedback}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink-500">
                {isArabic
                  ? 'اختر تاريخاً صالحاً وخيار زيارة متاحاً لعرض الملخص الإرشادي التجريبي.'
                  : 'Select a valid visit date and an available preview option to view an indicative summary.'}
              </p>
            )}

            <div className={styles.noticeBox}>
              <p className="font-semibold text-brand-800">
                {isArabic
                  ? 'معاينة فقط — بدون حجز أو سلة أو دفع'
                  : 'Preview only — no booking, cart, or payment'}
              </p>
              <p className="mt-1">
                {isArabic
                  ? 'لا يتم التحقق من الأهلية أو حجز المقاعد أو جمع بيانات جواز السفر في معاينة FE-007. سيتم ربط الحجز الفعلي بعد اعتماد عقود المرحلة 4.'
                  : 'No eligibility decisions, live seat holds, cart additions, payments, or passport collection take place in FE-007. Real reservations await Phase 4 backend contracts.'}
              </p>
            </div>
          </aside>
        </div>
      </Container>
    </section>
  )
}
