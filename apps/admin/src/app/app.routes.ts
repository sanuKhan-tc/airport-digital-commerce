import { Routes } from '@angular/router';
import { DashboardPageComponent } from './features/dashboard/dashboard.page';
import { OrdersPageComponent } from './features/orders/orders.page';
import { ProductsPageComponent } from './features/products/products.page';
import { ShuttleRoutesPageComponent } from './features/shuttle/shuttle-routes.page';
import { ShuttleSchedulesPageComponent } from './features/shuttle/shuttle-schedules.page';
import { ShuttleVehiclesPageComponent } from './features/shuttle/shuttle-vehicles.page';
import { StaffUsersPageComponent } from './features/staff-users/staff-users.page';
import { NotFoundPageComponent } from './features/not-found/not-found.page';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: DashboardPageComponent,
    data: { title: 'Dashboard' }
  },
  {
    path: 'management/user',
    component: StaffUsersPageComponent,
    data: { title: 'Staff Users' }
  },
  {
    path: 'products',
    component: ProductsPageComponent,
    data: { title: 'Products' }
  },
  {
    path: 'products/:sku',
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
    path: 'orders',
    component: OrdersPageComponent,
    data: { title: 'Order Management' }
  },
  {
    path: '**',
    component: NotFoundPageComponent,
    data: { title: 'Page Not Found' }
  }
];
