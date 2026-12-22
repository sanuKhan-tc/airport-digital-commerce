export type NavLink = {
  label: string
  href: string
}

export type NavCategory = {
  label: string
  href: string
  items: NavLink[]
}

/**
 * Single source of truth for both the header mega-menu and the footer
 * sitemap columns, since they mirror the same site sections. Add a new inner
 * page to the correct category here and it appears in both places.
 */
export const primaryNavigation: NavCategory[] = [
  {
    label: 'Flight & Check-in',
    href: '/flight-and-check-in',
    items: [
      { label: 'Arrivals', href: '/flight-and-check-in/arrivals' },
      { label: 'Departures', href: '/flight-and-check-in/departures' },
      { label: 'Flight Tracker', href: '/flight-and-check-in/flight-tracker' },
      { label: 'New Routes', href: '/flight-and-check-in/new-routes' },
      { label: 'Destinations Map', href: '/flight-and-check-in/destinations-map' },
      { label: 'Airline Directory', href: '/flight-and-check-in/airline-directory' },
    ],
  },
  {
    label: 'Parking & Transport',
    href: '/parking-and-transport',
    items: [
      { label: 'Pre-book Parking', href: '/parking-and-transport/pre-book-parking' },
      { label: 'Options, Rates & Special Offers', href: '/parking-and-transport/options-rates-and-special-offers' },
      { label: 'Parking Map', href: '/parking-and-transport/parking-map' },
      { label: 'Manage My Booking', href: '/parking-and-transport/manage-my-booking' },
      { label: 'Airport Express', href: '/parking-and-transport/airport-express' },
      { label: 'City Bus Routes & Timetables', href: '/parking-and-transport/city-bus-routes-and-timetables' },
      { label: 'Private & Hotel Transfers', href: '/parking-and-transport/private-and-hotel-transfers' },
      { label: 'Pickup & Dropoff Zone', href: '/parking-and-transport/pickup-and-dropoff-zone' },
      { label: 'Taxis & Limousines', href: '/parking-and-transport/taxis-and-limousines' },
      { label: 'Ride-hailing', href: '/parking-and-transport/ride-hailing' },
      { label: 'Car Rental Partners', href: '/parking-and-transport/car-rental-partners' },
    ],
  },
  {
    label: 'Shop, Dine & Experience',
    href: '/shop-dine-and-experience',
    items: [
      { label: 'Shops', href: '/shop-dine-and-experience/shops' },
      { label: 'Duty Free', href: '/shop-dine-and-experience/duty-free' },
      { label: 'Luxury Brands', href: '/shop-dine-and-experience/luxury-brands' },
      // { label: 'Restaurants & Cafes', href: '/shop-dine-and-experience/restaurants-and-cafes' },
      { label: 'Restaurants & Cafes', href: '/shopping' },
      { label: 'Lounges', href: '/shop-dine-and-experience/lounges' },
      { label: 'Find My Location', href: '/shop-dine-and-experience/find-my-location' },
    ],
  },
  {
    label: 'Plan & Prepare',
    href: '/plan-and-prepare',
    items: [
      { label: 'Security Information', href: '/plan-and-prepare/security-information' },
      { label: 'Visa, Passport & Customs', href: '/plan-and-prepare/visa-passport-and-customs' },
      { label: 'Baggage Information & Guide', href: '/plan-and-prepare/baggage-information-and-guide' },
      { label: 'Travel Alert', href: '/plan-and-prepare/travel-alert' },
      { label: 'Interactive Map', href: '/plan-and-prepare/interactive-map' },
      { label: 'Terminal Guides', href: '/plan-and-prepare/terminal-guides' },
      { label: 'Baggage Services', href: '/plan-and-prepare/baggage-services' },
      { label: 'Special Assistance', href: '/plan-and-prepare/special-assistance' },
      { label: 'Sensory Room', href: '/plan-and-prepare/sensory-room' },
      { label: 'Family Services', href: '/plan-and-prepare/family-services' },
      { label: 'Medical Services', href: '/plan-and-prepare/medical-services' },
      { label: 'Travel Card Services', href: '/plan-and-prepare/travel-card-services' },
      { label: 'Events', href: '/plan-and-prepare/events' },
    ],
  },
]

export const footerLegalLinks: NavLink[] = [
  { label: 'Terms of Use', href: '/terms-of-use' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Sitemap', href: '/sitemap' },
]

export const socialLinks = {
  facebook: 'https://facebook.com',
  instagram: 'https://instagram.com',
  x: 'https://x.com',
  youtube: 'https://youtube.com',
}
