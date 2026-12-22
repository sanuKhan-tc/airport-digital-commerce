import {
  AccessibilityIcon,
  CoffeeCupIcon,
  LoungeIcon,
  MapPinIcon,
  PlaneIcon,
  RouteIcon,
  WalkingLuggageIcon,
} from '@/components/icons'
import type { ComponentType } from 'react'
import type { IconProps } from '@/components/icons'
import type { Locale } from '../../../../packages/contracts/src/airport'

export type HomeService = {
  id: string
  icon: ComponentType<IconProps>
  title: string
  description: string
  /** Scoped in-page preview anchor when implemented; null when planned for a later phase. */
  href: string | null
  available: boolean
  statusLabel?: string
}

export type HomeCategory = {
  id: string
  icon: ComponentType<IconProps>
  title: string
  description: string
  href: string | null
  available: boolean
  statusLabel?: string
}

const HOME_SERVICES_EN: HomeService[] = [
  {
    id: 'airport-express',
    icon: RouteIcon,
    title: 'Airport Express',
    description: 'Shuttle between AUH Terminal A, Abu Dhabi, and Dubai Ibn Battuta.',
    href: '#shuttle-services',
    available: true,
  },
  {
    id: 'shop-and-dine',
    icon: CoffeeCupIcon,
    title: 'Duty Free & Retail',
    description: 'Browse fragrances, gifts, and travel-exclusive airport picks.',
    href: '#featured-products',
    available: true,
  },
  {
    id: 'flights',
    icon: PlaneIcon,
    title: 'Flights',
    description: 'Arrivals, departures and live flight tracking.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
  {
    id: 'parking',
    icon: WalkingLuggageIcon,
    title: 'Parking',
    description: 'Pre-book a space and save before you travel.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
  {
    id: 'lounges',
    icon: LoungeIcon,
    title: 'Lounges',
    description: 'Relax before your flight in airport lounges.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
  {
    id: 'special-assistance',
    icon: AccessibilityIcon,
    title: 'Special Assistance',
    description: 'Support for passengers who need extra help.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
  {
    id: 'terminal-map',
    icon: MapPinIcon,
    title: 'Terminal Map',
    description: 'Find gates, amenities and your way around.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
  {
    id: 'baggage-guide',
    icon: WalkingLuggageIcon,
    title: 'Baggage Guide',
    description: 'Allowance, reclaim and baggage services.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
]

const HOME_SERVICES_AR: HomeService[] = [
  {
    id: 'airport-express',
    icon: RouteIcon,
    title: 'حافلة المطار إكسبريس',
    description: 'حافلات مباشرة بين مبنى المسافرين A وأبوظبي ودبي ابن بطوطة.',
    href: '#shuttle-services',
    available: true,
  },
  {
    id: 'shop-and-dine',
    icon: CoffeeCupIcon,
    title: 'السوق الحرة والتسوق',
    description: 'تصفح العطور والهدايا والمختارات الحصرية للمسافرين.',
    href: '#featured-products',
    available: true,
  },
  {
    id: 'flights',
    icon: PlaneIcon,
    title: 'الرحلات الجوية',
    description: 'مواعيد الوصول والمغادرة وتتبع الرحلات المباشر.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
  {
    id: 'parking',
    icon: WalkingLuggageIcon,
    title: 'مواقف السيارات',
    description: 'احجز موقف سيارتك مسبقاً ووفّر قبل السفر.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
  {
    id: 'lounges',
    icon: LoungeIcon,
    title: 'صالات المطار',
    description: 'استرخِ قبل رحلتك في صالات المسافرين المميزة.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
  {
    id: 'special-assistance',
    icon: AccessibilityIcon,
    title: 'المساعدة الخاصة',
    description: 'دعم ومرافقة للمسافرين ذوي الاحتياجات الإضافية.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
  {
    id: 'terminal-map',
    icon: MapPinIcon,
    title: 'خريطة المبنى',
    description: 'اعثر على البوابات والمرافق بسهولة داخل المطار.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
  {
    id: 'baggage-guide',
    icon: WalkingLuggageIcon,
    title: 'دليل الأمتعة',
    description: 'الوزن المسموح واستلام الأمتعة وخدمات الحقائب.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
]

const HOME_CATEGORIES_EN: HomeCategory[] = [
  {
    id: 'parking-and-transport',
    icon: RouteIcon,
    title: 'Parking & Transport',
    description: 'Airport Express shuttles, parking, taxis and transfers.',
    href: '#shuttle-services',
    available: true,
  },
  {
    id: 'shop-dine-and-experience',
    icon: CoffeeCupIcon,
    title: 'Shop, Dine & Experience',
    description: 'Duty-free retail, luxury brands, dining and lounges.',
    href: '#shop-categories',
    available: true,
  },
  {
    id: 'flight-and-check-in',
    icon: PlaneIcon,
    title: 'Flight & Check-in',
    description: 'Track flights, airlines and destinations.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
  {
    id: 'plan-and-prepare',
    icon: MapPinIcon,
    title: 'Plan & Prepare',
    description: 'Security, visas, maps and passenger help.',
    href: null,
    available: false,
    statusLabel: 'Coming soon',
  },
]

const HOME_CATEGORIES_AR: HomeCategory[] = [
  {
    id: 'parking-and-transport',
    icon: RouteIcon,
    title: 'المواقف والمواصلات',
    description: 'حافلات المطار إكسبريس والمواقف وسيارات الأجرة والتنقلات.',
    href: '#shuttle-services',
    available: true,
  },
  {
    id: 'shop-dine-and-experience',
    icon: CoffeeCupIcon,
    title: 'التسوق والمطاعم والتجارب',
    description: 'السوق الحرة والعلامات الفاخرة والمطاعم وصالات المسافرين.',
    href: '#shop-categories',
    available: true,
  },
  {
    id: 'flight-and-check-in',
    icon: PlaneIcon,
    title: 'الرحلات وإجراءات السفر',
    description: 'تتبع الرحلات وشركات الطيران والوجهات.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
  {
    id: 'plan-and-prepare',
    icon: MapPinIcon,
    title: 'خطط واستعد للرحلة',
    description: 'الإجراءات الأمنية والتأشيرات والخرائط ومساعدة المسافرين.',
    href: null,
    available: false,
    statusLabel: 'قريباً',
  },
]

export const homeServices = HOME_SERVICES_EN
export const homeCategories = HOME_CATEGORIES_EN

export function getHomeServices(locale: Locale): HomeService[] {
  return locale === 'ar' ? HOME_SERVICES_AR : HOME_SERVICES_EN
}

export function getHomeCategories(locale: Locale): HomeCategory[] {
  return locale === 'ar' ? HOME_CATEGORIES_AR : HOME_CATEGORIES_EN
}
