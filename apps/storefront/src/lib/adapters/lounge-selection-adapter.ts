import type { Locale } from '../../../../../packages/contracts/src/airport'
import {
  getMockLoungeBySlug,
  type LoungeOperationalStatus,
} from './lounge-adapter.ts'

export type LoungeSelectionAdapterMode = 'mock' | 'live'

export type LoungeSelectionErrorCode =
  | 'INVALID_DATE'
  | 'INVALID_PARTY_SIZE'
  | 'LOUNGE_NOT_FOUND'
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'CONTRACT_NOT_VERIFIED'
  | 'NETWORK_ERROR'

export type LoungeSelectionErrorDetail = {
  code: LoungeSelectionErrorCode
  message: string
  retryable: boolean
}

export type LoungeVisitOptionStatus = 'preview_available' | 'unavailable'

export type LoungePartySize = {
  adults: number
  children: number
}

export type LoungeSelectionRequest = {
  loungeSlug: string
  visitDate: string
  partySize: LoungePartySize
}

export type LoungeVisitOption = {
  id: string
  code: 'standard-3h' | 'extended-6h' | 'family-bundle' | 'quiet-suite'
  title: string
  windowLabel: string
  description: string
  status: LoungeVisitOptionStatus
  statusLabel: string
  unavailableReason?: string
  /** Synthetic indicative amount per guest in AED — NOT live or authoritative pricing. */
  indicativeUnitPriceAed: number | null
  maxGuests: number
  includedHighlights: string[]
}

export type LoungeIndicativeSummary = {
  loungeName: string
  visitDate: string
  optionId: string
  optionTitle: string
  windowLabel: string
  adults: number
  children: number
  totalGuests: number
  currency: 'AED'
  indicativeUnitPriceAed: number
  indicativeTotalAed: number
  isSynthetic: true
  disclaimer: string
}

export type LoungeSelectionPreviewResponse = {
  loungeSlug: string
  loungeName: string
  loungeStatus: LoungeOperationalStatus
  visitDate: string
  partySize: LoungePartySize
  totalGuests: number
  options: LoungeVisitOption[]
  syntheticDisclaimer: string
  eligibilityDisclaimer: string
}

export type LoungeSelectionResult<T> =
  | {
      ok: true
      source: LoungeSelectionAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: LoungeSelectionAdapterMode
      isMockData: boolean
      error: LoungeSelectionErrorDetail
    }

export type LoungeSelectionRequestOptions = {
  /** Bounded timeout in milliseconds (default: 6000ms). */
  timeoutMs?: number
  signal?: AbortSignal
}

export interface LoungeSelectionPreviewAdapter {
  readonly mode: LoungeSelectionAdapterMode
  previewVisitOptions(
    locale: Locale,
    request: LoungeSelectionRequest,
    options?: LoungeSelectionRequestOptions,
  ): Promise<LoungeSelectionResult<LoungeSelectionPreviewResponse>>
}

export const DEFAULT_SELECTION_TIMEOUT_MS = 6000
export const MAX_PREVIEW_HORIZON_DAYS = 180
export const MIN_ADULTS = 1
export const MAX_ADULTS = 8
export const MIN_CHILDREN = 0
export const MAX_CHILDREN = 6
export const MAX_TOTAL_GUESTS = 8

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getDefaultPreviewDate(referenceDate: Date = new Date()): string {
  const tomorrow = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate() + 1,
    ),
  )
  return formatIsoDateUtc(tomorrow)
}

export function getMaxPreviewDate(referenceDate: Date = new Date()): string {
  const limit = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate() + MAX_PREVIEW_HORIZON_DAYS,
    ),
  )
  return formatIsoDateUtc(limit)
}

export type DateValidationResult =
  | { valid: true; normalized: string }
  | { valid: false; reason: 'empty' | 'malformed' | 'past' | 'too_far' }

/**
 * Validates a YYYY-MM-DD preview visit date against calendar validity,
 * non-past constraint, and the 180-day synthetic preview horizon.
 */
export function validateVisitDate(
  visitDate: string,
  referenceDate: Date = new Date(),
): DateValidationResult {
  const trimmed = (visitDate ?? '').trim()
  if (!trimmed) return { valid: false, reason: 'empty' }

  const match = ISO_DATE_PATTERN.exec(trimmed)
  if (!match) return { valid: false, reason: 'malformed' }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(Date.UTC(year, month - 1, day))

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { valid: false, reason: 'malformed' }
  }

  const todayUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  )
  const parsedUtc = parsed.getTime()

  if (parsedUtc < todayUtc) {
    return { valid: false, reason: 'past' }
  }

  const maxUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate() + MAX_PREVIEW_HORIZON_DAYS,
  )
  if (parsedUtc > maxUtc) {
    return { valid: false, reason: 'too_far' }
  }

  return { valid: true, normalized: trimmed }
}

export function getDateValidationMessage(
  reason: 'empty' | 'malformed' | 'past' | 'too_far',
  locale: Locale,
): string {
  const isArabic = locale === 'ar'
  switch (reason) {
    case 'empty':
      return isArabic
        ? 'يرجى اختيار تاريخ زيارة صالح للمعاينة.'
        : 'Please select a preview visit date.'
    case 'malformed':
      return isArabic
        ? 'تنسيق التاريخ غير صالح. استخدم الصيغة YYYY-MM-DD.'
        : 'Invalid date format. Please enter a valid calendar date (YYYY-MM-DD).'
    case 'past':
      return isArabic
        ? 'لا يمكن اختيار تاريخ في الماضي لمعاينة الصالة.'
        : 'Preview visit date cannot be in the past.'
    case 'too_far':
      return isArabic
        ? `تتوفر المعاينة للتواريخ خلال ${MAX_PREVIEW_HORIZON_DAYS} يوماً القادمة فقط.`
        : `Preview options are only shown for dates within the next ${MAX_PREVIEW_HORIZON_DAYS} days.`
  }
}

export function validatePartySize(partySize: LoungePartySize): {
  valid: boolean
  totalGuests: number
} {
  const adults = partySize?.adults
  const children = partySize?.children
  if (
    !Number.isInteger(adults) ||
    !Number.isInteger(children) ||
    adults < MIN_ADULTS ||
    adults > MAX_ADULTS ||
    children < MIN_CHILDREN ||
    children > MAX_CHILDREN
  ) {
    return { valid: false, totalGuests: 0 }
  }
  const totalGuests = adults + children
  if (totalGuests < 1 || totalGuests > MAX_TOTAL_GUESTS) {
    return { valid: false, totalGuests }
  }
  return { valid: true, totalGuests }
}

export function computeIndicativeSummary(
  loungeName: string,
  visitDate: string,
  option: LoungeVisitOption,
  partySize: LoungePartySize,
  locale: Locale,
): LoungeIndicativeSummary | null {
  if (option.status !== 'preview_available' || option.indicativeUnitPriceAed == null) {
    return null
  }
  const partyCheck = validatePartySize(partySize)
  if (!partyCheck.valid) return null

  return {
    loungeName,
    visitDate,
    optionId: option.id,
    optionTitle: option.title,
    windowLabel: option.windowLabel,
    adults: partySize.adults,
    children: partySize.children,
    totalGuests: partyCheck.totalGuests,
    currency: 'AED',
    indicativeUnitPriceAed: option.indicativeUnitPriceAed,
    indicativeTotalAed: option.indicativeUnitPriceAed * partyCheck.totalGuests,
    isSynthetic: true,
    disclaimer:
      locale === 'ar'
        ? 'تقدير إرشادي تجريبي فقط — ليس سعراً حياً ولا تأكيداً للأهلية أو السعة أو الحجز.'
        : 'Indicative synthetic estimate only — not live pricing, eligibility verification, capacity hold, or booking.',
  }
}

/**
 * Enforces a bounded timeout on async selection preview operations and cleans up
 * timers and abort listeners in finally.
 */
export async function withSelectionTimeout<T>(
  work: () => Promise<T>,
  timeoutMs = DEFAULT_SELECTION_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw Object.assign(new Error('Lounge selection request aborted'), {
      code: 'UNAVAILABLE' as const,
    })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            Object.assign(new Error(`Lounge selection preview timed out after ${timeoutMs}ms`), {
              code: 'TIMEOUT' as const,
            }),
          )
        }, timeoutMs)

        if (signal) {
          onAbort = () => {
            reject(
              Object.assign(new Error('Lounge selection request aborted'), {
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

function buildSyntheticVisitOptions(
  loungeSlug: string,
  loungeStatus: LoungeOperationalStatus,
  visitDate: string,
  partySize: LoungePartySize,
  locale: Locale,
): LoungeVisitOption[] {
  const isArabic = locale === 'ar'
  const totalGuests = partySize.adults + partySize.children
  const isLoungeUnavailable = loungeStatus === 'temporarily_unavailable'
  const isSunday = new Date(`${visitDate}T00:00:00Z`).getUTCDay() === 0

  const unavailableStatusLabel = isArabic ? 'غير متاح في المعاينة' : 'Unavailable in preview'
  const availableStatusLabel = isArabic ? 'خيار معاينة تجريبي' : 'Synthetic preview option'

  const loungeClosedReason = isArabic
    ? 'الصالة مغلقة مؤقتاً لأعمال التحديث في البيانات التجريبية.'
    : 'This lounge is marked temporarily unavailable for scheduled refurbishment in the synthetic dataset.'

  const standardPrice = loungeSlug.includes('diamond') ? 320 : 240
  const extendedPrice = loungeSlug.includes('diamond') ? 490 : 380
  const familyPrice = 210

  const options: LoungeVisitOption[] = [
    {
      id: `${loungeSlug}-standard-3h`,
      code: 'standard-3h',
      title: isArabic ? 'معاينة الدخول القياسي (3 ساعات)' : 'Standard Access Preview (3 Hours)',
      windowLabel: isArabic ? 'نافذة معاينة لمدة 3 ساعات' : 'Up to 3-hour preview stay',
      description: isArabic
        ? 'وصول تجريبي لمنطقة الجلوس الرئيسية والبوفيه والواي فاي السريع.'
        : 'Synthetic preview of main lounge seating, buffet refreshments, and high-speed Wi-Fi.',
      status: isLoungeUnavailable ? 'unavailable' : 'preview_available',
      statusLabel: isLoungeUnavailable ? unavailableStatusLabel : availableStatusLabel,
      unavailableReason: isLoungeUnavailable ? loungeClosedReason : undefined,
      indicativeUnitPriceAed: isLoungeUnavailable ? null : standardPrice,
      maxGuests: 8,
      includedHighlights: isArabic
        ? ['بوفيه ومرطبات (تجريبي)', 'واي فاي فائق السرعة', 'شاشات معلومات الرحلات']
        : ['Buffet & refreshments (preview)', 'High-speed Wi-Fi', 'Flight information displays'],
    },
    {
      id: `${loungeSlug}-extended-6h`,
      code: 'extended-6h',
      title: isArabic ? 'معاينة الإقامة الممتدة (6 ساعات)' : 'Extended Stay Preview (6 Hours)',
      windowLabel: isArabic ? 'نافذة معاينة لمدة 6 ساعات' : 'Up to 6-hour preview stay',
      description: isArabic
        ? 'خيار تجريبي للرحلات الطويلة وفترات الانتظار الممتدة داخل مبنى المسافرين.'
        : 'Synthetic preview designed for longer layovers and extended pre-departure stays.',
      status: isLoungeUnavailable || totalGuests > 6 ? 'unavailable' : 'preview_available',
      statusLabel:
        isLoungeUnavailable || totalGuests > 6 ? unavailableStatusLabel : availableStatusLabel,
      unavailableReason: isLoungeUnavailable
        ? loungeClosedReason
        : totalGuests > 6
          ? isArabic
            ? 'خيار الإقامة الممتدة التجريبي محدود بحد أقصى 6 ضيوف.'
            : 'Synthetic extended-stay preview is capped at 6 guests per party.'
          : undefined,
      indicativeUnitPriceAed: isLoungeUnavailable || totalGuests > 6 ? null : extendedPrice,
      maxGuests: 6,
      includedHighlights: isArabic
        ? ['إقامة إرشادية حتى 6 ساعات', 'أولوية استخدام مرافق الانتعاش (تجريبي)', 'مناطق جلوس هادئة']
        : ['Indicative stay up to 6 hours', 'Refreshment & lounge access (preview)', 'Quiet seating areas'],
    },
    {
      id: `${loungeSlug}-quiet-suite`,
      code: 'quiet-suite',
      title: isArabic ? 'معاينة الجناح الهادئ الخاص' : 'Private Quiet Suite Preview',
      windowLabel: isArabic ? 'نافذة معاينة لمدة 3 ساعات (حد أقصى ضيفان)' : '3-hour preview (max 2 guests)',
      description: isArabic
        ? 'مساحة راحة هادئة ومعزولة صوتياً للمسافرين الأفراد أو الثنائيين.'
        : 'Sound-insulated quiet rest room preview for solo travelers or pairs.',
      status: 'unavailable',
      statusLabel: unavailableStatusLabel,
      unavailableReason: isLoungeUnavailable
        ? loungeClosedReason
        : totalGuests > 2
          ? isArabic
            ? 'الجناح الهادئ الخاص يستوعب ضيفين كحد أقصى (العدد المختار أكبر من السعة).'
            : 'Private Quiet Suite preview accommodates up to 2 guests (selected party exceeds preview limit).'
          : isSunday
            ? isArabic
              ? 'غير متاح في معاينة أيام الأحد (مثال لحالة عدم التوفر).'
              : 'Not available on Sunday preview dates (synthetic unavailable option example).'
            : isArabic
              ? 'خيار غير متاح حالياً في بيانات المعاينة (بانتظار تكامل السعة الحية في المرحلة 4).'
              : 'Currently unavailable in synthetic preview data (pending Phase 4 live slot capacity integration).',
      indicativeUnitPriceAed: null,
      maxGuests: 2,
      includedHighlights: isArabic
        ? ['مساحة خاصة معزولة صوتياً', 'يتطلب تحققاً حياً من السعة في المرحلة 4']
        : ['Private sound-insulated space', 'Requires live Phase 4 capacity contract'],
    },
  ]

  if (partySize.children > 0 || loungeSlug.includes('family') || loungeSlug.includes('salam')) {
    const familyUnavailable = isLoungeUnavailable || totalGuests < 2
    options.splice(2, 0, {
      id: `${loungeSlug}-family-bundle`,
      code: 'family-bundle',
      title: isArabic ? 'معاينة باقة العائلة (3 ساعات)' : 'Family Visit Preview (3 Hours)',
      windowLabel: isArabic ? 'نافذة معاينة عائلية لمدة 3 ساعات' : '3-hour family preview stay',
      description: isArabic
        ? 'جلسات عائلية مريحة بالقرب من منطقة الأطفال مع بوفيه مناسب لجميع الأعمار.'
        : 'Family-friendly seating preview near children’s corners with all-ages buffet options.',
      status: familyUnavailable ? 'unavailable' : 'preview_available',
      statusLabel: familyUnavailable ? unavailableStatusLabel : availableStatusLabel,
      unavailableReason: isLoungeUnavailable
        ? loungeClosedReason
        : totalGuests < 2
          ? isArabic
            ? 'تتطلب باقة العائلة التجريبية ضيفين على الأقل.'
            : 'Synthetic family preview requires at least 2 guests.'
          : undefined,
      indicativeUnitPriceAed: familyUnavailable ? null : familyPrice,
      maxGuests: 8,
      includedHighlights: isArabic
        ? ['جلسات عائلية قريبة من منطقة الألعاب', 'خيارات طعام مناسبة للأطفال (تجريبي)']
        : ['Family seating near play corners', 'Kid-friendly buffet options (preview)'],
    })
  }

  return options
}

function classifySelectionError(error: unknown): LoungeSelectionErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Lounge selection preview error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'INVALID_DATE') return { code: 'INVALID_DATE', message, retryable: false }
    if (code === 'INVALID_PARTY_SIZE') {
      return { code: 'INVALID_PARTY_SIZE', message, retryable: false }
    }
    if (code === 'LOUNGE_NOT_FOUND') return { code: 'LOUNGE_NOT_FOUND', message, retryable: false }
    if (code === 'CONTRACT_NOT_VERIFIED') {
      return { code: 'CONTRACT_NOT_VERIFIED', message, retryable: false }
    }
    if (code === 'NETWORK_ERROR') return { code: 'NETWORK_ERROR', message, retryable: true }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message:
      error instanceof Error
        ? error.message
        : 'Lounge selection preview service is temporarily unavailable',
    retryable: true,
  }
}

export type MockLoungeSelectionOptions = {
  /** Optional simulated delay in ms for loading/timeout tests. */
  simulatedDelayMs?: number
  /** Optional simulated error code for error/timeout tests. */
  simulateError?: Exclude<
    LoungeSelectionErrorCode,
    'INVALID_DATE' | 'INVALID_PARTY_SIZE' | 'LOUNGE_NOT_FOUND'
  >
  /** Optional reference date for deterministic date validation tests. */
  referenceDate?: Date
}

/**
 * Local development and CI synthetic lounge selection preview adapter.
 * Never performs real reservations, eligibility checks, payments, or cart mutations.
 */
export class MockLoungeSelectionPreviewAdapter implements LoungeSelectionPreviewAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockLoungeSelectionOptions

  constructor(options: MockLoungeSelectionOptions = {}) {
    this.options = options
  }

  async previewVisitOptions(
    locale: Locale,
    request: LoungeSelectionRequest,
    requestOptions?: LoungeSelectionRequestOptions,
  ): Promise<LoungeSelectionResult<LoungeSelectionPreviewResponse>> {
    const dateCheck = validateVisitDate(request.visitDate, this.options.referenceDate)
    if (!dateCheck.valid) {
      return {
        ok: false,
        source: 'mock',
        isMockData: true,
        error: {
          code: 'INVALID_DATE',
          message: getDateValidationMessage(dateCheck.reason, locale),
          retryable: false,
        },
      }
    }

    const partyCheck = validatePartySize(request.partySize)
    if (!partyCheck.valid) {
      return {
        ok: false,
        source: 'mock',
        isMockData: true,
        error: {
          code: 'INVALID_PARTY_SIZE',
          message:
            locale === 'ar'
              ? `يرجى اختيار عدد ضيوف صالح (من 1 إلى ${MAX_TOTAL_GUESTS} ضيوف، وبحد أدنى بالغ واحد).`
              : `Please choose a valid party size (1–${MAX_TOTAL_GUESTS} total guests, at least 1 adult).`,
          retryable: false,
        },
      }
    }

    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_SELECTION_TIMEOUT_MS
    try {
      const data = await withSelectionTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated lounge selection error: ${this.options.simulateError}`),
              { code: this.options.simulateError },
            )
          }
          const lounge = getMockLoungeBySlug(locale, request.loungeSlug)
          if (!lounge) {
            throw Object.assign(new Error(`Unknown lounge slug: ${request.loungeSlug}`), {
              code: 'LOUNGE_NOT_FOUND' as const,
            })
          }

          const visitOptions = buildSyntheticVisitOptions(
            lounge.slug,
            lounge.status,
            dateCheck.normalized,
            request.partySize,
            locale,
          )

          return {
            loungeSlug: lounge.slug,
            loungeName: lounge.name,
            loungeStatus: lounge.status,
            visitDate: dateCheck.normalized,
            partySize: { ...request.partySize },
            totalGuests: partyCheck.totalGuests,
            options: visitOptions,
            syntheticDisclaimer:
              locale === 'ar'
                ? 'معاينة اختيار تجريبية — جميع الخيارات والأسعار الإرشادية بيانات افتراضية ولا تمثل حجزاً أو سعة مباشرة.'
                : 'Synthetic selection preview — all visit options and indicative estimates are mock data and do not represent live capacity or a reservation.',
            eligibilityDisclaimer:
              locale === 'ar'
                ? 'لا يتم اتخاذ أي قرارات أهلية أو جمع بيانات جواز السفر أو الدفع أو الإضافة إلى السلة في هذه المرحلة.'
                : 'No eligibility decisions, passport collection, cart additions, or payments occur in this preview.',
          }
        },
        timeoutMs,
        requestOptions?.signal,
      )

      return { ok: true, source: 'mock', isMockData: true, data }
    } catch (error) {
      return {
        ok: false,
        source: 'mock',
        isMockData: true,
        error: classifySelectionError(error),
      }
    }
  }
}

/**
 * Live lounge selection adapter placeholder.
 * Fails closed without inventing booking, capacity, or eligibility endpoints
 * until Phase 4 backend booking contracts are approved and verified.
 */
export class PendingLiveLoungeSelectionAdapter implements LoungeSelectionPreviewAdapter {
  readonly mode = 'live' as const

  previewVisitOptions(): Promise<LoungeSelectionResult<LoungeSelectionPreviewResponse>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'CONTRACT_NOT_VERIFIED',
        message:
          'Live lounge availability and selection require approved Phase 4 booking, capacity, and eligibility contracts.',
        retryable: false,
      },
    })
  }
}

export function resolveLoungeSelectionMode(envValue?: string): LoungeSelectionAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createLoungeSelectionPreviewAdapter(
  mode: LoungeSelectionAdapterMode = resolveLoungeSelectionMode(
    process.env.LOUNGE_SELECTION_ADAPTER_MODE,
  ),
  mockOptions?: MockLoungeSelectionOptions,
): LoungeSelectionPreviewAdapter {
  if (mode === 'live') {
    return new PendingLiveLoungeSelectionAdapter()
  }
  return new MockLoungeSelectionPreviewAdapter(mockOptions)
}
