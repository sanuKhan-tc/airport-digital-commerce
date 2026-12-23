import type { Locale } from '../../../../../packages/contracts/src/airport'

export type LoungeZoneId = 'departures' | 'arrivals' | 'transit'

export type LoungeConcourseId =
  | 'concourse-a'
  | 'concourse-b'
  | 'concourse-c'
  | 'concourse-d'
  | 'landside-arrivals'

export type LoungeAmenityId =
  | 'wifi'
  | 'dining'
  | 'showers'
  | 'quiet-zones'
  | 'family-area'
  | 'business-center'
  | 'prayer-room'
  | 'spa'
  | 'accessible'

/**
 * Operational discovery status only — NOT live seat, slot, or booking capacity.
 * Real-time capacity and reservations belong to Phase 4 backend contracts.
 */
export type LoungeOperationalStatus = 'open_for_discovery' | 'temporarily_unavailable'

export type LoungeAdapterMode = 'mock' | 'live'

export type LoungeAdapterErrorCode =
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'CONTRACT_NOT_VERIFIED'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'

export type LoungeAdapterErrorDetail = {
  code: LoungeAdapterErrorCode
  message: string
  retryable: boolean
}

export type LoungeLocation = {
  terminal: string
  zone: LoungeZoneId
  zoneLabel: string
  concourse: LoungeConcourseId
  concourseLabel: string
  gateProximity: string
  directionsNote: string
}

export type LoungeHours = {
  summary: string
  is24Hours: boolean
  scheduleNote: string
}

export type LoungeAmenity = {
  id: LoungeAmenityId
  label: string
}

export type LoungeDetail = {
  id: string
  slug: string
  name: string
  operator: string
  shortDescription: string
  description: string
  image: string
  gallery: string[]
  operatorLogo: string
  status: LoungeOperationalStatus
  statusLabel: string
  unavailabilityNote?: string
  location: LoungeLocation
  hours: LoungeHours
  amenities: LoungeAmenity[]
  highlights: string[]
  accessOverview: string[]
  maxStayNote: string
  syntheticNotice: string
  href: string
}

export type LoungeFacetOption<T extends string> = {
  id: T
  label: string
  count: number
}

export type LoungeQuery = {
  q?: string
  zone?: LoungeZoneId | 'all'
  concourse?: LoungeConcourseId | 'all'
  amenity?: LoungeAmenityId | 'all'
}

export type LoungeDirectoryPage = {
  items: LoungeDetail[]
  totalItems: number
  zones: LoungeFacetOption<LoungeZoneId>[]
  concourses: LoungeFacetOption<LoungeConcourseId>[]
  amenities: LoungeFacetOption<LoungeAmenityId>[]
}

export type LoungeResult<T> =
  | {
      ok: true
      source: LoungeAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: LoungeAdapterMode
      isMockData: boolean
      error: LoungeAdapterErrorDetail
    }

export type LoungeRequestOptions = {
  /** Bounded timeout in milliseconds (default: 8000ms). */
  timeoutMs?: number
  signal?: AbortSignal
}

export interface LoungeDiscoveryAdapter {
  readonly mode: LoungeAdapterMode
  listLounges(
    locale: Locale,
    query?: LoungeQuery,
    options?: LoungeRequestOptions,
  ): Promise<LoungeResult<LoungeDirectoryPage>>
  getLoungeBySlug(
    locale: Locale,
    slug: string,
    options?: LoungeRequestOptions,
  ): Promise<LoungeResult<LoungeDetail | null>>
  getRelatedLounges(
    locale: Locale,
    lounge: LoungeDetail,
    limit?: number,
    options?: LoungeRequestOptions,
  ): Promise<LoungeResult<LoungeDetail[]>>
  listLoungeSlugs(): Promise<LoungeResult<string[]>>
}

export const DEFAULT_LOUNGE_TIMEOUT_MS = 8000

const ZONE_LABELS: Record<Locale, Record<LoungeZoneId, string>> = {
  en: {
    departures: 'Departures',
    arrivals: 'Arrivals',
    transit: 'Transit',
  },
  ar: {
    departures: 'المغادرة',
    arrivals: 'الوصول',
    transit: 'الترانزيت',
  },
}

const CONCOURSE_LABELS: Record<Locale, Record<LoungeConcourseId, string>> = {
  en: {
    'concourse-a': 'Concourse A',
    'concourse-b': 'Concourse B',
    'concourse-c': 'Concourse C',
    'concourse-d': 'Concourse D',
    'landside-arrivals': 'Arrivals Hall (Landside)',
  },
  ar: {
    'concourse-a': 'المبنى A',
    'concourse-b': 'المبنى B',
    'concourse-c': 'المبنى C',
    'concourse-d': 'المبنى D',
    'landside-arrivals': 'صالة الوصول (المنطقة العامة)',
  },
}

const AMENITY_LABELS: Record<Locale, Record<LoungeAmenityId, string>> = {
  en: {
    wifi: 'High-speed Wi-Fi',
    dining: 'Buffet & Refreshments',
    showers: 'Shower Suites',
    'quiet-zones': 'Quiet Rest Zones',
    'family-area': 'Family Area',
    'business-center': 'Business Workstations',
    'prayer-room': 'Prayer Room',
    spa: 'Wellness & Spa',
    accessible: 'Wheelchair Accessible',
  },
  ar: {
    wifi: 'واي فاي فائق السرعة',
    dining: 'بوفيه ومرطبات',
    showers: 'أجنحة استحمام',
    'quiet-zones': 'مناطق هادئة للراحة',
    'family-area': 'منطقة للعائلات',
    'business-center': 'مساحات عمل للأعمال',
    'prayer-room': 'مصلى',
    spa: 'سبا وعافية',
    accessible: 'مهيأ لأصحاب الهمم',
  },
}

const STATUS_LABELS: Record<Locale, Record<LoungeOperationalStatus, string>> = {
  en: {
    open_for_discovery: 'Synthetic Preview',
    temporarily_unavailable: 'Temporarily Unavailable',
  },
  ar: {
    open_for_discovery: 'معاينة تجريبية',
    temporarily_unavailable: 'غير متاح مؤقتاً',
  },
}

type SyntheticLoungeRecord = {
  id: string
  slug: string
  image: string
  gallery: string[]
  operatorLogo: string
  zone: LoungeZoneId
  concourse: LoungeConcourseId
  status: LoungeOperationalStatus
  is24Hours: boolean
  amenities: LoungeAmenityId[]
  en: {
    name: string
    operator: string
    shortDescription: string
    description: string
    terminal: string
    gateProximity: string
    directionsNote: string
    hoursSummary: string
    scheduleNote: string
    unavailabilityNote?: string
    highlights: string[]
    accessOverview: string[]
    maxStayNote: string
  }
  ar: {
    name: string
    operator: string
    shortDescription: string
    description: string
    terminal: string
    gateProximity: string
    directionsNote: string
    hoursSummary: string
    scheduleNote: string
    unavailabilityNote?: string
    highlights: string[]
    accessOverview: string[]
    maxStayNote: string
  }
}

/**
 * SYNTHETIC MOCK DATA — Zayed V2 lounge discovery preview only.
 * Not authoritative schedules, pricing, eligibility, or live lounge capacity.
 */
const SYNTHETIC_LOUNGES: SyntheticLoungeRecord[] = [
  {
    id: 'lounge-pearl-departures',
    slug: 'pearl-lounge',
    image: '/assets/lounges/pearl.jpg',
    gallery: ['/assets/lounges/pearl.jpg', '/assets/lounges/hero-lattice.jpg'],
    operatorLogo: '/assets/lounges/pearl-logo.png',
    zone: 'departures',
    concourse: 'concourse-c',
    status: 'open_for_discovery',
    is24Hours: true,
    amenities: ['wifi', 'dining', 'showers', 'quiet-zones', 'family-area', 'accessible'],
    en: {
      name: 'Pearl Lounge',
      operator: 'Pearl Assist Hospitality',
      shortDescription:
        'Spacious airside sanctuary in Terminal A featuring international buffet dining, private shower suites, and runway views.',
      description:
        'Designed for departing and connecting travelers, Pearl Lounge offers calm architectural seating zones, hot and cold Arabic and international buffet selections, private shower suites, and dedicated family corners across Terminal A.',
      terminal: 'Terminal A',
      gateProximity: 'Near Gate C32 (Airside, Level 2)',
      directionsNote:
        'After security and passport control, follow the Concourse C signs toward Gate C32 and take the central elevator to Level 2.',
      hoursSummary: 'Open 24 hours daily',
      scheduleNote: 'Synthetic schedule preview — confirm operating hours with airport operations.',
      highlights: [
        'Panoramic apron views with daylight-filled seating',
        'Hot buffet station with Arabic and international dishes',
        'Private shower suites with complimentary toiletries',
        'Dedicated family lounge area and quiet reading alcoves',
      ],
      accessOverview: [
        'Discovery preview only — entry eligibility and pass programs are not validated online yet.',
        'Online booking, capacity checks, and payment will be enabled after Phase 4 backend contracts are approved.',
      ],
      maxStayNote: 'Synthetic reference: typical stay guidance is up to 3 hours prior to departure.',
    },
    ar: {
      name: 'صالة اللؤلؤة',
      operator: 'بيرل أسيست للضيافة',
      shortDescription:
        'صالة رحبة في المنطقة الجوية بمبنى المسافرين A تضم بوفيه عالمياً وأجنحة استحمام خاصة وإطلالات على المدرج.',
      description:
        'صُممت صالة اللؤلؤة للمسافرين المغادرين والعابرين، وتوفر مناطق جلوس هادئة وبوفيه أطباق عربية وعالمية ساخنة وباردة، وأجنحة استحمام خاصة، وركناً مخصصاً للعائلات في مبنى المسافرين A.',
      terminal: 'مبنى المسافرين A',
      gateProximity: 'بالقرب من البوابة C32 (المنطقة الجوية، الطابق 2)',
      directionsNote:
        'بعد إجراءات الأمن والجوازات، اتبع لوحات المبنى C نحو البوابة C32 واستقل المصعد المركزي إلى الطابق 2.',
      hoursSummary: 'مفتوحة على مدار 24 ساعة يومياً',
      scheduleNote: 'جدول تجريبي للمعاينة — يرجى تأكيد ساعات العمل الرسمية عبر عمليات المطار.',
      highlights: [
        'إطلالات بانورامية على ساحة الطائرات وإضاءة طبيعية رحبة',
        'بوفيه ساخن يضم أطباقاً عربية وعالمية متنوعة',
        'أجنحة استحمام خاصة مع مستلزمات عناية مجانية',
        'منطقة مخصصة للعائلات وزوايا هادئة للقراءة والراحة',
      ],
      accessOverview: [
        'للمعاينة والاستكشاف فقط — لا يتم التحقق من أهلية الدخول أو برامج البطاقات عبر الإنترنت حالياً.',
        'سيتم تفعيل الحجز الإلكتروني والتحقق من السعة والدفع بعد اعتماد عقود المرحلة 4.',
      ],
      maxStayNote: 'مرجع تجريبي: مدة الإقامة المعتادة تصل إلى 3 ساعات قبل موعد المغادرة.',
    },
  },
  {
    id: 'lounge-diamond-departures',
    slug: 'diamond-lounge',
    image: '/assets/lounges/diamond.jpg',
    gallery: ['/assets/lounges/diamond.jpg', '/assets/lounges/hero-lattice.jpg'],
    operatorLogo: '/assets/lounges/diamond-logo.png',
    zone: 'departures',
    concourse: 'concourse-a',
    status: 'open_for_discovery',
    is24Hours: false,
    amenities: ['wifi', 'dining', 'showers', 'business-center', 'spa', 'accessible'],
    en: {
      name: 'Diamond Lounge',
      operator: 'Zayed Executive Hospitality',
      shortDescription:
        'Refined executive lounge in Concourse A offering à la carte dining, private workstations, and express wellness treatments.',
      description:
        'Tailored for business and premium leisure passengers, Diamond Lounge combines quiet ergonomic workstations, curated dining, express wellness treatments, and attentive hospitality near Concourse A departure gates.',
      terminal: 'Terminal A',
      gateProximity: 'Near Gate A14 (Airside, Mezzanine)',
      directionsNote:
        'Proceed past the central duty-free plaza toward Concourse A. The lounge escalator is located directly opposite Gate A14.',
      hoursSummary: '05:00 – 02:00 daily',
      scheduleNote: 'Synthetic schedule preview — confirm operating hours with airport operations.',
      highlights: [
        'Curated à la carte dining and specialty barista counter',
        'Sound-insulated business pods with high-speed Wi-Fi and power',
        'Express spa and wellness treatments on-site',
        'Step-free accessible entry and washroom facilities',
      ],
      accessOverview: [
        'Discovery preview only — airline tier and partner eligibility rules are pending backend contract integration.',
        'No live slot availability or online reservation checkout is active in FE-005.',
      ],
      maxStayNote: 'Synthetic reference: typical stay guidance is up to 3 hours prior to departure.',
    },
    ar: {
      name: 'صالة الماس',
      operator: 'ضيافة زايد التنفيذية',
      shortDescription:
        'صالة تنفيذية راقية في المبنى A تقدم قائمة طعام مختارة ومساحات عمل خاصة وجلسات عناية سريعة.',
      description:
        'صُممت صالة الماس لمسافري الأعمال والرفاهية، حيث تجمع بين مساحات العمل الهادئة وقائمة الطعام المختارة وجلسات السبا السريعة والضيافة الراقية بالقرب من بوابات المغادرة في المبنى A.',
      terminal: 'مبنى المسافرين A',
      gateProximity: 'بالقرب من البوابة A14 (المنطقة الجوية، الميزانين)',
      directionsNote:
        'تجاوز ساحة السوق الحرة المركزية باتجاه المبنى A، ويقع السلم الكهربائي للصالة مقابل البوابة A14 مباشرة.',
      hoursSummary: '05:00 – 02:00 يومياً',
      scheduleNote: 'جدول تجريبي للمعاينة — يرجى تأكيد ساعات العمل الرسمية عبر عمليات المطار.',
      highlights: [
        'قائمة طعام مختارة وركن قهوة مختصة',
        'مقصورات عمل معزولة صوتياً مع واي فاي سريع ومنافذ طاقة',
        'خدمات سبا وعناية سريعة داخل الصالة',
        'مداخل ومرافق مهيأة بالكامل لأصحاب الهمم',
      ],
      accessOverview: [
        'للمعاينة والاستكشاف فقط — قواعد الأهلية وفئات شركات الطيران بانتظار التكامل الخلفي.',
        'لا يتوفر تحقق مباشر من السعة أو حجز ودفع إلكتروني ضمن نطاق FE-005.',
      ],
      maxStayNote: 'مرجع تجريبي: مدة الإقامة المعتادة تصل إلى 3 ساعات قبل موعد المغادرة.',
    },
  },
  {
    id: 'lounge-al-salam-departures',
    slug: 'al-salam-lounge',
    image: '/assets/lounges/salam.jpg',
    gallery: ['/assets/lounges/salam.jpg', '/assets/lounges/hero-lattice.jpg'],
    operatorLogo: '/assets/lounges/salam-logo.png',
    zone: 'departures',
    concourse: 'concourse-b',
    status: 'open_for_discovery',
    is24Hours: true,
    amenities: ['wifi', 'dining', 'prayer-room', 'quiet-zones', 'family-area', 'accessible'],
    en: {
      name: 'Al Salam Lounge',
      operator: 'Al Salam Airport Services',
      shortDescription:
        'Warm Emirati hospitality in Concourse B with traditional Arabic coffee service, private prayer rooms, and tranquil seating.',
      description:
        'Al Salam Lounge welcomes departing guests 24 hours a day with authentic Emirati hospitality, freshly prepared regional cuisine, dedicated prayer rooms, quiet rest zones, and welcoming spaces for families.',
      terminal: 'Terminal A',
      gateProximity: 'Near Gate B20 (Airside, Level 2)',
      directionsNote:
        'Walk along Concourse B past the luxury retail promenade and take the lift adjacent to Gate B20 to Level 2.',
      hoursSummary: 'Open 24 hours daily',
      scheduleNote: 'Synthetic schedule preview — confirm operating hours with airport operations.',
      highlights: [
        'Traditional Arabic coffee, dates, and warm regional buffet',
        'Dedicated male and female prayer rooms with ablution facilities',
        'Quiet reclining rest zone for overnight departures',
        'Family-friendly seating close to Concourse B gates',
      ],
      accessOverview: [
        'Discovery preview only — entry policies and partner memberships are not connected to a live service.',
        'Booking and payment flows are intentionally excluded from this discovery slice.',
      ],
      maxStayNote: 'Synthetic reference: typical stay guidance is up to 3 hours prior to departure.',
    },
    ar: {
      name: 'صالة السلام',
      operator: 'خدمات السلام للمطارات',
      shortDescription:
        'ضيافة إماراتية أصيلة في المبنى B مع خدمة القهوة العربية ومصلى خاص ومناطق جلوس هادئة.',
      description:
        'ترحب صالة السلام بالمسافرين المغادرين على مدار 24 ساعة بضيافة إماراتية أصيلة ومأكولات إقليمية طازجة ومصليات مخصصة ومناطق هادئة للراحة ومساحات مريحة للعائلات.',
      terminal: 'مبنى المسافرين A',
      gateProximity: 'بالقرب من البوابة B20 (المنطقة الجوية، الطابق 2)',
      directionsNote:
        'سر على طول المبنى B بعد ممشى المتاجر الفاخرة واستقل المصعد المجاور للبوابة B20 إلى الطابق 2.',
      hoursSummary: 'مفتوحة على مدار 24 ساعة يومياً',
      scheduleNote: 'جدول تجريبي للمعاينة — يرجى تأكيد ساعات العمل الرسمية عبر عمليات المطار.',
      highlights: [
        'قهوة عربية تقليدية وتمور وبوفيه مأكولات إقليمية ساخنة',
        'مصليات مخصصة للرجال والنساء مع مرافق الوضوء',
        'منطقة راحة هادئة بمقاعد مريحة للرحلات الليلية',
        'جلسات مناسبة للعائلات بالقرب من بوابات المبنى B',
      ],
      accessOverview: [
        'للمعاينة والاستكشاف فقط — سياسات الدخول والعضويات غير مرتبطة بخدمة حية بعد.',
        'مسارات الحجز والدفع مستبعدة عمداً من مرحلة استكشاف الصالات.',
      ],
      maxStayNote: 'مرجع تجريبي: مدة الإقامة المعتادة تصل إلى 3 ساعات قبل موعد المغادرة.',
    },
  },
  {
    id: 'lounge-pearl-arrivals',
    slug: 'pearl-arrivals-lounge',
    image: '/assets/lounges/pearl.jpg',
    gallery: ['/assets/lounges/pearl.jpg', '/assets/lounges/hero-lattice.jpg'],
    operatorLogo: '/assets/lounges/pearl-logo.png',
    zone: 'arrivals',
    concourse: 'landside-arrivals',
    status: 'open_for_discovery',
    is24Hours: false,
    amenities: ['wifi', 'showers', 'dining', 'business-center', 'accessible'],
    en: {
      name: 'Pearl Arrivals Lounge',
      operator: 'Pearl Assist Hospitality',
      shortDescription:
        'Landside arrivals retreat in Terminal A to refresh with private showers, light breakfast, and high-speed Wi-Fi before entering Abu Dhabi.',
      description:
        'Conveniently situated after customs in the Terminal A Arrivals Hall, Pearl Arrivals Lounge gives landing passengers a calm space to shower, catch up on work, and enjoy light refreshments before onward ground transport.',
      terminal: 'Terminal A',
      gateProximity: 'Arrivals Hall Mezzanine (Landside, Exit 3)',
      directionsNote:
        'After baggage claim and customs clearance, turn right toward Exit 3 and take the mezzanine lift to the Arrivals Lounge.',
      hoursSummary: '06:00 – 23:00 daily',
      scheduleNote: 'Synthetic schedule preview — confirm operating hours with airport operations.',
      highlights: [
        'Private shower suites with garment steaming assistance',
        'Fresh breakfast pastries, barista coffee, and light snacks',
        'Dedicated desks with high-speed Wi-Fi for arriving executives',
        'Direct elevator access to taxi and Airport Express zones',
      ],
      accessOverview: [
        'Discovery preview only — arrivals access rules are placeholder guidance pending backend policy integration.',
        'Online reservation and payment are not part of FE-005.',
      ],
      maxStayNote: 'Synthetic reference: typical arrivals refresh stay is up to 2 hours.',
    },
    ar: {
      name: 'صالة اللؤلؤة للوصول',
      operator: 'بيرل أسيست للضيافة',
      shortDescription:
        'صالة وصول في المنطقة العامة بمبنى المسافرين A للاستحمام والانتعاش وتناول إفطار خفيف مع واي فاي سريع قبل مغادرة المطار.',
      description:
        'تقع صالة اللؤلؤة للوصول بعد الجمارك في صالة الوصول بمبنى المسافرين A، وتوفر للمسافرين القادمين مساحة هادئة للاستحمام ومتابعة الأعمال وتناول المرطبات قبل التوجه إلى المواصلات.',
      terminal: 'مبنى المسافرين A',
      gateProximity: 'ميزانين صالة الوصول (المنطقة العامة، المخرج 3)',
      directionsNote:
        'بعد استلام الأمتعة والجمارك، اتجه يميناً نحو المخرج 3 واستقل المصعد إلى طابق الميزانين.',
      hoursSummary: '06:00 – 23:00 يومياً',
      scheduleNote: 'جدول تجريبي للمعاينة — يرجى تأكيد ساعات العمل الرسمية عبر عمليات المطار.',
      highlights: [
        'أجنحة استحمام خاصة مع خدمة كي الملابس بالبخار',
        'مخبوزات إفطار طازجة وقهوة مختصة ووجبات خفيفة',
        'مكاتب عمل مخصصة مع إنترنت فائق السرعة',
        'وصول مباشر بالمصعد إلى منطقة سيارات الأجرة وحافلة المطار إكسبريس',
      ],
      accessOverview: [
        'للمعاينة والاستكشاف فقط — شروط دخول صالة الوصول إرشادية بانتظار اعتماد سياسات النظام الخلفي.',
        'الحجز والدفع الإلكتروني غير مدرجين ضمن FE-005.',
      ],
      maxStayNote: 'مرجع تجريبي: مدة الاستخدام المعتادة عند الوصول تصل إلى ساعتين.',
    },
  },
  {
    id: 'lounge-diamond-transit',
    slug: 'diamond-transit-suite',
    image: '/assets/lounges/diamond.jpg',
    gallery: ['/assets/lounges/diamond.jpg', '/assets/lounges/hero-lattice.jpg'],
    operatorLogo: '/assets/lounges/diamond-logo.png',
    zone: 'transit',
    concourse: 'concourse-d',
    status: 'temporarily_unavailable',
    is24Hours: true,
    amenities: ['wifi', 'showers', 'quiet-zones', 'spa'],
    en: {
      name: 'Diamond Transit Suite',
      operator: 'Zayed Executive Hospitality',
      shortDescription:
        'Quiet airside transit rest suite in Concourse D with private napping rooms and shower facilities — currently undergoing scheduled refurbishment.',
      description:
        'Located for long-haul transit connections in Concourse D, Diamond Transit Suite features sound-insulated quiet suites, shower rooms, and wellness services. This facility is currently marked temporarily unavailable in the synthetic preview dataset.',
      terminal: 'Terminal A',
      gateProximity: 'Near Gate D45 (Airside Transit, Level 3)',
      directionsNote:
        'Follow Flight Connections signs to Concourse D Level 3 near Gate D45. Please check alternative lounges during refurbishment.',
      hoursSummary: 'Temporarily closed for refurbishment',
      scheduleNote: 'Synthetic unavailable state preview — reopening schedule pending operations notice.',
      unavailabilityNote:
        'This lounge is temporarily unavailable for scheduled interior refurbishment (synthetic preview state). Please explore Pearl Lounge or Al Salam Lounge for active discovery options.',
      highlights: [
        'Sound-insulated quiet rest rooms for long-haul layovers',
        'Private shower suites and wellness amenities',
        'Located directly in the Concourse D transit corridor',
      ],
      accessOverview: [
        'Temporarily unavailable — shown to demonstrate the unavailable lounge state in discovery and detail views.',
        'Live operational status will come from the approved backend services contract in Phase 4.',
      ],
      maxStayNote: 'Synthetic reference: transit rest blocks vary once reopened.',
    },
    ar: {
      name: 'جناح الماس للترانزيت',
      operator: 'ضيافة زايد التنفيذية',
      shortDescription:
        'جناح ترانزيت هادئ في المبنى D يضم غرف راحة خاصة ومرافق استحمام — مغلق مؤقتاً لأعمال التحديث المجدولة.',
      description:
        'يقع جناح الماس للترانزيت لخدمة رحلات الربط الطويلة في المبنى D، ويضم غرف راحة معزولة صوتياً وأجنحة استحمام وخدمات عافية. هذه الصالة معروضة بحالة غير متاحة مؤقتاً ضمن البيانات التجريبية.',
      terminal: 'مبنى المسافرين A',
      gateProximity: 'بالقرب من البوابة D45 (ترانزيت المنطقة الجوية، الطابق 3)',
      directionsNote:
        'اتبع لوحات رحلات الربط إلى المبنى D الطابق 3 بالقرب من البوابة D45. يرجى استعراض الصالات البديلة خلال فترة التحديث.',
      hoursSummary: 'مغلق مؤقتاً لأعمال التحديث',
      scheduleNote: 'معاينة تجريبية لحالة عدم التوفر — موعد إعادة الافتتاح بانتظار إشعار العمليات.',
      unavailabilityNote:
        'هذه الصالة غير متاحة مؤقتاً بسبب أعمال التحديث المجدولة (حالة معاينة تجريبية). يرجى استكشاف صالة اللؤلؤة أو صالة السلام كبدائل متاحة للاستعراض.',
      highlights: [
        'غرف راحة معزولة صوتياً لفترات الترانزيت الطويلة',
        'أجنحة استحمام خاصة ومرافق عافية',
        'موقع مباشر داخل ممر الترانزيت في المبنى D',
      ],
      accessOverview: [
        'غير متاح مؤقتاً — معروض لتوضيح حالة عدم التوفر في صفحتي الاستكشاف والتفاصيل.',
        'سيتم ربط الحالة التشغيلية الحية بعقد خدمات الواجهة الخلفية المعتمد في المرحلة 4.',
      ],
      maxStayNote: 'مرجع تجريبي: تختلف فترات الراحة للترانزيت عند إعادة الافتتاح.',
    },
  },
  {
    id: 'lounge-salam-family',
    slug: 'al-salam-family-retreat',
    image: '/assets/lounges/salam.jpg',
    gallery: ['/assets/lounges/salam.jpg', '/assets/lounges/hero-lattice.jpg'],
    operatorLogo: '/assets/lounges/salam-logo.png',
    zone: 'departures',
    concourse: 'concourse-b',
    status: 'open_for_discovery',
    is24Hours: false,
    amenities: ['wifi', 'dining', 'family-area', 'prayer-room', 'accessible'],
    en: {
      name: 'Al Salam Family Retreat',
      operator: 'Al Salam Airport Services',
      shortDescription:
        'Family-oriented departures lounge in Concourse B with children’s play corners, baby care facilities, and generous group seating.',
      description:
        'Created for traveling families, Al Salam Family Retreat offers supervised play zones, kid-friendly buffet selections, stroller-friendly aisles, prayer rooms, and comfortable group seating near Concourse B departure gates.',
      terminal: 'Terminal A',
      gateProximity: 'Near Gate B24 (Airside, Level 2)',
      directionsNote:
        'Located on Level 2 of Concourse B directly beside the family security corridor near Gate B24.',
      hoursSummary: '06:00 – 00:00 daily',
      scheduleNote: 'Synthetic schedule preview — confirm operating hours with airport operations.',
      highlights: [
        'Dedicated children’s play area and family dining tables',
        'Stroller-accessible layout and baby changing suites',
        'Private prayer room and complimentary high-speed Wi-Fi',
        'Close proximity to Concourse B boarding gates',
      ],
      accessOverview: [
        'Discovery preview only — family pass options and age policies await backend contract approval.',
        'No live capacity checks, cart, or checkout actions are active.',
      ],
      maxStayNote: 'Synthetic reference: typical stay guidance is up to 3 hours prior to departure.',
    },
    ar: {
      name: 'استراحة السلام للعائلات',
      operator: 'خدمات السلام للمطارات',
      shortDescription:
        'صالة مغادرة مخصصة للعائلات في المبنى B تضم مناطق ألعاب للأطفال ومرافق رعاية الرضع وجلسات جماعية رحبة.',
      description:
        'صُممت استراحة السلام للعائلات المسافرة، وتوفر مناطق لعب مناسبة للأطفال وخيارات بوفيه عائلية وممرات مهيأة لعربات الأطفال ومصلى وجلسات مريحة بالقرب من بوابات المغادرة في المبنى B.',
      terminal: 'مبنى المسافرين A',
      gateProximity: 'بالقرب من البوابة B24 (المنطقة الجوية، الطابق 2)',
      directionsNote:
        'تقع في الطابق 2 من المبنى B بجانب ممر العائلات بالقرب من البوابة B24.',
      hoursSummary: '06:00 – 00:00 يومياً',
      scheduleNote: 'جدول تجريبي للمعاينة — يرجى تأكيد ساعات العمل الرسمية عبر عمليات المطار.',
      highlights: [
        'منطقة ألعاب مخصصة للأطفال وطاولات طعام عائلية',
        'تصميم مهيأ لعربات الأطفال وغرف رعاية الرضع',
        'مصلى خاص وإنترنت واي فاي سريع مجاني',
        'قرب مباشر من بوابات الصعود في المبنى B',
      ],
      accessOverview: [
        'للمعاينة والاستكشاف فقط — باقات العائلات وسياسات الأعمار بانتظار اعتماد العقد الخلفي.',
        'لا توجد عمليات فحص سعة مباشرة أو سلة أو دفع في هذه المرحلة.',
      ],
      maxStayNote: 'مرجع تجريبي: مدة الإقامة المعتادة تصل إلى 3 ساعات قبل موعد المغادرة.',
    },
  },
]

function materializeLounge(record: SyntheticLoungeRecord, locale: Locale): LoungeDetail {
  const localized = record[locale]
  return {
    id: record.id,
    slug: record.slug,
    name: localized.name,
    operator: localized.operator,
    shortDescription: localized.shortDescription,
    description: localized.description,
    image: record.image,
    gallery: record.gallery,
    operatorLogo: record.operatorLogo,
    status: record.status,
    statusLabel: STATUS_LABELS[locale][record.status],
    unavailabilityNote: localized.unavailabilityNote,
    location: {
      terminal: localized.terminal,
      zone: record.zone,
      zoneLabel: ZONE_LABELS[locale][record.zone],
      concourse: record.concourse,
      concourseLabel: CONCOURSE_LABELS[locale][record.concourse],
      gateProximity: localized.gateProximity,
      directionsNote: localized.directionsNote,
    },
    hours: {
      summary: localized.hoursSummary,
      is24Hours: record.is24Hours,
      scheduleNote: localized.scheduleNote,
    },
    amenities: record.amenities.map((id) => ({
      id,
      label: AMENITY_LABELS[locale][id],
    })),
    highlights: localized.highlights,
    accessOverview: localized.accessOverview,
    maxStayNote: localized.maxStayNote,
    syntheticNotice:
      locale === 'ar'
        ? 'بيانات صالات تجريبية (غير متصلة بنظام حجز أو سعة مباشرة)'
        : 'Synthetic lounge preview data (no live availability or booking)',
    href: `/services/lounges/${record.slug}`,
  }
}

export function getAllLoungeSlugs(): string[] {
  return SYNTHETIC_LOUNGES.map((item) => item.slug)
}

export function getMockLounges(locale: Locale): LoungeDetail[] {
  return SYNTHETIC_LOUNGES.map((record) => materializeLounge(record, locale))
}

export function getMockLoungeBySlug(locale: Locale, slug: string): LoungeDetail | null {
  const normalized = slug.trim().toLowerCase()
  const match = SYNTHETIC_LOUNGES.find((item) => item.slug === normalized)
  return match ? materializeLounge(match, locale) : null
}

export function getMockRelatedLounges(
  locale: Locale,
  lounge: LoungeDetail,
  limit = 3,
): LoungeDetail[] {
  const all = getMockLounges(locale).filter((item) => item.slug !== lounge.slug)
  const sameZone = all.filter((item) => item.location.zone === lounge.location.zone)
  const otherZones = all.filter((item) => item.location.zone !== lounge.location.zone)
  return [...sameZone, ...otherZones].slice(0, limit)
}

export function queryMockLounges(locale: Locale, query: LoungeQuery = {}): LoungeDirectoryPage {
  const all = getMockLounges(locale)
  const zoneFilter = query.zone && query.zone !== 'all' ? query.zone : null
  const concourseFilter = query.concourse && query.concourse !== 'all' ? query.concourse : null
  const amenityFilter = query.amenity && query.amenity !== 'all' ? query.amenity : null
  const search = (query.q ?? '').trim().toLowerCase()

  const zones: LoungeFacetOption<LoungeZoneId>[] = (
    ['departures', 'arrivals', 'transit'] as LoungeZoneId[]
  ).map((id) => ({
    id,
    label: ZONE_LABELS[locale][id],
    count: all.filter((item) => item.location.zone === id).length,
  }))

  const concourses: LoungeFacetOption<LoungeConcourseId>[] = (
    [
      'concourse-a',
      'concourse-b',
      'concourse-c',
      'concourse-d',
      'landside-arrivals',
    ] as LoungeConcourseId[]
  ).map((id) => ({
    id,
    label: CONCOURSE_LABELS[locale][id],
    count: all.filter((item) => item.location.concourse === id).length,
  }))

  const amenities: LoungeFacetOption<LoungeAmenityId>[] = (
    [
      'wifi',
      'dining',
      'showers',
      'quiet-zones',
      'family-area',
      'business-center',
      'prayer-room',
      'spa',
      'accessible',
    ] as LoungeAmenityId[]
  ).map((id) => ({
    id,
    label: AMENITY_LABELS[locale][id],
    count: all.filter((item) => item.amenities.some((a) => a.id === id)).length,
  }))

  const items = all.filter((lounge) => {
    if (zoneFilter && lounge.location.zone !== zoneFilter) return false
    if (concourseFilter && lounge.location.concourse !== concourseFilter) return false
    if (amenityFilter && !lounge.amenities.some((a) => a.id === amenityFilter)) return false
    if (search) {
      const haystack = [
        lounge.name,
        lounge.operator,
        lounge.shortDescription,
        lounge.location.terminal,
        lounge.location.zoneLabel,
        lounge.location.concourseLabel,
        lounge.location.gateProximity,
        lounge.hours.summary,
        ...lounge.amenities.map((a) => a.label),
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(search)) return false
    }
    return true
  })

  return {
    items,
    totalItems: items.length,
    zones,
    concourses,
    amenities,
  }
}

/**
 * Enforces a bounded timeout on async lounge adapter operations and cleans up
 * timers and abort listeners in finally.
 */
export async function withLoungeTimeout<T>(
  work: () => Promise<T>,
  timeoutMs = DEFAULT_LOUNGE_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw Object.assign(new Error('Lounge request aborted'), { code: 'UNAVAILABLE' as const })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            Object.assign(new Error(`Lounge request timed out after ${timeoutMs}ms`), {
              code: 'TIMEOUT' as const,
            }),
          )
        }, timeoutMs)

        if (signal) {
          onAbort = () => {
            reject(
              Object.assign(new Error('Lounge request aborted'), {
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

function classifyLoungeError(error: unknown): LoungeAdapterErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Lounge discovery service error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'CONTRACT_NOT_VERIFIED') {
      return { code: 'CONTRACT_NOT_VERIFIED', message, retryable: false }
    }
    if (code === 'NETWORK_ERROR') return { code: 'NETWORK_ERROR', message, retryable: true }
    if (code === 'INVALID_RESPONSE') {
      return { code: 'INVALID_RESPONSE', message, retryable: false }
    }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message:
      error instanceof Error
        ? error.message
        : 'Lounge discovery service is temporarily unavailable',
    retryable: true,
  }
}

export type MockLoungeAdapterOptions = {
  /** Optional simulated delay in ms for timeout/loading tests. */
  simulatedDelayMs?: number
  /** Optional simulated error code for error/unavailable tests. */
  simulateError?: LoungeAdapterErrorCode
}

/**
 * Local development and CI synthetic lounge discovery adapter.
 * Always marks responses with `isMockData: true` so pages stay `noindex, nofollow`.
 */
export class MockLoungeDiscoveryAdapter implements LoungeDiscoveryAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockLoungeAdapterOptions

  constructor(options: MockLoungeAdapterOptions = {}) {
    this.options = options
  }

  private async run<T>(
    work: () => T,
    requestOptions?: LoungeRequestOptions,
  ): Promise<LoungeResult<T>> {
    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_LOUNGE_TIMEOUT_MS
    try {
      const data = await withLoungeTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated lounge adapter error: ${this.options.simulateError}`),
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
      return { ok: false, source: 'mock', isMockData: true, error: classifyLoungeError(error) }
    }
  }

  listLounges(
    locale: Locale,
    query?: LoungeQuery,
    options?: LoungeRequestOptions,
  ): Promise<LoungeResult<LoungeDirectoryPage>> {
    return this.run(() => queryMockLounges(locale, query), options)
  }

  getLoungeBySlug(
    locale: Locale,
    slug: string,
    options?: LoungeRequestOptions,
  ): Promise<LoungeResult<LoungeDetail | null>> {
    return this.run(() => getMockLoungeBySlug(locale, slug), options)
  }

  getRelatedLounges(
    locale: Locale,
    lounge: LoungeDetail,
    limit = 3,
    options?: LoungeRequestOptions,
  ): Promise<LoungeResult<LoungeDetail[]>> {
    return this.run(() => getMockRelatedLounges(locale, lounge, limit), options)
  }

  listLoungeSlugs(): Promise<LoungeResult<string[]>> {
    return this.run(() => getAllLoungeSlugs())
  }
}

/**
 * Live lounge discovery adapter placeholder.
 * Fails closed without inventing GraphQL queries, REST endpoints, or live capacity fields
 * until backend lounge content and service contracts are approved and verified.
 */
export class PendingLiveLoungeAdapter implements LoungeDiscoveryAdapter {
  readonly mode = 'live' as const

  private failClosed<T>(): Promise<LoungeResult<T>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'CONTRACT_NOT_VERIFIED',
        message:
          'Live lounge discovery integration is pending verified CMS/GraphQL schema and Phase 4 service contracts.',
        retryable: false,
      },
    })
  }

  listLounges(): Promise<LoungeResult<LoungeDirectoryPage>> {
    return this.failClosed()
  }

  getLoungeBySlug(): Promise<LoungeResult<LoungeDetail | null>> {
    return this.failClosed()
  }

  getRelatedLounges(): Promise<LoungeResult<LoungeDetail[]>> {
    return this.failClosed()
  }

  listLoungeSlugs(): Promise<LoungeResult<string[]>> {
    return this.failClosed()
  }
}

export function resolveLoungeAdapterMode(envValue?: string): LoungeAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createLoungeDiscoveryAdapter(
  mode: LoungeAdapterMode = resolveLoungeAdapterMode(process.env.LOUNGE_ADAPTER_MODE),
  mockOptions?: MockLoungeAdapterOptions,
): LoungeDiscoveryAdapter {
  if (mode === 'live') {
    return new PendingLiveLoungeAdapter()
  }
  return new MockLoungeDiscoveryAdapter(mockOptions)
}

export function getLoungeDiscoveryAdapter(): LoungeDiscoveryAdapter {
  return createLoungeDiscoveryAdapter()
}
