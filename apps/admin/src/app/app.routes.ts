import { Routes, type UrlMatchResult, type UrlSegment } from '@angular/router';

export function productsRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 1 && segments[0].path === 'products') {
    return { consumed: segments };
  }
  if (segments.length === 2 && segments[0].path === 'products' && /^\d+$/.test(segments[1].path)) {
    return { consumed: segments, posParams: { id: segments[1] } };
  }
  return null;
}

export function ordersRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 1 && segments[0].path === 'orders') {
    return { consumed: segments };
  }
  if (segments.length === 2 && segments[0].path === 'orders' && /^\d+$/.test(segments[1].path)) {
    return { consumed: segments, posParams: { id: segments[1] } };
  }
  return null;
}

export function staffUsersRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 2 && segments[0].path === 'management' && segments[1].path === 'user') {
    return { consumed: segments };
  }
  if (
    segments.length === 3 &&
    segments[0].path === 'management' &&
    segments[1].path === 'user' &&
    /^\d+$/.test(segments[2].path)
  ) {
    return { consumed: segments, posParams: { id: segments[2] } };
  }
  return null;
}

export function fulfillmentRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 1 && segments[0].path === 'fulfillment') {
    return { consumed: segments };
  }
  if (segments.length === 2 && segments[0].path === 'fulfillment' && /^\d+$/.test(segments[1].path)) {
    return { consumed: segments, posParams: { id: segments[1] } };
  }
  return null;
}

export function transactionsRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 1 && segments[0].path === 'transactions') {
    return { consumed: segments };
  }
  if (segments.length === 2 && segments[0].path === 'transactions' && /^\d+$/.test(segments[1].path)) {
    return { consumed: segments, posParams: { id: segments[1] } };
  }
  return null;
}

export function promotionsRouteMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 1 && segments[0].path === 'promotions') {
    return { consumed: segments };
  }
  if (segments.length === 2 && segments[0].path === 'promotions' && /^\d+$/.test(segments[1].path)) {
    return { consumed: segments, posParams: { id: segments[1] } };
  }
  return null;
}

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/dashboard/dashboard.page').then((m) => m.DashboardPageComponent),
    data: { title: 'Dashboard' }
  },
  {
    matcher: staffUsersRouteMatcher,
    loadComponent: () =>
      import('./features/staff-users/staff-users.page').then((m) => m.StaffUsersPageComponent),
    data: { title: 'Staff Users' }
  },
  {
    matcher: productsRouteMatcher,
    loadComponent: () =>
      import('./features/products/products.page').then((m) => m.ProductsPageComponent),
    data: { title: 'Products' }
  },
  {
    path: 'shuttle/routes',
    loadComponent: () =>
      import('./features/shuttle/shuttle-routes.page').then((m) => m.ShuttleRoutesPageComponent),
    data: { title: 'Shuttle Routes' }
  },
  {
    path: 'shuttle/schedules',
    loadComponent: () =>
      import('./features/shuttle/shuttle-schedules.page').then((m) => m.ShuttleSchedulesPageComponent),
    data: { title: 'Shuttle Schedules' }
  },
  {
    path: 'shuttle/vehicles',
    loadComponent: () =>
      import('./features/shuttle/shuttle-vehicles.page').then((m) => m.ShuttleVehiclesPageComponent),
    data: { title: 'Shuttle Vehicles' }
  },
  {
    matcher: ordersRouteMatcher,
    loadComponent: () =>
      import('./features/orders/orders.page').then((m) => m.OrdersPageComponent),
    data: { title: 'Order Management' }
  },
  {
    matcher: fulfillmentRouteMatcher,
    loadComponent: () =>
      import('./features/fulfillment/fulfillment.page').then((m) => m.FulfillmentPageComponent),
    data: { title: 'Category Fulfillment' }
  },
  {
    matcher: transactionsRouteMatcher,
    loadComponent: () =>
      import('./features/transactions/transactions.page').then((m) => m.TransactionsPageComponent),
    data: { title: 'Transactions' }
  },
  {
    matcher: promotionsRouteMatcher,
    loadComponent: () =>
      import('./features/promotions/promotions.page').then((m) => m.PromotionsPageComponent),
    data: { title: 'Promotions' }
  },
  {
    path: '**',
    loadComponent: () =>
      import('./features/not-found/not-found.page').then((m) => m.NotFoundPageComponent),
    data: { title: 'Page Not Found' }
  }
];
