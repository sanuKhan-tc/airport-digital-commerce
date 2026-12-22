export type NavLink = {
  label: string
  href: string
  /** True only when the destination route or homepage preview anchor is implemented. */
  available?: boolean
}

export type NavCategory = {
  label: string
  href: string
  available?: boolean
  items: NavLink[]
}

/**
 * Single source of truth for header mega-menu, mobile drawer, and footer sitemap.
 * Items with `available: true` point to implemented homepage preview sections;
 * planned future-phase pages remain explicitly marked unavailable to avoid 404s.
 */
export const primaryNavigation: NavCategory[] = [
  {
    label: 'Flight & Check-in',
    href: '/flight-and-check-in',
    available: false,
    items: [
      { label: 'Arrivals', href: '/flight-and-check-in/arrivals', available: false },
      { label: 'Departures', href: '/flight-and-check-in/departures', available: false },
      { label: 'Flight Tracker', href: '/flight-and-check-in/flight-tracker', available: false },
      { label: 'New Routes', href: '/flight-and-check-in/new-routes', available: false },
      { label: 'Destinations Map', href: '/flight-and-check-in/destinations-map', available: false },
      { label: 'Airline Directory', href: '/flight-and-check-in/airline-directory', available: false },
    ],
  },
  {
    label: 'Parking & Transport',
    href: '/#shuttle-services',
    available: true,
    items: [
      { label: 'Airport Express', href: '/#shuttle-services', available: true },
      { label: 'Pre-book Parking', href: '/parking-and-transport/pre-book-parking', available: false },
      { label: 'Options, Rates & Special Offers', href: '/parking-and-transport/options-rates-and-special-offers', available: false },
      { label: 'Parking Map', href: '/parking-and-transport/parking-map', available: false },
      { label: 'Manage My Booking', href: '/parking-and-transport/manage-my-booking', available: false },
      { label: 'City Bus Routes & Timetables', href: '/parking-and-transport/city-bus-routes-and-timetables', available: false },
      { label: 'Private & Hotel Transfers', href: '/parking-and-transport/private-and-hotel-transfers', available: false },
      { label: 'Taxis & Limousines', href: '/parking-and-transport/taxis-and-limousines', available: false },
    ],
  },
  {
    label: 'Shop, Dine & Experience',
    href: '/shopping',
    available: true,
    items: [
      { label: 'All Duty Free', href: '/shopping', available: true },
      { label: 'Fragrance', href: '/shopping?category=fragrance', available: true },
      { label: 'Alcohol (21+)', href: '/shopping?category=alcohol', available: true },
      { label: 'Luxury Brands', href: '/#featured-brands', available: true },
      { label: 'Restaurants & Cafes', href: '/shop-dine-and-experience/restaurants-and-cafes', available: false },
      { label: 'Lounges', href: '/shop-dine-and-experience/lounges', available: false },
      { label: 'Find My Location', href: '/shop-dine-and-experience/find-my-location', available: false },
    ],
  },
  {
    label: 'Plan & Prepare',
    href: '/plan-and-prepare',
    available: false,
    items: [
      { label: 'Security Information', href: '/plan-and-prepare/security-information', available: false },
      { label: 'Visa, Passport & Customs', href: '/plan-and-prepare/visa-passport-and-customs', available: false },
      { label: 'Baggage Information & Guide', href: '/plan-and-prepare/baggage-information-and-guide', available: false },
      { label: 'Interactive Map', href: '/plan-and-prepare/interactive-map', available: false },
      { label: 'Special Assistance', href: '/plan-and-prepare/special-assistance', available: false },
      { label: 'Family Services', href: '/plan-and-prepare/family-services', available: false },
      { label: 'Medical Services', href: '/plan-and-prepare/medical-services', available: false },
    ],
  },
]

export const footerLegalLinks: NavLink[] = [
  { label: 'Terms of Use', href: '/terms-of-use', available: false },
  { label: 'Privacy Policy', href: '/privacy-policy', available: false },
  { label: 'Sitemap', href: '/sitemap', available: false },
]

export const socialLinks = {
  facebook: 'https://facebook.com',
  instagram: 'https://instagram.com',
  x: 'https://x.com',
  youtube: 'https://youtube.com',
}
