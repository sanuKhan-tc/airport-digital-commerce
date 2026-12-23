import type { Locale } from '../../../../../packages/contracts/src/airport'

export type ShuttleRegion = 'dubai' | 'abu_dhabi' | 'yas_island' | 'al_ain'
export type ShuttleDirection = 'from_airport' | 'to_airport' | 'bidirectional'
export type ShuttleSelectionDirection = 'from_airport' | 'to_airport'
export type ShuttleRouteStatus = 'scheduled_preview' | 'limited_preview' | 'unavailable_preview'
export type ShuttleDepartureAvailability = 'preview_available' | 'preview_unavailable'
export type ShuttleAdapterMode = 'mock' | 'live'

export type ShuttleAdapterErrorCode =
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'CONTRACT_PENDING'
  | 'INVALID_INPUT'
  | 'DEPARTURE_UNAVAILABLE'

export const MIN_PREVIEW_PASSENGERS = 1
export const MAX_PREVIEW_PASSENGERS = 6

export type ShuttleDepartureOption = {
  id: string
  time: string
  boardingBay: string
  serviceNote: string
  direction: ShuttleSelectionDirection
  availability: ShuttleDepartureAvailability
  availabilityLabel: string
}

export type ShuttleSelectionInput = {
  routeSlug: string
  direction: ShuttleSelectionDirection
  departureId: string
  passengers: number
}

export type ShuttleSelectionSummary = {
  routeId: string
  routeSlug: string
  routeCode: string
  routeName: string
  direction: ShuttleSelectionDirection
  directionLabel: string
  pickupPoint: string
  dropoffPoint: string
  departureId: string
  departureTime: string
  boardingBay: string
  durationLabel: string
  passengers: number
  indicativeUnitFareAed: number
  indicativeTotalFareAed: number
  currency: 'AED'
  isMockData: true
  previewDisclaimer: string
}

export type ShuttleAdapterErrorDetail = {
  code: ShuttleAdapterErrorCode
  message: string
  retryable: boolean
}

export type ShuttleDepartureSlot = {
  time: string
  boardingBay: string
  serviceNote: string
}

export type ShuttleRoute = {
  id: string
  slug: string
  code: string
  name: string
  origin: string
  destination: string
  region: ShuttleRegion
  regionLabel: string
  direction: ShuttleDirection
  directionLabel: string
  durationMinutes: number
  durationLabel: string
  frequencyLabel: string
  operatingHours: string
  indicativeFareAed: number
  currency: 'AED'
  status: ShuttleRouteStatus
  statusLabel: string
  summary: string
  pickupPoint: string
  dropoffPoint: string
  stops: string[]
  amenities: string[]
  schedulePreview: ShuttleDepartureSlot[]
  disclaimer: string
  href: string
}

export type ShuttleRegionFacet = {
  id: ShuttleRegion
  label: string
  count: number
}

export type ShuttleQuery = {
  region?: ShuttleRegion | 'all'
  direction?: ShuttleDirection | 'all'
  q?: string
}

export type ShuttleDiscoveryPageResult = {
  locale: Locale
  isMockData: boolean
  items: ShuttleRoute[]
  totalItems: number
  totalAvailableRoutes: number
  regions: ShuttleRegionFacet[]
}

export type ShuttleResult<T> =
  | {
      ok: true
      source: ShuttleAdapterMode
      isMockData: boolean
      data: T
    }
  | {
      ok: false
      source: ShuttleAdapterMode
      isMockData: boolean
      error: ShuttleAdapterErrorDetail
    }

export type ShuttleRequestOptions = {
  timeoutMs?: number
  signal?: AbortSignal
}

export interface ShuttleDiscoveryAdapter {
  readonly mode: ShuttleAdapterMode
  listRoutes(
    locale: Locale,
    query?: ShuttleQuery,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleDiscoveryPageResult>>
  getRouteBySlug(
    locale: Locale,
    slug: string,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleRoute | null>>
  listRouteSlugs(): Promise<ShuttleResult<string[]>>
  getSelectionDepartures(
    locale: Locale,
    slug: string,
    direction: ShuttleSelectionDirection,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleDepartureOption[]>>
  buildSelectionSummary(
    locale: Locale,
    input: ShuttleSelectionInput,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleSelectionSummary>>
}

export const DEFAULT_SHUTTLE_TIMEOUT_MS = 8000

const DISCLAIMER_EN =
  'Synthetic mock schedule and indicative fare preview only. Live seat availability, reservations, and payments are not enabled until backend shuttle contracts are approved.'

const DISCLAIMER_AR =
  'جدول رحلات تجريبي وأجرة استرشادية فقط. لا يشمل ذلك توفر المقاعد المباشر أو الحجز أو الدفع لحين اعتماد عقود خدمة الحافلات الخلفية.'

const ROUTES_EN: ShuttleRoute[] = [
  {
    id: 'auh-dubai-ibn-battuta',
    slug: 'auh-dubai-ibn-battuta',
    code: 'AUH-DXB-01',
    name: 'Terminal A → Dubai (Ibn Battuta)',
    origin: 'Zayed International Airport (Terminal A)',
    destination: 'Dubai — Ibn Battuta Bus Station',
    region: 'dubai',
    regionLabel: 'Dubai',
    direction: 'from_airport',
    directionLabel: 'From Terminal A',
    durationMinutes: 65,
    durationLabel: '65 mins',
    frequencyLabel: 'Every 60 mins · 24/7',
    operatingHours: '00:00 – 23:59 (Daily)',
    indicativeFareAed: 35,
    currency: 'AED',
    status: 'scheduled_preview',
    statusLabel: 'Mock Schedule',
    summary:
      'Direct air-conditioned Airport Express coach connecting Terminal A Arrivals with Dubai Ibn Battuta Metro & Bus Station.',
    pickupPoint: 'Terminal A Arrivals — Lower Curbside, Bay 1',
    dropoffPoint: 'Ibn Battuta Bus Station — Airport Express Bay',
    stops: ['Terminal A Arrivals (Bay 1)', 'E11 Highway Express (Non-stop)', 'Ibn Battuta Bus Station'],
    amenities: ['Onboard Wi-Fi', 'Dedicated luggage hold', 'USB charging', 'Wheelchair accessible ramp'],
    schedulePreview: [
      { time: '08:00', boardingBay: 'Bay 1', serviceNote: 'Direct express (mock)' },
      { time: '09:00', boardingBay: 'Bay 1', serviceNote: 'Direct express (mock)' },
      { time: '10:00', boardingBay: 'Bay 1', serviceNote: 'Direct express (mock)' },
      { time: '11:00', boardingBay: 'Bay 1', serviceNote: 'Direct express (mock)' },
    ],
    disclaimer: DISCLAIMER_EN,
    href: '/services/shuttle/auh-dubai-ibn-battuta',
  },
  {
    id: 'dubai-ibn-battuta-auh',
    slug: 'dubai-ibn-battuta-auh',
    code: 'DXB-AUH-02',
    name: 'Dubai (Ibn Battuta) → Terminal A',
    origin: 'Dubai — Ibn Battuta Bus Station',
    destination: 'Zayed International Airport (Terminal A)',
    region: 'dubai',
    regionLabel: 'Dubai',
    direction: 'to_airport',
    directionLabel: 'To Terminal A',
    durationMinutes: 65,
    durationLabel: '65 mins',
    frequencyLabel: 'Every 60 mins · 24/7',
    operatingHours: '00:00 – 23:59 (Daily)',
    indicativeFareAed: 35,
    currency: 'AED',
    status: 'scheduled_preview',
    statusLabel: 'Mock Schedule',
    summary:
      'Return express coach from Dubai Ibn Battuta direct to Terminal A Departures curbside for departing passengers.',
    pickupPoint: 'Ibn Battuta Bus Station — Airport Express Platform A',
    dropoffPoint: 'Terminal A Departures — Upper Curbside',
    stops: ['Ibn Battuta Bus Station', 'E11 Highway Express (Non-stop)', 'Terminal A Departures'],
    amenities: ['Onboard Wi-Fi', 'Dedicated luggage hold', 'USB charging', 'Air-conditioned cabin'],
    schedulePreview: [
      { time: '08:30', boardingBay: 'Platform A', serviceNote: 'Direct to Departures (mock)' },
      { time: '09:30', boardingBay: 'Platform A', serviceNote: 'Direct to Departures (mock)' },
      { time: '10:30', boardingBay: 'Platform A', serviceNote: 'Direct to Departures (mock)' },
      { time: '11:30', boardingBay: 'Platform A', serviceNote: 'Direct to Departures (mock)' },
    ],
    disclaimer: DISCLAIMER_EN,
    href: '/services/shuttle/dubai-ibn-battuta-auh',
  },
  {
    id: 'auh-abu-dhabi-city',
    slug: 'auh-abu-dhabi-city',
    code: 'AUH-CTY-03',
    name: 'Terminal A → Abu Dhabi City Centre',
    origin: 'Zayed International Airport (Terminal A)',
    destination: 'Abu Dhabi City — Al Maryah & Corniche',
    region: 'abu_dhabi',
    regionLabel: 'Abu Dhabi City',
    direction: 'bidirectional',
    directionLabel: 'Both Directions',
    durationMinutes: 35,
    durationLabel: '35 mins',
    frequencyLabel: 'Every 30 mins',
    operatingHours: '05:00 – 01:00 (Daily)',
    indicativeFareAed: 20,
    currency: 'AED',
    status: 'scheduled_preview',
    statusLabel: 'Mock Schedule',
    summary:
      'Frequent city transfer linking Terminal A with Al Maryah Island, Abu Dhabi Mall, and the Corniche hospitality district.',
    pickupPoint: 'Terminal A Arrivals — Lower Curbside, Bay 3',
    dropoffPoint: 'Al Maryah Island & Corniche Central Stop',
    stops: ['Terminal A Arrivals (Bay 3)', 'Al Maryah Island', 'Abu Dhabi Mall', 'Corniche West'],
    amenities: ['Onboard Wi-Fi', 'Luggage racks', 'Air-conditioned cabin', 'Step-free boarding'],
    schedulePreview: [
      { time: '08:15', boardingBay: 'Bay 3', serviceNote: 'City loop (mock)' },
      { time: '08:45', boardingBay: 'Bay 3', serviceNote: 'City loop (mock)' },
      { time: '09:15', boardingBay: 'Bay 3', serviceNote: 'City loop (mock)' },
      { time: '09:45', boardingBay: 'Bay 3', serviceNote: 'City loop (mock)' },
    ],
    disclaimer: DISCLAIMER_EN,
    href: '/services/shuttle/auh-abu-dhabi-city',
  },
  {
    id: 'auh-yas-island',
    slug: 'auh-yas-island',
    code: 'AUH-YAS-04',
    name: 'Terminal A → Yas Island Hotels',
    origin: 'Zayed International Airport (Terminal A)',
    destination: 'Yas Island — Marina & Theme Parks',
    region: 'yas_island',
    regionLabel: 'Yas Island',
    direction: 'bidirectional',
    directionLabel: 'Both Directions',
    durationMinutes: 15,
    durationLabel: '15 mins',
    frequencyLabel: 'Every 20 mins',
    operatingHours: '06:00 – 00:00 (Daily)',
    indicativeFareAed: 15,
    currency: 'AED',
    status: 'scheduled_preview',
    statusLabel: 'Mock Schedule',
    summary:
      'Short-hop express shuttle connecting Terminal A to Yas Marina, Yas Plaza Hotels, Ferrari World, and SeaWorld Yas Island.',
    pickupPoint: 'Terminal A Arrivals — Lower Curbside, Bay 4',
    dropoffPoint: 'Yas Plaza & Yas Bay Waterfront',
    stops: ['Terminal A Arrivals (Bay 4)', 'Yas Plaza Hotels', 'Ferrari World Plaza', 'Yas Bay Waterfront'],
    amenities: ['Family luggage space', 'Onboard Wi-Fi', 'Air-conditioned cabin'],
    schedulePreview: [
      { time: '08:00', boardingBay: 'Bay 4', serviceNote: 'Yas Island loop (mock)' },
      { time: '08:20', boardingBay: 'Bay 4', serviceNote: 'Yas Island loop (mock)' },
      { time: '08:40', boardingBay: 'Bay 4', serviceNote: 'Yas Island loop (mock)' },
      { time: '09:00', boardingBay: 'Bay 4', serviceNote: 'Yas Island loop (mock)' },
    ],
    disclaimer: DISCLAIMER_EN,
    href: '/services/shuttle/auh-yas-island',
  },
  {
    id: 'auh-saadiyat-cultural',
    slug: 'auh-saadiyat-cultural',
    code: 'AUH-SAD-05',
    name: 'Terminal A → Saadiyat Cultural District',
    origin: 'Zayed International Airport (Terminal A)',
    destination: 'Saadiyat Island — Louvre & Beach Resorts',
    region: 'abu_dhabi',
    regionLabel: 'Abu Dhabi City',
    direction: 'from_airport',
    directionLabel: 'From Terminal A',
    durationMinutes: 25,
    durationLabel: '25 mins',
    frequencyLabel: 'Every 45 mins',
    operatingHours: '07:00 – 22:30 (Daily)',
    indicativeFareAed: 25,
    currency: 'AED',
    status: 'limited_preview',
    statusLabel: 'Limited Preview',
    summary:
      'Direct coastal shuttle to Louvre Abu Dhabi, Manarat Al Saadiyat, and Saadiyat Island beachfront resorts.',
    pickupPoint: 'Terminal A Arrivals — Lower Curbside, Bay 5',
    dropoffPoint: 'Louvre Abu Dhabi & Saadiyat Resort Strip',
    stops: ['Terminal A Arrivals (Bay 5)', 'Louvre Abu Dhabi', 'Saadiyat Beach Resorts'],
    amenities: ['Onboard Wi-Fi', 'Dedicated luggage hold', 'USB charging'],
    schedulePreview: [
      { time: '08:30', boardingBay: 'Bay 5', serviceNote: 'Daytime preview (mock)' },
      { time: '09:15', boardingBay: 'Bay 5', serviceNote: 'Daytime preview (mock)' },
      { time: '10:00', boardingBay: 'Bay 5', serviceNote: 'Daytime preview (mock)' },
    ],
    disclaimer: DISCLAIMER_EN,
    href: '/services/shuttle/auh-saadiyat-cultural',
  },
  {
    id: 'auh-al-ain-express',
    slug: 'auh-al-ain-express',
    code: 'AUH-AAN-06',
    name: 'Terminal A → Al Ain Central Coach',
    origin: 'Zayed International Airport (Terminal A)',
    destination: 'Al Ain Central Bus Station',
    region: 'al_ain',
    regionLabel: 'Al Ain',
    direction: 'bidirectional',
    directionLabel: 'Both Directions',
    durationMinutes: 95,
    durationLabel: '95 mins',
    frequencyLabel: 'Every 120 mins (Seasonal preview)',
    operatingHours: 'Schedule under review',
    indicativeFareAed: 45,
    currency: 'AED',
    status: 'unavailable_preview',
    statusLabel: 'Temporarily Unavailable',
    summary:
      'Intercity coach corridor linking Terminal A with Al Ain Central Bus Station. Currently shown as unavailable in mock preview.',
    pickupPoint: 'Terminal A Arrivals — Lower Curbside, Bay 6',
    dropoffPoint: 'Al Ain Central Bus Station',
    stops: ['Terminal A Arrivals (Bay 6)', 'E22 Highway Corridor', 'Al Ain Central Bus Station'],
    amenities: ['Reclining seats', 'Luggage compartment', 'Air-conditioned cabin'],
    schedulePreview: [],
    disclaimer: DISCLAIMER_EN,
    href: '/services/shuttle/auh-al-ain-express',
  },
]

const ROUTES_AR: ShuttleRoute[] = [
  {
    ...ROUTES_EN[0],
    name: 'مبنى المسافرين A ← دبي (ابن بطوطة)',
    origin: 'مطار زايد الدولي (مبنى المسافرين A)',
    destination: 'دبي — محطة حافلات ابن بطوطة',
    regionLabel: 'دبي',
    directionLabel: 'من مبنى المسافرين A',
    durationLabel: '65 دقيقة',
    frequencyLabel: 'كل 60 دقيقة · على مدار الساعة',
    operatingHours: '00:00 – 23:59 (يومياً)',
    statusLabel: 'جدول تجريبي',
    summary:
      'حافلة مطار إكسبريس مكيفة ومباشرة تربط صالة الوصول في مبنى المسافرين A بمحطة مترو وحافلات ابن بطوطة في دبي.',
    pickupPoint: 'صالة الوصول مبنى A — الرصيف السفلي، موقف 1',
    dropoffPoint: 'محطة حافلات ابن بطوطة — موقف مطار إكسبريس',
    stops: ['صالة الوصول مبنى A (موقف 1)', 'طريق E11 السريع (مباشر)', 'محطة حافلات ابن بطوطة'],
    amenities: ['واي فاي مجاني', 'مساحة مخصصة للأمتعة', 'منافذ شحن USB', 'مجهز لذوي الهمم'],
    schedulePreview: [
      { time: '08:00', boardingBay: 'موقف 1', serviceNote: 'رحلة مباشرة (تجريبي)' },
      { time: '09:00', boardingBay: 'موقف 1', serviceNote: 'رحلة مباشرة (تجريبي)' },
      { time: '10:00', boardingBay: 'موقف 1', serviceNote: 'رحلة مباشرة (تجريبي)' },
      { time: '11:00', boardingBay: 'موقف 1', serviceNote: 'رحلة مباشرة (تجريبي)' },
    ],
    disclaimer: DISCLAIMER_AR,
  },
  {
    ...ROUTES_EN[1],
    name: 'دبي (ابن بطوطة) ← مبنى المسافرين A',
    origin: 'دبي — محطة حافلات ابن بطوطة',
    destination: 'مطار زايد الدولي (مبنى المسافرين A)',
    regionLabel: 'دبي',
    directionLabel: 'إلى مبنى المسافرين A',
    durationLabel: '65 دقيقة',
    frequencyLabel: 'كل 60 دقيقة · على مدار الساعة',
    operatingHours: '00:00 – 23:59 (يومياً)',
    statusLabel: 'جدول تجريبي',
    summary:
      'حافلة عودة مباشرة من محطة ابن بطوطة في دبي إلى صالة المغادرة في مبنى المسافرين A.',
    pickupPoint: 'محطة حافلات ابن بطوطة — منصة مطار إكسبريس A',
    dropoffPoint: 'صالة المغادرة مبنى A — الرصيف العلوي',
    stops: ['محطة حافلات ابن بطوطة', 'طريق E11 السريع (مباشر)', 'صالة المغادرة مبنى A'],
    amenities: ['واي فاي مجاني', 'مساحة مخصصة للأمتعة', 'منافذ شحن USB', 'مقصورة مكيفة'],
    schedulePreview: [
      { time: '08:30', boardingBay: 'منصة A', serviceNote: 'مباشر للمغادرة (تجريبي)' },
      { time: '09:30', boardingBay: 'منصة A', serviceNote: 'مباشر للمغادرة (تجريبي)' },
      { time: '10:30', boardingBay: 'منصة A', serviceNote: 'مباشر للمغادرة (تجريبي)' },
      { time: '11:30', boardingBay: 'منصة A', serviceNote: 'مباشر للمغادرة (تجريبي)' },
    ],
    disclaimer: DISCLAIMER_AR,
  },
  {
    ...ROUTES_EN[2],
    name: 'مبنى المسافرين A ← وسط مدينة أبوظبي',
    origin: 'مطار زايد الدولي (مبنى المسافرين A)',
    destination: 'وسط أبوظبي — جزيرة المارية والكورنيش',
    regionLabel: 'مدينة أبوظبي',
    directionLabel: 'كلا الاتجاهين',
    durationLabel: '35 دقيقة',
    frequencyLabel: 'كل 30 دقيقة',
    operatingHours: '05:00 – 01:00 (يومياً)',
    statusLabel: 'جدول تجريبي',
    summary:
      'حافلات منتظمة تربط مبنى المسافرين A بجزيرة المارية وأبوظبي مول ومنطقة الكورنيش.',
    pickupPoint: 'صالة الوصول مبنى A — الرصيف السفلي، موقف 3',
    dropoffPoint: 'جزيرة المارية ومحطة الكورنيش المركزية',
    stops: ['صالة الوصول مبنى A (موقف 3)', 'جزيرة المارية', 'أبوظبي مول', 'غرب الكورنيش'],
    amenities: ['واي فاي مجاني', 'رفوف للأمتعة', 'مقصورة مكيفة', 'صعود ميسر بدون درجات'],
    schedulePreview: [
      { time: '08:15', boardingBay: 'موقف 3', serviceNote: 'مسار المدينة (تجريبي)' },
      { time: '08:45', boardingBay: 'موقف 3', serviceNote: 'مسار المدينة (تجريبي)' },
      { time: '09:15', boardingBay: 'موقف 3', serviceNote: 'مسار المدينة (تجريبي)' },
      { time: '09:45', boardingBay: 'موقف 3', serviceNote: 'مسار المدينة (تجريبي)' },
    ],
    disclaimer: DISCLAIMER_AR,
  },
  {
    ...ROUTES_EN[3],
    name: 'مبنى المسافرين A ← فنادق جزيرة ياس',
    origin: 'مطار زايد الدولي (مبنى المسافرين A)',
    destination: 'جزيرة ياس — ياس مارينا والمدن الترفيهية',
    regionLabel: 'جزيرة ياس',
    directionLabel: 'كلا الاتجاهين',
    durationLabel: '15 دقيقة',
    frequencyLabel: 'كل 20 دقيقة',
    operatingHours: '06:00 – 00:00 (يومياً)',
    statusLabel: 'جدول تجريبي',
    summary:
      'حافلة سريعة تربط مبنى المسافرين A بفنادق ياس بلازا وعالم فيراري وسي وورلد وواجهة ياس باي.',
    pickupPoint: 'صالة الوصول مبنى A — الرصيف السفلي، موقف 4',
    dropoffPoint: 'ياس بلازا وواجهة ياس باي البحرية',
    stops: ['صالة الوصول مبنى A (موقف 4)', 'فنادق ياس بلازا', 'عالم فيراري', 'واجهة ياس باي'],
    amenities: ['مساحة لأمتعة العائلات', 'واي فاي مجاني', 'مقصورة مكيفة'],
    schedulePreview: [
      { time: '08:00', boardingBay: 'موقف 4', serviceNote: 'مسار جزيرة ياس (تجريبي)' },
      { time: '08:20', boardingBay: 'موقف 4', serviceNote: 'مسار جزيرة ياس (تجريبي)' },
      { time: '08:40', boardingBay: 'موقف 4', serviceNote: 'مسار جزيرة ياس (تجريبي)' },
      { time: '09:00', boardingBay: 'موقف 4', serviceNote: 'مسار جزيرة ياس (تجريبي)' },
    ],
    disclaimer: DISCLAIMER_AR,
  },
  {
    ...ROUTES_EN[4],
    name: 'مبنى المسافرين A ← المنطقة الثقافية بالسعديات',
    origin: 'مطار زايد الدولي (مبنى المسافرين A)',
    destination: 'جزيرة السعديات — اللوفر والمنتجعات الشاطئية',
    regionLabel: 'مدينة أبوظبي',
    directionLabel: 'من مبنى المسافرين A',
    durationLabel: '25 دقيقة',
    frequencyLabel: 'كل 45 دقيقة',
    operatingHours: '07:00 – 22:30 (يومياً)',
    statusLabel: 'معاينة محدودة',
    summary:
      'نقل مباشر إلى متحف اللوفر أبوظبي ومنارة السعديات ومنتجعات جزيرة السعديات الشاطئية.',
    pickupPoint: 'صالة الوصول مبنى A — الرصيف السفلي، موقف 5',
    dropoffPoint: 'اللوفر أبوظبي ومنتجعات السعديات',
    stops: ['صالة الوصول مبنى A (موقف 5)', 'اللوفر أبوظبي', 'منتجعات شاطئ السعديات'],
    amenities: ['واي فاي مجاني', 'مساحة مخصصة للأمتعة', 'منافذ شحن USB'],
    schedulePreview: [
      { time: '08:30', boardingBay: 'موقف 5', serviceNote: 'رحلة نهارية (تجريبي)' },
      { time: '09:15', boardingBay: 'موقف 5', serviceNote: 'رحلة نهارية (تجريبي)' },
      { time: '10:00', boardingBay: 'موقف 5', serviceNote: 'رحلة نهارية (تجريبي)' },
    ],
    disclaimer: DISCLAIMER_AR,
  },
  {
    ...ROUTES_EN[5],
    name: 'مبنى المسافرين A ← حافلة العين المركزية',
    origin: 'مطار زايد الدولي (مبنى المسافرين A)',
    destination: 'محطة حافلات العين المركزية',
    regionLabel: 'العين',
    directionLabel: 'كلا الاتجاهين',
    durationLabel: '95 دقيقة',
    frequencyLabel: 'كل 120 دقيقة (معاينة موسمية)',
    operatingHours: 'الجدول قيد المراجعة',
    statusLabel: 'غير متوفر مؤقتاً',
    summary:
      'خط بين المدن يربط مبنى المسافرين A بمحطة حافلات العين المركزية. معروض كمسار غير متوفر مؤقتاً في المعاينة التجريبية.',
    pickupPoint: 'صالة الوصول مبنى A — الرصيف السفلي، موقف 6',
    dropoffPoint: 'محطة حافلات العين المركزية',
    stops: ['صالة الوصول مبنى A (موقف 6)', 'طريق E22 السريع', 'محطة حافلات العين المركزية'],
    amenities: ['مقاعد مريحة', 'مقصورة للأمتعة', 'تكييف مركزي'],
    schedulePreview: [],
    disclaimer: DISCLAIMER_AR,
  },
]

const REGION_ORDER: ShuttleRegion[] = ['dubai', 'abu_dhabi', 'yas_island', 'al_ain']

export function getShuttleRoutes(locale: Locale): ShuttleRoute[] {
  return locale === 'ar' ? ROUTES_AR : ROUTES_EN
}

export function queryShuttleRoutes(
  locale: Locale,
  query: ShuttleQuery = {},
): ShuttleDiscoveryPageResult {
  const all = getShuttleRoutes(locale)
  const region = query.region && query.region !== 'all' ? query.region : 'all'
  const direction = query.direction && query.direction !== 'all' ? query.direction : 'all'
  const term = (query.q || '').trim().toLowerCase()

  let filtered = all
  if (region !== 'all') {
    filtered = filtered.filter((route) => route.region === region)
  }
  if (direction !== 'all') {
    filtered = filtered.filter((route) => route.direction === direction)
  }
  if (term) {
    filtered = filtered.filter(
      (route) =>
        route.name.toLowerCase().includes(term) ||
        route.origin.toLowerCase().includes(term) ||
        route.destination.toLowerCase().includes(term) ||
        route.code.toLowerCase().includes(term) ||
        route.regionLabel.toLowerCase().includes(term) ||
        route.stops.some((stop) => stop.toLowerCase().includes(term)),
    )
  }

  const regions: ShuttleRegionFacet[] = REGION_ORDER.map((id) => {
    const matching = all.filter((route) => route.region === id)
    return {
      id,
      label: matching[0]?.regionLabel ?? id,
      count: matching.length,
    }
  }).filter((facet) => facet.count > 0)

  return {
    locale,
    isMockData: true,
    items: filtered,
    totalItems: filtered.length,
    totalAvailableRoutes: all.length,
    regions,
  }
}

export async function withShuttleTimeout<T>(
  work: () => Promise<T>,
  timeoutMs = DEFAULT_SHUTTLE_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw Object.assign(new Error('Shuttle request aborted'), { code: 'UNAVAILABLE' as const })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            Object.assign(new Error(`Shuttle request timed out after ${timeoutMs}ms`), {
              code: 'TIMEOUT' as const,
            }),
          )
        }, timeoutMs)

        if (signal) {
          onAbort = () => {
            reject(
              Object.assign(new Error('Shuttle request aborted'), {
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

function classifyShuttleError(error: unknown): ShuttleAdapterErrorDetail {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Shuttle discovery error'
    if (code === 'TIMEOUT') return { code: 'TIMEOUT', message, retryable: true }
    if (code === 'CONTRACT_PENDING') return { code: 'CONTRACT_PENDING', message, retryable: false }
    if (code === 'INVALID_INPUT') return { code: 'INVALID_INPUT', message, retryable: false }
    if (code === 'DEPARTURE_UNAVAILABLE') {
      return { code: 'DEPARTURE_UNAVAILABLE', message, retryable: false }
    }
    if (code === 'UNAVAILABLE') return { code: 'UNAVAILABLE', message, retryable: true }
  }
  return {
    code: 'UNAVAILABLE',
    message: error instanceof Error ? error.message : 'Shuttle service is temporarily unavailable',
    retryable: true,
  }
}

export function getSupportedSelectionDirections(
  routeDirection: ShuttleDirection,
): ShuttleSelectionDirection[] {
  if (routeDirection === 'bidirectional') {
    return ['from_airport', 'to_airport']
  }
  return [routeDirection]
}

export function getSelectionDirectionLabel(
  locale: Locale,
  direction: ShuttleSelectionDirection,
): string {
  if (locale === 'ar') {
    return direction === 'from_airport' ? 'من مبنى المسافرين A' : 'إلى مبنى المسافرين A'
  }
  return direction === 'from_airport' ? 'From Terminal A' : 'To Terminal A'
}

function shiftMockTime(time: string, deltaMinutes: number): string {
  const [hoursStr, minsStr] = time.split(':')
  const total = Number(hoursStr) * 60 + Number(minsStr) + deltaMinutes
  const normalized = ((total % 1440) + 1440) % 1440
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0')
  const mm = String(normalized % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

export function getMockDeparturesForRoute(
  locale: Locale,
  route: ShuttleRoute,
  direction: ShuttleSelectionDirection,
): ShuttleDepartureOption[] {
  const supported = getSupportedSelectionDirections(route.direction)
  if (!supported.includes(direction) || route.schedulePreview.length === 0) {
    return []
  }

  const isReturnOnBidirectional = route.direction === 'bidirectional' && direction === 'to_airport'
  const availableLabel = locale === 'ar' ? 'موعد تجريبي متاح' : 'Mock slot available'
  const unavailableLabel = locale === 'ar' ? 'غير متوفر في المعاينة' : 'Unavailable in preview'

  return route.schedulePreview.map((slot, index) => {
    const time = isReturnOnBidirectional ? shiftMockTime(slot.time, 15) : slot.time
    const boardingBay = isReturnOnBidirectional
      ? locale === 'ar'
        ? 'محطة المدينة — موقف الإياب'
        : 'City Stop — Return Bay'
      : slot.boardingBay
    // Mark the first slot on multi-slot routes as unavailable in mock preview so
    // unavailable departure handling can be experienced and tested deterministically.
    const isUnavailable = index === 0 && route.schedulePreview.length > 1
    return {
      id: `${route.slug}:${direction}:${time.replace(':', '')}`,
      time,
      boardingBay,
      serviceNote: slot.serviceNote,
      direction,
      availability: isUnavailable ? 'preview_unavailable' : 'preview_available',
      availabilityLabel: isUnavailable ? unavailableLabel : availableLabel,
    }
  })
}

export function validateShuttlePassengerCount(
  passengers: unknown,
  locale: Locale = 'en',
): { valid: true; count: number } | { valid: false; message: string } {
  const numeric = typeof passengers === 'number' ? passengers : Number(passengers)
  if (
    !Number.isFinite(numeric) ||
    !Number.isInteger(numeric) ||
    numeric < MIN_PREVIEW_PASSENGERS ||
    numeric > MAX_PREVIEW_PASSENGERS
  ) {
    return {
      valid: false,
      message:
        locale === 'ar'
          ? `يرجى إدخال عدد مسافرين صحيح بين ${MIN_PREVIEW_PASSENGERS} و ${MAX_PREVIEW_PASSENGERS} للمعاينة.`
          : `Enter a whole passenger count between ${MIN_PREVIEW_PASSENGERS} and ${MAX_PREVIEW_PASSENGERS} for this preview.`,
    }
  }
  return { valid: true, count: numeric }
}

const PREVIEW_SUMMARY_DISCLAIMER_EN =
  'Indicative preview summary only — kept in page memory. No reservation, seat hold, cart item, or payment has been created.'

const PREVIEW_SUMMARY_DISCLAIMER_AR =
  'ملخص معاينة استرشادي فقط — محفوظ في ذاكرة الصفحة مؤقتاً. لم يتم إنشاء أي حجز أو تثبيت مقاعد أو عنصر سلة أو دفعة.'

export type MockShuttleAdapterOptions = {
  simulatedDelayMs?: number
  simulateError?: ShuttleAdapterErrorCode
}

export class MockShuttleDiscoveryAdapter implements ShuttleDiscoveryAdapter {
  readonly mode = 'mock' as const
  private readonly options: MockShuttleAdapterOptions

  constructor(options: MockShuttleAdapterOptions = {}) {
    this.options = options
  }

  private async run<T>(
    work: () => T,
    requestOptions?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<T>> {
    const timeoutMs = requestOptions?.timeoutMs ?? DEFAULT_SHUTTLE_TIMEOUT_MS
    try {
      const data = await withShuttleTimeout(
        async () => {
          if (this.options.simulatedDelayMs && this.options.simulatedDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.options.simulatedDelayMs))
          }
          if (this.options.simulateError) {
            throw Object.assign(
              new Error(`Simulated shuttle error: ${this.options.simulateError}`),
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
      return { ok: false, source: 'mock', isMockData: true, error: classifyShuttleError(error) }
    }
  }

  listRoutes(
    locale: Locale,
    query?: ShuttleQuery,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleDiscoveryPageResult>> {
    return this.run(() => queryShuttleRoutes(locale, query), options)
  }

  getRouteBySlug(
    locale: Locale,
    slug: string,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleRoute | null>> {
    const normalized = slug.trim().toLowerCase()
    return this.run(
      () => getShuttleRoutes(locale).find((route) => route.slug === normalized) ?? null,
      options,
    )
  }

  listRouteSlugs(): Promise<ShuttleResult<string[]>> {
    return this.run(() => ROUTES_EN.map((route) => route.slug))
  }

  getSelectionDepartures(
    locale: Locale,
    slug: string,
    direction: ShuttleSelectionDirection,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleDepartureOption[]>> {
    const normalized = slug.trim().toLowerCase()
    return this.run(() => {
      const route = getShuttleRoutes(locale).find((item) => item.slug === normalized)
      if (!route) {
        throw Object.assign(new Error('Shuttle route not found'), { code: 'INVALID_INPUT' as const })
      }
      const supported = getSupportedSelectionDirections(route.direction)
      if (!supported.includes(direction)) {
        throw Object.assign(
          new Error(
            locale === 'ar'
              ? 'الاتجاه المحدد غير مدعوم لهذا المسار.'
              : 'The selected travel direction is not supported for this route.',
          ),
          { code: 'INVALID_INPUT' as const },
        )
      }
      return getMockDeparturesForRoute(locale, route, direction)
    }, options)
  }

  buildSelectionSummary(
    locale: Locale,
    input: ShuttleSelectionInput,
    options?: ShuttleRequestOptions,
  ): Promise<ShuttleResult<ShuttleSelectionSummary>> {
    const normalized = input.routeSlug.trim().toLowerCase()
    return this.run(() => {
      const route = getShuttleRoutes(locale).find((item) => item.slug === normalized)
      if (!route) {
        throw Object.assign(new Error('Shuttle route not found'), { code: 'INVALID_INPUT' as const })
      }

      const passengerCheck = validateShuttlePassengerCount(input.passengers, locale)
      if (!passengerCheck.valid) {
        throw Object.assign(new Error(passengerCheck.message), { code: 'INVALID_INPUT' as const })
      }

      const supported = getSupportedSelectionDirections(route.direction)
      if (!supported.includes(input.direction)) {
        throw Object.assign(
          new Error(
            locale === 'ar'
              ? 'الاتجاه المحدد غير مدعوم لهذا المسار.'
              : 'The selected travel direction is not supported for this route.',
          ),
          { code: 'INVALID_INPUT' as const },
        )
      }

      const departures = getMockDeparturesForRoute(locale, route, input.direction)
      const selectedDeparture = departures.find((slot) => slot.id === input.departureId)
      if (!selectedDeparture) {
        throw Object.assign(
          new Error(
            locale === 'ar'
              ? 'يرجى اختيار موعد مغادرة تجريبي متاح قبل معاينة الملخص.'
              : 'Select an available mock departure before generating an indicative summary.',
          ),
          { code: 'INVALID_INPUT' as const },
        )
      }

      if (selectedDeparture.availability !== 'preview_available') {
        throw Object.assign(
          new Error(
            locale === 'ar'
              ? 'موعد المغادرة المختار غير متوفر في المعاينة. يرجى اختيار موعد آخر.'
              : 'The selected mock departure is unavailable in preview. Please choose another departure time.',
          ),
          { code: 'DEPARTURE_UNAVAILABLE' as const },
        )
      }

      const isSwappedReturn = route.direction === 'bidirectional' && input.direction === 'to_airport'
      return {
        routeId: route.id,
        routeSlug: route.slug,
        routeCode: route.code,
        routeName: route.name,
        direction: input.direction,
        directionLabel: getSelectionDirectionLabel(locale, input.direction),
        pickupPoint: isSwappedReturn ? route.dropoffPoint : route.pickupPoint,
        dropoffPoint: isSwappedReturn ? route.pickupPoint : route.dropoffPoint,
        departureId: selectedDeparture.id,
        departureTime: selectedDeparture.time,
        boardingBay: selectedDeparture.boardingBay,
        durationLabel: route.durationLabel,
        passengers: passengerCheck.count,
        indicativeUnitFareAed: route.indicativeFareAed,
        indicativeTotalFareAed: route.indicativeFareAed * passengerCheck.count,
        currency: 'AED',
        isMockData: true,
        previewDisclaimer:
          locale === 'ar' ? PREVIEW_SUMMARY_DISCLAIMER_AR : PREVIEW_SUMMARY_DISCLAIMER_EN,
      }
    }, options)
  }
}

/**
 * Live shuttle backend adapter placeholder.
 * Fails closed until the Phase 4 backend shuttle schedule and fare contract is approved.
 */
export class PendingLiveShuttleAdapter implements ShuttleDiscoveryAdapter {
  readonly mode = 'live' as const

  private failClosed<T>(): Promise<ShuttleResult<T>> {
    return Promise.resolve({
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'CONTRACT_PENDING',
        message:
          'Live Airport Shuttle schedule and fare integration is pending approved backend booking service contracts.',
        retryable: false,
      },
    })
  }

  listRoutes(): Promise<ShuttleResult<ShuttleDiscoveryPageResult>> {
    return this.failClosed()
  }

  getRouteBySlug(): Promise<ShuttleResult<ShuttleRoute | null>> {
    return this.failClosed()
  }

  listRouteSlugs(): Promise<ShuttleResult<string[]>> {
    return this.failClosed()
  }

  getSelectionDepartures(): Promise<ShuttleResult<ShuttleDepartureOption[]>> {
    return this.failClosed()
  }

  buildSelectionSummary(): Promise<ShuttleResult<ShuttleSelectionSummary>> {
    return this.failClosed()
  }
}

export function resolveShuttleAdapterMode(envValue?: string): ShuttleAdapterMode {
  return envValue?.trim().toLowerCase() === 'live' ? 'live' : 'mock'
}

export function createShuttleDiscoveryAdapter(
  mode: ShuttleAdapterMode = resolveShuttleAdapterMode(process.env.SHUTTLE_ADAPTER_MODE),
  mockOptions?: MockShuttleAdapterOptions,
): ShuttleDiscoveryAdapter {
  if (mode === 'live') {
    return new PendingLiveShuttleAdapter()
  }
  return new MockShuttleDiscoveryAdapter(mockOptions)
}

export function getShuttleDiscoveryAdapter(): ShuttleDiscoveryAdapter {
  return createShuttleDiscoveryAdapter()
}
