import { Routes } from '@angular/router';
import { PlaceholderComponent } from './placeholder.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: PlaceholderComponent, data: { title: 'Dashboard' } },
  { path: 'management/user', component: PlaceholderComponent, data: { title: 'Staff users' } },
  { path: '**', component: PlaceholderComponent, data: { title: 'Page not found' } }
];
