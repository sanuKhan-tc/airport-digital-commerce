import {
  AccessibilityIcon,
  CoffeeCupIcon,
  CurrencyExchangeIcon,
  LoungeIcon,
  PrayerRoomIcon,
  RunningPersonIcon,
  WalkingLuggageIcon,
} from '@/components/icons'
import type { ComponentType } from 'react'
import type { IconProps } from '@/components/icons'

export type QuickLink = {
  icon: ComponentType<IconProps>
  label: string
  href: string
  badge?: string
}

export const airportExpressQuickLinks: QuickLink[] = [
  { icon: WalkingLuggageIcon, label: 'Pre-book Parking', href: '/parking-and-transport/pre-book-parking', badge: 'Save 15%' },
  { icon: RunningPersonIcon, label: 'Fast-Track Services', href: '/plan-and-prepare/fast-track-services', badge: 'Latest' },
  { icon: AccessibilityIcon, label: 'Assistance Booking', href: '/plan-and-prepare/assistance-booking' },
  { icon: CoffeeCupIcon, label: 'Coffee & Dining', href: '/shop-dine-and-experience/coffee-and-dining' },
  { icon: CurrencyExchangeIcon, label: 'Currency Exchange', href: '/shop-dine-and-experience/currency-exchange' },
  { icon: PrayerRoomIcon, label: 'Prayer Rooms', href: '/plan-and-prepare/prayer-rooms' },
]

export const loungesQuickLinks: QuickLink[] = [
  { icon: LoungeIcon, label: 'All Lounges', href: '/shop-dine-and-experience/lounges' },
  { icon: RunningPersonIcon, label: 'Fast-Track Services', href: '/plan-and-prepare/fast-track-services', badge: 'Latest' },
  { icon: WalkingLuggageIcon, label: 'Airport Express', href: '/parking-and-transport/airport-express' },
  { icon: CoffeeCupIcon, label: 'Coffee & Dining', href: '/shop-dine-and-experience/coffee-and-dining' },
  { icon: CurrencyExchangeIcon, label: 'Currency Exchange', href: '/shop-dine-and-experience/currency-exchange' },
  { icon: PrayerRoomIcon, label: 'Prayer Rooms', href: '/plan-and-prepare/prayer-rooms' },
]
