export type AdminIconName =
  | 'dashboard'
  | 'orders'
  | 'transactions'
  | 'promotions'
  | 'products'
  | 'routes'
  | 'schedules'
  | 'vehicles'
  | 'users'
  | 'bell'
  | 'search'
  | 'menu'
  | 'collapse'
  | 'expand'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'arrow-up'
  | 'arrow-down'
  | 'filter'
  | 'refresh'
  | 'close'
  | 'globe'
  | 'alert'
  | 'empty'
  | 'shield';

export interface NavItem {
  label: string;
  route: string;
  icon: AdminIconName;
  exact?: boolean;
  badge?: string;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

export const STAFF_NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'main',
    label: 'Main Menu',
    items: [
      { label: 'Dashboard', route: '/', icon: 'dashboard', exact: true },
      { label: 'Orders', route: '/orders', icon: 'orders' },
      { label: 'Fulfillment', route: '/fulfillment', icon: 'products' },
      { label: 'Transactions', route: '/transactions', icon: 'transactions' }
    ]
  },
  {
    id: 'catalog',
    label: 'Commerce',
    items: [
      { label: 'Products', route: '/products', icon: 'products' },
      { label: 'Promotions', route: '/promotions', icon: 'promotions' }
    ]
  },
  {
    id: 'shuttle',
    label: 'Shuttle Operations',
    items: [
      { label: 'Shuttle Routes', route: '/shuttle/routes', icon: 'routes' },
      { label: 'Schedules', route: '/shuttle/schedules', icon: 'schedules' },
      { label: 'Vehicles', route: '/shuttle/vehicles', icon: 'vehicles' }
    ]
  },
  {
    id: 'admin',
    label: 'Administration',
    items: [
      { label: 'Staff Users', route: '/management/user', icon: 'users' }
    ]
  }
];
