import { Routes, type UrlMatchResult, type UrlSegment } from '@angular/router';
import { DashboardPageComponent } from './features/dashboard/dashboard.page';
import { OrdersPageComponent } from './features/orders/orders.page';
import { ProductsPageComponent } from './features/products/products.page';
import { ShuttleRoutesPageComponent } from './features/shuttle/shuttle-routes.page';
import { ShuttleSchedulesPageComponent } from './features/shuttle/shuttle-schedules.page';
import { ShuttleVehiclesPageComponent } from './features/shuttle/shuttle-vehicles.page';
import { StaffUsersPageComponent } from './features/staff-users/staff-users.page';
import { FulfillmentPageComponent } from './features/fulfillment/fulfillment.page';
import { TransactionsPageComponent } from './features/transactions/transactions.page';
import { PromotionsPageComponent } from './features/promotions/promotions.page';
import { NotFoundPageComponent } from './features/not-found/not-found.page';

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
    component: DashboardPageComponent,
    data: { title: 'Dashboard' }
  },
  {
    matcher: staffUsersRouteMatcher,
    component: StaffUsersPageComponent,
    data: { title: 'Staff Users' }
  },
  {
    matcher: productsRouteMatcher,
    component: ProductsPageComponent,
    data: { title: 'Products' }
  },
  {
    path: 'shuttle/routes',
    component: ShuttleRoutesPageComponent,
    data: { title: 'Shuttle Routes' }
  },
  {
    path: 'shuttle/schedules',
    component: ShuttleSchedulesPageComponent,
    data: { title: 'Shuttle Schedules' }
  },
  {
    path: 'shuttle/vehicles',
    component: ShuttleVehiclesPageComponent,
    data: { title: 'Shuttle Vehicles' }
  },
  {
    matcher: ordersRouteMatcher,
    component: OrdersPageComponent,
    data: { title: 'Order Management' }
  },
  {
    matcher: fulfillmentRouteMatcher,
    component: FulfillmentPageComponent,
    data: { title: 'Category Fulfillment' }
  },
  {
    matcher: transactionsRouteMatcher,
    component: TransactionsPageComponent,
    data: { title: 'Transactions' }
  },
  {
    matcher: promotionsRouteMatcher,
    component: PromotionsPageComponent,
    data: { title: 'Promotions' }
  },
  {
    path: '**',
    component: NotFoundPageComponent,
    data: { title: 'Page Not Found' }
  }
];
