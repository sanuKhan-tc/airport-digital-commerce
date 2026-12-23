import type { Locale } from '../../../../../packages/contracts/src/airport'

export type AccountAdapterMode = 'mock' | 'live'

export type AccountAdapterErrorCode =
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'IDENTITY_CONTRACT_NOT_VERIFIED'
  | 'NETWORK_ERROR'

export type AccountAdapterErrorDetail = {
  code: AccountAdapterErrorCode
  message: string
  retryable: boolean
}

export type AccountHistoryKind = 'retail_order' | 'lounge_booking' | 'shuttle_booking'

export type AccountHistoryStatus =
  | 'preview_confirmed'
  | 'preview_completed'
  | 'preview_cancelled'

export type AccountProfileOverview = {
  accountRef: string
  displayLabel: string
  airportCode: 'AUH'
  airportName: string
  preferredLocale: Locale
  preferredCurrency: 'AED'
  sessionNotice: string
  privacyNotice: string
  recentOrderCount: number
  recentBookingCount: number
  plannedCapabilities: string[]
}

export type AccountHistoryItem = {
  id: string
  orderNumber: string
  kind: AccountHistoryKind
  kindLabel: string
  title: string
  summary: string
  airportCode: 'AUH'
  dateLabel: string
  status: AccountHistoryStatus
  statusLabel: string
  currency: 'AED'
  indicativeTotalAed: number
  itemCount: number
  policyNotice: string
}

export type AccountHistoryFilter = {
  kind?: AccountHistoryKind | 'all'
  q?: string
}

export type AccountHistoryPage = {
  items: AccountHistoryItem[]
  totalItems: number
  countsByKind: {
    all: number
    retail_order: number
    lounge_booking: number
    shuttle_booking: number
  }
}

export type LanguageOption = {
  locale: Locale
  label: string
  nativeLabel: string
  direction: 'ltr' | 'rtl'
  description: string
}

export type LanguagePreferencesView = {
  activeLocale: Locale
  activeDirection: 'ltr' | 'rtl'
  airportCode: 'AUH'
  currency: 'AED'
  options: LanguageOption[]
  persistenceNotice: string
}

export type AuthPreviewKind = 'login' | 'register' | 'recover'

export type AuthPreviewResponse = {
  action: AuthPreviewKind
  status: 'preview_only'
  title: string
  message: string
  securityNote: string
}

export type AccountResult<T> =
  | {
      ok: true
      source: AccountAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: AccountAdapterMode
      isMockData: boolean
      error: AccountAdapterErrorDetail
    }

export type AccountRequestOptions = {
  /** Bounded timeout in milliseconds (default: 6000ms). */
  timeoutMs?: number
  signal?: AbortSignal
}

export interface CustomerAccountAdapter {
  readonly mode: AccountAdapterMode
  getProfileOverview(
    locale: Locale,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<AccountProfileOverview>>
  listOrderAndBookingHistory(
    locale: Locale,
    filter?: AccountHistoryFilter,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<AccountHistoryPage>>
  getLanguagePreferences(
    locale: Locale,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<LanguagePreferencesView>>
  previewAuthAction(
    locale: Locale,
    action: AuthPreviewKind,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<AuthPreviewResponse>>
}

export const DEFAULT_ACCOUNT_TIMEOUT_MS = 6000

type SyntheticHistoryRecord = {
  id: string
  orderNumber: string
  kind: AccountHistoryKind
  status: AccountHistoryStatus
  indicativeTotalAed: number
  itemCount: number
  en: {
    kindLabel: string
    title: string
    summary: string
    dateLabel: string
    statusLabel: string
    policyNotice: string
  }
  ar: {
    kindLabel: string
    title: string
    summary: string
    dateLabel: string
    statusLabel: string
    policyNotice: string
  }
}

/**
 * SYNTHETIC MOCK DATA — FE-010 Customer Account Foundation only.
 * Contains zero traveler PII, zero real credentials, and zero live order/booking records.
 */
const SYNTHETIC_HISTORY: SyntheticHistoryRecord[] = [
  {
    id: 'hist-ord-0101',
    orderNumber: 'AUH-MOCK-2026-0101',
    kind: 'retail_order',
    status: 'preview_completed',
    indicativeTotalAed: 845,
    itemCount: 2,
    en: {
      kindLabel: 'Duty-Free Retail',
      title: 'Terminal A Duty-Free Fragrance Selection',
      summary: '2 synthetic retail items · Click & Collect preview reference',
      dateLabel: '2026-12-10',
      statusLabel: 'Preview Completed',
      policyNotice:
        'Return and refund actions will render only from approved backend policies in Phase 5.',
    },
    ar: {
      kindLabel: 'السوق الحرة',
      title: 'مختارات العطور في السوق الحرة — مبنى المسافرين A',
      summary: 'منتجان تجريبيان · مرجع معاينة الاستلام من المطار',
      dateLabel: '2026-12-10',
      statusLabel: 'مكتمل (معاينة)',
      policyNotice:
        'تُعرض خيارات الاسترجاع والاسترداد فقط من السياسات المعتمدة للنظام الخلفي في المرحلة 5.',
    },
  },
  {
    id: 'hist-lng-0204',
    orderNumber: 'AUH-MOCK-2026-0204',
    kind: 'lounge_booking',
    status: 'preview_confirmed',
    indicativeTotalAed: 480,
    itemCount: 2,
    en: {
      kindLabel: 'Lounge Service',
      title: 'Pearl Lounge — Standard Access Preview (3 Hours)',
      summary: 'Terminal A, Concourse C · 2 preview guests (synthetic)',
      dateLabel: '2026-12-28',
      statusLabel: 'Preview Scheduled',
      policyNotice:
        'Cancellation and modification rules will come from the approved Phase 4–5 booking contract.',
    },
    ar: {
      kindLabel: 'خدمة الصالات',
      title: 'صالة اللؤلؤة — معاينة الدخول القياسي (3 ساعات)',
      summary: 'مبنى المسافرين A، المبنى C · ضيفان (بيانات تجريبية)',
      dateLabel: '2026-12-28',
      statusLabel: 'مجدول (معاينة)',
      policyNotice:
        'تُحدد قواعد الإلغاء والتعديل عبر عقد الحجز المعتمد في المرحلتين 4 و5.',
    },
  },
  {
    id: 'hist-sht-0309',
    orderNumber: 'AUH-MOCK-2026-0309',
    kind: 'shuttle_booking',
    status: 'preview_confirmed',
    indicativeTotalAed: 70,
    itemCount: 2,
    en: {
      kindLabel: 'Airport Shuttle',
      title: 'Airport Express — AUH Terminal A to Dubai Ibn Battuta',
      summary: '2 preview seats · Synthetic schedule reference',
      dateLabel: '2026-12-29',
      statusLabel: 'Preview Scheduled',
      policyNotice:
        'Live seat confirmation and refund eligibility await Phase 4–5 backend integration.',
    },
    ar: {
      kindLabel: 'حافلة المطار',
      title: 'حافلة المطار إكسبريس — مطار زايد A إلى دبي ابن بطوطة',
      summary: 'مقعدان للمعاينة · مرجع جدول تجريبي',
      dateLabel: '2026-12-29',
      statusLabel: 'مجدول (معاينة)',
      policyNotice:
        'تأكيد المقاعد الفوري وأهلية الاسترداد بانتظار تكامل النظام الخلفي في المرحلتين 4 و5.',
    },
  },
  {
    id: 'hist-ord-0092',
    orderNumber: 'AUH-MOCK-2026-0092',
    kind: 'retail_order',
    status: 'preview_cancelled',
    indicativeTotalAed: 360,
    itemCount: 1,
    en: {
      kindLabel: 'Duty-Free Retail',
      title: 'Terminal A Duty-Free Gift Preview',
      summary: '1 synthetic retail item · Cancelled preview example',
      dateLabel: '2026-11-18',
      statusLabel: 'Preview Cancelled',
      policyNotice:
        'Synthetic cancelled status example — no real payment or refund transaction occurred.',
    },
    ar: {
      kindLabel: 'السوق الحرة',
      title: 'معاينة هدايا السوق الحرة — مبنى المسافرين A',
      summary: 'منتج تجريبي واحد · مثال لحالة ملغاة',
      dateLabel: '2026-11-18',
      statusLabel: 'ملغى (معاينة)',
      policyNotice:
        'مثال تجريبي لطلب ملغى — لم تتم أي عملية دفع أو استرداد حقيقية.',
    },
  },
]

function materializeHistory(locale: Locale): AccountHistoryItem[] {
  return SYNTHETIC_HISTORY.map((rec) => {
    const loc = rec[locale]
    return {
      id: rec.id,
      orderNumber: rec.orderNumber,
      kind: rec.kind,
      kindLabel: loc.kindLabel,
      title: loc.title,
      summary: loc.summary,
      airportCode: 'AUH',
      dateLabel: rec.en.dateLabel,
      status: rec.status,
      statusLabel: loc.statusLabel,
      currency: 'AED',
      indicativeTotalAed: rec.indicativeTotalAed,
      itemCount: rec.itemCount,
      policyNotice: loc.policyNotice,
    }
  })
}

export function buildSyntheticProfileOverview(locale: Locale): AccountProfileOverview {
  const isArabic = locale === 'ar'
  return {
    accountRef: 'AUH-PREVIEW-MEMBER',
    displayLabel: isArabic ? 'مسافر تجريبي (معاينة AUH)' : 'Preview Passenger (AUH)',
    airportCode: 'AUH',
    airportName: isArabic ? 'مطار زايد الدولي (AUH)' : 'Zayed International Airport (AUH)',
    preferredLocale: locale,
    preferredCurrency: 'AED',
    sessionNotice: isArabic
      ? 'جلسة معاينة محلية بدون مصادقة حقيقية — مصادقة العملاء مستقلة تماماً عن مصادقة محرري Faust.'
      : 'Synthetic preview session with no real authentication — customer identity is strictly separate from Faust editor authentication.',
    privacyNotice: isArabic
      ? 'لا يتم عرض أو جمع أو تخزين كلمات المرور أو جوازات السفر أو بيانات المسافرين الشخصية في المتصفح.'
      : 'No passwords, passport details, payment instruments, or personal traveler PII are collected or stored in browser storage.',
    recentOrderCount: 2,
    recentBookingCount: 2,
    plannedCapabilities: isArabic
      ? [
          'تسجيل الدخول والتسجيل واستعادة كلمة المرور عبر مزود الهوية المعتمد في المرحلة 5',
          'إدارة المسافرين المحفوظين والعناوين وفق سياسات الاحتفاظ بالبيانات المعتمدة',
          'عرض سجل الطلبات والحجوزات الموحد مع سياسات الإلغاء والاسترداد من النظام الخلفي',
        ]
      : [
          'Server-managed customer sign-in, registration, and recovery via the approved Phase 5 identity provider',
          'Saved travelers and addresses governed by approved privacy and retention policies',
          'Authoritative unified order and booking history with backend-driven cancellation/refund policies',
        ],
  }
}

export function buildLanguagePreferencesView(locale: Locale): LanguagePreferencesView {
  const isArabic = locale === 'ar'
  return {
    activeLocale: locale,
    activeDirection: isArabic ? 'rtl' : 'ltr',
    airportCode: 'AUH',
    currency: 'AED',
    options: [
      {
        locale: 'en',
        label: isArabic ? 'الإنجليزية (يسار إلى يمين)' : 'English (Left-to-Right)',
        nativeLabel: 'English',
        direction: 'ltr',
        description: isArabic
          ? 'تبديل واجهة المتجر إلى اللغة الإنجليزية واتجاه LTR.'
          : 'Switch the storefront experience to English with LTR layout.',
      },
      {
        locale: 'ar',
        label: isArabic ? 'العربية (يمين إلى يسار)' : 'Arabic (Right-to-Left)',
        nativeLabel: 'العربية',
        direction: 'rtl',
        description: isArabic
          ? 'تبديل واجهة المتجر إلى اللغة العربية واتجاه RTL.'
          : 'Switch the storefront experience to Arabic with RTL layout.',
      },
    ],
    persistenceNotice: isArabic
      ? 'يتم تطبيق اللغة عبر مسار Next.js دون استخدام تخزين المتصفح؛ سيتم حفظ التفضيلات على الخادم بعد اعتماد عقد الحسابات في المرحلة 5.'
      : 'Language selection switches the Next.js locale route without browser storage; server-side account persistence will be wired in Phase 5.',
  }
}

export function querySyntheticHistory(
  locale: Locale,
  filter: AccountHistoryFilter = {},
): AccountHistoryPage {
  const all = materializeHistory(locale)
  const kind = filter.kind && filter.kind !== 'all' ? filter.kind : null
  const q = (filter.q ?? '').trim().toLowerCase()

  const countsByKind = {
    all: all.length,
    retail_order: all.filter((item) => item.kind === 'retail_order').length,
    lounge_booking: all.filter((item) => item.kind === 'lounge_booking').length,
    shuttle_booking: all.filter((item) => item.kind === 'shuttle_booking').length,
  }

  const items = all.filter((item) => {
    if (kind && item.kind !== kind) return false
    if (q) {
      const haystack = [item.orderNumber, item.title, item.summary, item.kindLabel, item.statusLabel]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })

  return {
    items,
    totalItems: items.length,
    countsByKind,
  }
}

export function buildAuthPreviewResponse(
  locale: Locale,
  action: AuthPreviewKind,
): AuthPreviewResponse {
  const isArabic = locale === 'ar'
  if (action === 'login') {
    return {
      action,
      status: 'preview_only',
      title: isArabic ? 'معاينة تسجيل الدخول فقط' : 'Sign-in preview only',
      message: isArabic
        ? 'لم يتم إرسال أي بيانات اعتماد أو إنشاء جلسة حقيقية. سيتم ربط تسجيل دخول العملاء بمزود الهوية المعتمد في المرحلة 5.'
        : 'No credentials were submitted and no real session was created. Customer sign-in will connect to the approved Phase 5 identity provider.',
      securityNote: isArabic
        ? 'جلسات العملاء ستُدار حصرياً على الخادم مع حماية CSRF وبشكل منفصل عن مصادقة Faust.'
        : 'Production customer sessions will be server-managed with CSRF protection and strictly isolated from Faust editor auth.',
    }
  }
  if (action === 'register') {
    return {
      action,
      status: 'preview_only',
      title: isArabic ? 'معاينة إنشاء الحساب فقط' : 'Registration preview only',
      message: isArabic
        ? 'لم يتم إنشاء أي حساب عميل أو حفظ أي بيانات شخصية. التسجيل الفعلي بانتظار اعتماد عقد الهوية وسياسة الخصوصية.'
        : 'No customer account was created and no personal data was stored. Live registration awaits the approved Phase 5 identity and privacy contract.',
      securityNote: isArabic
        ? 'لا يتم جمع كلمات المرور أو أرقام جوازات السفر أو بيانات المسافرين الحساسة في هذه المعاينة.'
        : 'Passwords, passport numbers, and sensitive traveler details are never collected in this preview.',
    }
  }
  return {
    action,
    status: 'preview_only',
    title: isArabic ? 'معاينة استعادة كلمة المرور فقط' : 'Password recovery preview only',
    message: isArabic
      ? 'في بيئة الإنتاج، يرسل مزود الهوية المعتمد رابط استعادة عاماً دون الكشف عن وجود الحساب. لم يتم إرسال أي بريد إلكتروني في هذه المعاينة.'
      : 'In production, the approved identity provider issues a non-enumerating recovery notice. No email or token was sent in this synthetic preview.',
    securityNote: isArabic
      ? 'تتطلب عمليات استعادة الحساب رموزاً مؤقتة محدودة الصلاحية وحدود معدل طلبات على الخادم.'
      : 'Production recovery flows require server-side rate limiting and short-lived single-use tokens.',
  }
}

/**
 * Enforces a bounded timeout on async account adapter operations and cleans up
 * timers and abort listeners in finally.
 */
export async function withAccountTimeout<T>(
  work: () => Promise<T>,
  timeoutMs = DEFAULT_ACCOUNT_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw Object.assign(new Error('Account request aborted'), { code: 'UNAVAILABLE' as const })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            Object.assign(new Error(`Account request timed out after ${timeoutMs}ms`), {
              code: 'TIMEOUT' as const,
            }),
          )
        }, timeoutMs)

        if (signal) {
          onAbort = () => {
            reject(
              Object.assign(new Error('Account request aborted'), {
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

function classifyAccountError(error: unknown): AccountAdapterErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Account service error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'IDENTITY_CONTRACT_NOT_VERIFIED') {
      return { code: 'IDENTITY_CONTRACT_NOT_VERIFIED', message, retryable: false }
    }
    if (code === 'NETWORK_ERROR') return { code: 'NETWORK_ERROR', message, retryable: true }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message:
      error instanceof Error ? error.message : 'Account service is temporarily unavailable',
    retryable: true,
  }
}

export type MockAccountAdapterOptions = {
  simulatedDelayMs?: number
  simulateError?: AccountAdapterErrorCode
}

/**
 * Local development and CI synthetic customer account adapter.
 * Always marks responses `isMockData: true` and never handles real credentials or PII.
 */
export class MockCustomerAccountAdapter implements CustomerAccountAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockAccountAdapterOptions

  constructor(options: MockAccountAdapterOptions = {}) {
    this.options = options
  }

  private async run<T>(
    work: () => T,
    requestOptions?: AccountRequestOptions,
  ): Promise<AccountResult<T>> {
    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_ACCOUNT_TIMEOUT_MS
    try {
      const data = await withAccountTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated account adapter error: ${this.options.simulateError}`),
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
      return { ok: false, source: 'mock', isMockData: true, error: classifyAccountError(error) }
    }
  }

  getProfileOverview(
    locale: Locale,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<AccountProfileOverview>> {
    return this.run(() => buildSyntheticProfileOverview(locale), options)
  }

  listOrderAndBookingHistory(
    locale: Locale,
    filter?: AccountHistoryFilter,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<AccountHistoryPage>> {
    return this.run(() => querySyntheticHistory(locale, filter), options)
  }

  getLanguagePreferences(
    locale: Locale,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<LanguagePreferencesView>> {
    return this.run(() => buildLanguagePreferencesView(locale), options)
  }

  previewAuthAction(
    locale: Locale,
    action: AuthPreviewKind,
    options?: AccountRequestOptions,
  ): Promise<AccountResult<AuthPreviewResponse>> {
    return this.run(() => buildAuthPreviewResponse(locale, action), options)
  }
}

/**
 * Live customer account adapter placeholder.
 * Fails closed without inventing identity, session, or order-history endpoints
 * until Phase 5 customer identity and privacy contracts are approved.
 */
export class PendingLiveAccountAdapter implements CustomerAccountAdapter {
  readonly mode = 'live' as const

  private failClosed<T>(): Promise<AccountResult<T>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'IDENTITY_CONTRACT_NOT_VERIFIED',
        message:
          'Live customer account authentication, profile, and history require approved Phase 5 identity and server-session contracts.',
        retryable: false,
      },
    })
  }

  getProfileOverview(): Promise<AccountResult<AccountProfileOverview>> {
    return this.failClosed()
  }

  listOrderAndBookingHistory(): Promise<AccountResult<AccountHistoryPage>> {
    return this.failClosed()
  }

  getLanguagePreferences(): Promise<AccountResult<LanguagePreferencesView>> {
    return this.failClosed()
  }

  previewAuthAction(): Promise<AccountResult<AuthPreviewResponse>> {
    return this.failClosed()
  }
}

export function resolveAccountAdapterMode(envValue?: string): AccountAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createCustomerAccountAdapter(
  mode: AccountAdapterMode = resolveAccountAdapterMode(process.env.ACCOUNT_ADAPTER_MODE),
  mockOptions?: MockAccountAdapterOptions,
): CustomerAccountAdapter {
  if (mode === 'live') {
    return new PendingLiveAccountAdapter()
  }
  return new MockCustomerAccountAdapter(mockOptions)
}

export function getCustomerAccountAdapter(): CustomerAccountAdapter {
  return createCustomerAccountAdapter()
}
