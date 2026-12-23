import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { BusIcon, ClockIcon, DirhamIcon } from '@/components/icons'
import { Button, LinkButton } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import { buildShuttleCartLineId } from '@/lib/adapters/mixed-cart-adapter'
import { usePreviewCart } from '@/lib/context/PreviewCartContext'
import {
  DEFAULT_SHUTTLE_TIMEOUT_MS,
  MAX_PREVIEW_PASSENGERS,
  MIN_PREVIEW_PASSENGERS,
  createShuttleDiscoveryAdapter,
  getMockDeparturesForRoute,
  getSelectionDirectionLabel,
  getSupportedSelectionDirections,
  validateShuttlePassengerCount,
  type MockShuttleAdapterOptions,
  type ShuttleAdapterErrorDetail,
  type ShuttleDepartureOption,
  type ShuttleDiscoveryAdapter,
  type ShuttleRoute,
  type ShuttleSelectionDirection,
  type ShuttleSelectionSummary,
} from '@/lib/adapters/shuttle-adapter'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type ShuttleSelectionPreviewProps = {
  locale: Locale
  route: ShuttleRoute
  isMockData: boolean
  adapter?: ShuttleDiscoveryAdapter
}

export function ShuttleSelectionPreview({
  locale,
  route,
  isMockData,
  adapter: providedAdapter,
}: ShuttleSelectionPreviewProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'
  const passengerInputId = useId()
  const passengerErrorId = useId()
  const passengerHintId = useId()

  const supportedDirections = useMemo(
    () => getSupportedSelectionDirections(route.direction),
    [route.direction],
  )
  const initialDirection: ShuttleSelectionDirection = supportedDirections[0] ?? 'from_airport'

  // Page-memory-only selection state (no browser storage, cookies, or traveler PII)
  const [direction, setDirection] = useState<ShuttleSelectionDirection>(initialDirection)
  const [departures, setDepartures] = useState<ShuttleDepartureOption[]>(() =>
    getMockDeparturesForRoute(locale, route, initialDirection),
  )
  const [selectedDepartureId, setSelectedDepartureId] = useState<string>(() => {
    const initialSlots = getMockDeparturesForRoute(locale, route, initialDirection)
    return initialSlots.find((slot) => slot.availability === 'preview_available')?.id ?? ''
  })
  const [passengerText, setPassengerText] = useState<string>('1')
  const [passengerError, setPassengerError] = useState<string | null>(null)
  const [slotNotice, setSlotNotice] = useState<string | null>(null)
  const [departuresLoading, setDeparturesLoading] = useState<boolean>(false)
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false)
  const [adapterError, setAdapterError] = useState<ShuttleAdapterErrorDetail | null>(null)
  const [summary, setSummary] = useState<ShuttleSelectionSummary | null>(null)
  const [cartFeedback, setCartFeedback] = useState<string | null>(null)
  const [simRetryConsumed, setSimRetryConsumed] = useState<boolean>(false)
  const { addPreviewItem } = usePreviewCart()

  const abortRef = useRef<AbortController | null>(null)
  const summaryHeadingRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    if (summary) {
      summaryHeadingRef.current?.focus()
    }
  }, [summary])

  // Reset in-memory state when navigating to a different route slug or locale
  useEffect(() => {
    const nextDir = getSupportedSelectionDirections(route.direction)[0] ?? 'from_airport'
    const nextSlots = getMockDeparturesForRoute(locale, route, nextDir)
    setDirection(nextDir)
    setDepartures(nextSlots)
    setSelectedDepartureId(
      nextSlots.find((slot) => slot.availability === 'preview_available')?.id ?? '',
    )
    setPassengerText('1')
    setPassengerError(null)
    setSlotNotice(null)
    setAdapterError(null)
    setSummary(null)
    setSimRetryConsumed(false)
  }, [locale, route])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const getActiveAdapter = useCallback(
    (bypassSimulation = false): ShuttleDiscoveryAdapter => {
      if (providedAdapter) return providedAdapter
      if (!isMockData) return createShuttleDiscoveryAdapter('live')

      const simParam =
        !bypassSimulation && !simRetryConsumed && typeof router.query.previewSim === 'string'
          ? router.query.previewSim.trim().toLowerCase()
          : ''

      const mockOptions: MockShuttleAdapterOptions = {}
      if (simParam === 'timeout') {
        mockOptions.simulateError = 'TIMEOUT'
        mockOptions.simulatedDelayMs = 40
      } else if (simParam === 'unavailable') {
        mockOptions.simulateError = 'UNAVAILABLE'
        mockOptions.simulatedDelayMs = 40
      }
      return createShuttleDiscoveryAdapter('mock', mockOptions)
    },
    [isMockData, providedAdapter, router.query.previewSim, simRetryConsumed],
  )

  const handleDirectionChange = useCallback(
    async (nextDirection: ShuttleSelectionDirection) => {
      if (!supportedDirections.includes(nextDirection)) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setDirection(nextDirection)
      setSlotNotice(null)
      setAdapterError(null)
      setSummary(null)
      setDeparturesLoading(true)

      const activeAdapter = getActiveAdapter()
      const result = await activeAdapter.getSelectionDepartures(locale, route.slug, nextDirection, {
        timeoutMs: DEFAULT_SHUTTLE_TIMEOUT_MS,
        signal: controller.signal,
      })

      if (controller.signal.aborted) return
      setDeparturesLoading(false)

      if (!result.ok) {
        setAdapterError(result.error)
        return
      }

      setDepartures(result.data)
      setSelectedDepartureId(
        result.data.find((slot) => slot.availability === 'preview_available')?.id ?? '',
      )
    },
    [getActiveAdapter, locale, route.slug, supportedDirections],
  )

  const handleDepartureSelect = (slot: ShuttleDepartureOption) => {
    setAdapterError(null)
    setSummary(null)
    if (slot.availability !== 'preview_available') {
      setSlotNotice(
        isArabic
          ? `موعد ${slot.time} غير متوفر في المعاينة التجريبية. يرجى اختيار موعد متاح آخر.`
          : `The ${slot.time} mock departure is unavailable in preview. Please choose an available departure slot.`,
      )
      return
    }
    setSlotNotice(null)
    setSelectedDepartureId(slot.id)
  }

  const updatePassengerValue = (rawValue: string) => {
    setPassengerText(rawValue)
    setSummary(null)
    setAdapterError(null)
    const trimmed = rawValue.trim()
    if (!trimmed) {
      setPassengerError(
        isArabic
          ? `يرجى إدخال عدد المسافرين (${MIN_PREVIEW_PASSENGERS} إلى ${MAX_PREVIEW_PASSENGERS}).`
          : `Enter a passenger count between ${MIN_PREVIEW_PASSENGERS} and ${MAX_PREVIEW_PASSENGERS}.`,
      )
      return
    }
    const validation = validateShuttlePassengerCount(Number(trimmed), locale)
    setPassengerError(validation.valid ? null : validation.message)
  }

  const handleStepPassengers = (delta: number) => {
    const parsed = Number.parseInt(passengerText, 10)
    const base = Number.isFinite(parsed) ? parsed : MIN_PREVIEW_PASSENGERS
    const next = Math.min(MAX_PREVIEW_PASSENGERS, Math.max(MIN_PREVIEW_PASSENGERS, base + delta))
    updatePassengerValue(String(next))
  }

  const generatePreviewSummary = useCallback(
    async (bypassSimulation = false) => {
      setSlotNotice(null)
      setAdapterError(null)

      const trimmed = passengerText.trim()
      const validation = validateShuttlePassengerCount(
        trimmed === '' ? Number.NaN : Number(trimmed),
        locale,
      )
      if (!validation.valid) {
        setPassengerError(validation.message)
        setSummary(null)
        return
      }
      setPassengerError(null)

      if (!selectedDepartureId) {
        setSlotNotice(
          isArabic
            ? 'لا يوجد موعد مغادرة متاح محدد لهذا المسار.'
            : 'Select an available mock departure before previewing the summary.',
        )
        setSummary(null)
        return
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setSummaryLoading(true)

      const activeAdapter = getActiveAdapter(bypassSimulation)
      const result = await activeAdapter.buildSelectionSummary(
        locale,
        {
          routeSlug: route.slug,
          direction,
          departureId: selectedDepartureId,
          passengers: validation.count,
        },
        {
          timeoutMs: DEFAULT_SHUTTLE_TIMEOUT_MS,
          signal: controller.signal,
        },
      )

      if (controller.signal.aborted) return
      setSummaryLoading(false)

      if (!result.ok) {
        setSummary(null)
        if (result.error.code === 'INVALID_INPUT') {
          setPassengerError(result.error.message)
        } else if (result.error.code === 'DEPARTURE_UNAVAILABLE') {
          setSlotNotice(result.error.message)
        } else {
          setAdapterError(result.error)
        }
        return
      }

      setSummary(result.data)
    },
    [direction, getActiveAdapter, locale, passengerText, route.slug, selectedDepartureId],
  )

  const handleReset = () => {
    abortRef.current?.abort()
    const defaultDir = supportedDirections[0] ?? 'from_airport'
    const defaultSlots = getMockDeparturesForRoute(locale, route, defaultDir)
    setDirection(defaultDir)
    setDepartures(defaultSlots)
    setSelectedDepartureId(
      defaultSlots.find((slot) => slot.availability === 'preview_available')?.id ?? '',
    )
    setPassengerText('1')
    setPassengerError(null)
    setSlotNotice(null)
    setAdapterError(null)
    setSummary(null)
    setDeparturesLoading(false)
    setSummaryLoading(false)
  }

  const handleRetryAfterError = () => {
    setSimRetryConsumed(true)
    void generatePreviewSummary(true)
  }

  const parsedPassengers = Number.parseInt(passengerText, 10)
  const canDecrement = Number.isFinite(parsedPassengers) && parsedPassengers > MIN_PREVIEW_PASSENGERS
  const canIncrement = Number.isFinite(parsedPassengers) && parsedPassengers < MAX_PREVIEW_PASSENGERS
  const hasAnyAvailableDeparture = departures.some(
    (slot) => slot.availability === 'preview_available',
  )

  return (
    <section
      id="shuttle-selection-preview"
      aria-labelledby="shuttle-selection-heading"
      className="shuttle-selection-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
            <BusIcon size={13} aria-hidden />
            {isArabic ? 'معاينة اختيار الحافلة (تجريبي)' : 'Shuttle Selection Preview (Mock)'}
          </span>
          <Typography variant="h4" as="h2" id="shuttle-selection-heading" className="mt-2 text-ink-900">
            {isArabic ? 'جرّب اختيار رحلتك الاسترشادية' : 'Preview Your Shuttle Selection'}
          </Typography>
          <p className="mt-1 text-sm text-ink-600">
            {isArabic
              ? 'اختر الاتجاه وموعد المغادرة التجريبي وعدد المسافرين لعرض ملخص استرشادي مؤقت في ذاكرة الصفحة فقط.'
              : 'Choose a travel direction, mock departure, and passenger count to view an indicative summary kept in page memory only.'}
          </p>
        </div>
        <span className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-900">
          {isArabic ? 'بدون حجز أو دفع' : 'No reservation or payment'}
        </span>
      </div>

      {route.status === 'unavailable_preview' || route.schedulePreview.length === 0 ? (
        <div className="mt-5">
          <StatePanel
            variant="empty"
            title={
              isArabic
                ? 'لا توجد مواعيد مغادرة متاحة للمعاينة حالياً'
                : 'No mock departures available for selection'
            }
            description={
              isArabic
                ? 'هذا المسار معروض كغير متوفر مؤقتاً في بيانات المعاينة. يرجى استكشاف مسارات الحافلات الأخرى.'
                : 'This route has no active mock departures in the preview dataset. Select another shuttle corridor to preview.'
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Step 1: Direction */}
          <fieldset className="shuttle-selection-group">
            <legend className="shuttle-selection-legend">
              {isArabic ? '1. اتجاه الرحلة' : '1. Travel direction'}
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {(['from_airport', 'to_airport'] as const).map((option) => {
                const isSupported = supportedDirections.includes(option)
                const isSelected = direction === option
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={!isSupported || departuresLoading || summaryLoading}
                    aria-pressed={isSelected}
                    data-direction-option={option}
                    onClick={() => void handleDirectionChange(option)}
                    className={cn(
                      'shuttle-direction-pill',
                      isSelected && 'shuttle-direction-pill--active',
                      !isSupported && 'shuttle-direction-pill--disabled',
                    )}
                  >
                    {getSelectionDirectionLabel(locale, option)}
                  </button>
                )
              })}
            </div>
            {supportedDirections.length === 1 ? (
              <p className="mt-2 text-xs text-ink-500">
                {isArabic
                  ? 'يعمل هذا المسار في اتجاه واحد فقط ضمن جدول المعاينة.'
                  : 'This corridor operates in a single direction in the preview timetable.'}
              </p>
            ) : null}
          </fieldset>

          {/* Step 2: Mock Departure */}
          <fieldset className="shuttle-selection-group" aria-busy={departuresLoading}>
            <legend className="shuttle-selection-legend">
              {isArabic ? '2. موعد المغادرة التجريبي' : '2. Mock departure time'}
            </legend>
            <p className="mt-1 text-xs text-ink-500">
              {isArabic
                ? 'المواعيد التالية تجريبية فقط ولا تمثل توفر مقاعد فعلي.'
                : 'Sample slots only — availability labels are synthetic and do not represent live seat capacity.'}
            </p>

            {departuresLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 rounded-lg border border-line-200 bg-surface-muted p-4 text-sm text-ink-600"
              >
                {isArabic ? 'جاري تحديث مواعيد المغادرة التجريبية…' : 'Loading mock departures…'}
              </div>
            ) : (
              <div className="shuttle-departure-grid mt-3">
                {departures.map((slot) => {
                  const isAvailable = slot.availability === 'preview_available'
                  const isSelected = isAvailable && selectedDepartureId === slot.id
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      aria-pressed={isSelected}
                      aria-disabled={!isAvailable}
                      data-departure-id={slot.id}
                      data-departure-availability={slot.availability}
                      onClick={() => handleDepartureSelect(slot)}
                      className={cn(
                        'shuttle-departure-btn',
                        isSelected && 'shuttle-departure-btn--selected',
                        !isAvailable && 'shuttle-departure-btn--unavailable',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-base font-bold text-ink-900">
                          <ClockIcon size={14} aria-hidden />
                          {slot.time}
                        </span>
                        <span
                          className={cn(
                            'shuttle-status-pill',
                            isAvailable
                              ? 'shuttle-status-pill--scheduled'
                              : 'shuttle-status-pill--unavailable',
                          )}
                        >
                          {slot.availabilityLabel}
                        </span>
                      </span>
                      <span className="mt-1.5 block text-xs text-ink-600">{slot.boardingBay}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {slotNotice ? (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
              >
                {slotNotice}
              </div>
            ) : null}
          </fieldset>

          {/* Step 3: Passenger count */}
          <div className="shuttle-selection-group">
            <label htmlFor={passengerInputId} className="shuttle-selection-legend block">
              {isArabic ? '3. عدد المسافرين (حد المعاينة)' : '3. Passenger count (preview limit)'}
            </label>
            <p id={passengerHintId} className="mt-1 text-xs text-ink-500">
              {isArabic
                ? `اختر بين ${MIN_PREVIEW_PASSENGERS} و ${MAX_PREVIEW_PASSENGERS} مسافرين. لا يتم طلب أي بيانات شخصية للمسافرين.`
                : `Choose between ${MIN_PREVIEW_PASSENGERS} and ${MAX_PREVIEW_PASSENGERS} passengers. No passenger personal data is collected.`}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                aria-label={isArabic ? 'تقليل عدد المسافرين' : 'Decrease passengers'}
                disabled={!canDecrement || summaryLoading}
                onClick={() => handleStepPassengers(-1)}
                className="shuttle-stepper-btn"
              >
                −
              </button>
              <input
                id={passengerInputId}
                type="number"
                inputMode="numeric"
                min={MIN_PREVIEW_PASSENGERS}
                max={MAX_PREVIEW_PASSENGERS}
                step={1}
                value={passengerText}
                aria-invalid={Boolean(passengerError)}
                aria-describedby={passengerError ? `${passengerHintId} ${passengerErrorId}` : passengerHintId}
                onChange={(e) => updatePassengerValue(e.target.value)}
                className={cn(
                  'shuttle-passenger-input',
                  passengerError && 'shuttle-passenger-input--error',
                )}
              />
              <button
                type="button"
                aria-label={isArabic ? 'زيادة عدد المسافرين' : 'Increase passengers'}
                disabled={!canIncrement || summaryLoading}
                onClick={() => handleStepPassengers(1)}
                className="shuttle-stepper-btn"
              >
                +
              </button>
            </div>

            {passengerError ? (
              <p
                id={passengerErrorId}
                role="alert"
                className="mt-2 text-xs font-semibold text-red-700"
              >
                {passengerError}
              </p>
            ) : null}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="button"
              variant="primary"
              disabled={!hasAnyAvailableDeparture || departuresLoading || summaryLoading}
              onClick={() => void generatePreviewSummary(false)}
            >
              {summaryLoading
                ? isArabic
                  ? 'جاري إعداد الملخص الاسترشادي…'
                  : 'Preparing indicative summary…'
                : isArabic
                  ? 'معاينة الملخص الاسترشادي'
                  : 'Preview indicative summary'}
            </Button>
            <Button type="button" variant="outline" onClick={handleReset}>
              {isArabic ? 'إعادة تعيين المعاينة' : 'Reset preview'}
            </Button>
          </div>

          {/* Timeout / Unavailable Adapter Error */}
          {adapterError ? (
            <div role="alert" aria-live="assertive" className="mt-4">
              <StatePanel
                variant="error"
                title={
                  adapterError.code === 'TIMEOUT'
                    ? isArabic
                      ? 'انتهت مهلة معاينة الاختيار'
                      : 'Selection preview request timed out'
                    : isArabic
                      ? 'تعذر إنشاء معاينة الاختيار'
                      : 'Selection preview unavailable'
                }
                description={
                  adapterError.code === 'TIMEOUT'
                    ? isArabic
                      ? 'استغرق تحميل معاينة الحافلة وقتاً أطول من المتوقع. يمكنك إعادة المحاولة.'
                      : 'The mock shuttle preview took too long to respond. Please try again.'
                    : adapterError.message
                }
              />
              {adapterError.retryable ? (
                <div className="mt-3">
                  <Button type="button" variant="outline" onClick={handleRetryAfterError}>
                    {isArabic ? 'إعادة المحاولة' : 'Retry preview'}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Indicative Summary */}
          {summary ? (
            <div
              role="region"
              aria-live="polite"
              aria-labelledby="shuttle-summary-heading"
              data-testid="shuttle-indicative-summary"
              className="shuttle-summary-box"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  ref={summaryHeadingRef}
                  tabIndex={-1}
                  id="shuttle-summary-heading"
                  className="fs-h5 font-semibold text-ink-900 focus:outline-2 focus:outline-offset-2 focus:outline-brand-700"
                >
                  {isArabic ? 'الملخص الاسترشادي (معاينة فقط)' : 'Indicative Selection Summary (Preview Only)'}
                </h3>
                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-900">
                  {summary.routeCode}
                </span>
              </div>

              <dl className="mt-4 divide-y divide-line-200 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <dt className="text-ink-500">{isArabic ? 'المسار' : 'Route'}</dt>
                  <dd className="font-semibold text-ink-900">{summary.routeName}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <dt className="text-ink-500">{isArabic ? 'الاتجاه' : 'Direction'}</dt>
                  <dd className="font-semibold text-ink-900">{summary.directionLabel}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <dt className="text-ink-500">{isArabic ? 'نقطة الصعود' : 'Pickup'}</dt>
                  <dd className="font-semibold text-ink-900">{summary.pickupPoint}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <dt className="text-ink-500">{isArabic ? 'نقطة النزول' : 'Drop-off'}</dt>
                  <dd className="font-semibold text-ink-900">{summary.dropoffPoint}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <dt className="text-ink-500">{isArabic ? 'موعد المغادرة التجريبي' : 'Mock departure'}</dt>
                  <dd className="font-semibold text-ink-900">
                    {summary.departureTime} · {summary.boardingBay}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <dt className="text-ink-500">{isArabic ? 'عدد المسافرين' : 'Passengers'}</dt>
                  <dd className="font-semibold text-ink-900">
                    {summary.passengers.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <dt className="font-semibold text-ink-900">
                    {isArabic ? 'الإجمالي الاسترشادي (تجريبي)' : 'Indicative Total (Mock)'}
                  </dt>
                  <dd className="inline-flex items-baseline gap-1 text-lg font-bold text-brand-800">
                    <DirhamIcon size={16} aria-hidden />
                    <span>{summary.indicativeTotalFareAed.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
                    <span className="text-xs font-normal text-ink-500">
                      ({summary.passengers} × {summary.indicativeUnitFareAed} {summary.currency})
                    </span>
                  </dd>
                </div>
              </dl>

              <p
                role="note"
                className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs leading-relaxed text-brand-900"
              >
                {summary.previewDisclaimer}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  data-testid="shuttle-add-preview-cart"
                  onClick={() => {
                    const outcome = addPreviewItem(
                      {
                        id: buildShuttleCartLineId(
                          summary.routeSlug,
                          summary.direction,
                          summary.departureId,
                        ),
                        kind: 'shuttle',
                        kindLabel: isArabic ? 'حافلة المطار إكسبريس' : 'Airport Shuttle',
                        airportCode: 'AUH',
                        title: summary.routeName,
                        subtitle: `${summary.directionLabel} · ${summary.departureTime} · ${summary.boardingBay}`,
                        href: `/services/shuttle/${summary.routeSlug}`,
                        unitPriceAed: summary.indicativeUnitFareAed,
                        currency: 'AED',
                        quantity: summary.passengers,
                        minQuantity: 1,
                        maxQuantity: 6,
                        unitLabel: isArabic ? 'مسافر' : 'passenger',
                        status: 'preview_available',
                        statusLabel: isArabic ? 'متوفر في المعاينة' : 'Mock Available',
                        fulfillmentNote: summary.pickupPoint,
                      },
                      locale,
                    )
                    setCartFeedback(
                      outcome.ok
                        ? isArabic
                          ? 'تمت إضافة اختيار الحافلة إلى معاينة السلة.'
                          : 'Added shuttle selection to preview cart.'
                        : outcome.message,
                    )
                  }}
                >
                  {isArabic ? 'إضافة الحافلة إلى معاينة السلة' : 'Add shuttle preview to cart'}
                </Button>
                <LinkButton href="/cart" variant="outline" data-testid="shuttle-view-preview-cart">
                  {isArabic ? 'عرض معاينة السلة' : 'View preview cart'}
                </LinkButton>
              </div>
              {cartFeedback ? (
                <p
                  role="status"
                  aria-live="polite"
                  data-testid="shuttle-cart-feedback"
                  className="mt-2 text-xs font-semibold text-brand-800"
                >
                  {cartFeedback}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
