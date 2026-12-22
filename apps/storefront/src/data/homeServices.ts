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

export type HomeService = {
  icon: ComponentType<IconProps>
  title: string
  description: string
  href: string
}

export type HomeCategory = {
  icon: ComponentType<IconProps>
  title: string
  description: string
  href: string
}

/** High-traffic passenger services surfaced on the homepage. */
export const homeServices: HomeService[] = [
  {
    icon: PlaneIcon,
    title: 'Flights',
    description: 'Arrivals, departures and live flight tracking.',
    href: '/flight-and-check-in/arrivals',
  },
  {
    icon: WalkingLuggageIcon,
    title: 'Parking',
    description: 'Pre-book a space and save before you travel.',
    href: '/parking-and-transport/pre-book-parking',
  },
  {
    icon: RouteIcon,
    title: 'Airport Express',
    description: 'Shuttle between AUH and Dubai Ibn Battuta.',
    href: '/parking-and-transport/airport-express',
  },
  {
    icon: CoffeeCupIcon,
    title: 'Shop & Dine',
    description: 'Restaurants, cafés, duty free and retail.',
    // href: '/shop-dine-and-experience/restaurants-and-cafes',
    href: '/shopping',
  },
  {
    icon: LoungeIcon,
    title: 'Lounges',
    description: 'Relax before your flight in airport lounges.',
    href: '/shop-dine-and-experience/lounges',
  },
  {
    icon: AccessibilityIcon,
    title: 'Special Assistance',
    description: 'Support for passengers who need extra help.',
    href: '/plan-and-prepare/special-assistance',
  },
  {
    icon: MapPinIcon,
    title: 'Terminal Map',
    description: 'Find gates, amenities and your way around.',
    href: '/plan-and-prepare/interactive-map',
  },
  {
    icon: WalkingLuggageIcon,
    title: 'Baggage Guide',
    description: 'Allowance, reclaim and baggage services.',
    href: '/plan-and-prepare/baggage-information-and-guide',
  },
]

/** Four primary site pillars — mirrors the header mega-menu. */
export const homeCategories: HomeCategory[] = [
  {
    icon: PlaneIcon,
    title: 'Flight & Check-in',
    description: 'Track flights, airlines and destinations.',
    href: '/flight-and-check-in/arrivals',
  },
  {
    icon: RouteIcon,
    title: 'Parking & Transport',
    description: 'Parking, shuttles, taxis and transfers.',
    href: '/parking-and-transport/airport-express',
  },
  {
    icon: CoffeeCupIcon,
    title: 'Shop, Dine & Experience',
    description: 'Retail, dining and lounge experiences.',
    href: '/shop-dine-and-experience/shops',
  },
  {
    icon: MapPinIcon,
    title: 'Plan & Prepare',
    description: 'Security, visas, maps and passenger help.',
    href: '/plan-and-prepare/security-information',
  },
]
