import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  MOCK_CATEGORY_FULFILLMENT,
  MOCK_DASHBOARD_METRICS,
  MOCK_ORDERS,
  type BadgeTone,
  type MockOrder
} from '../../core/mock-data';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { DashboardCardComponent } from '../../shared/components/dashboard-card/dashboard-card.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'admin-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    DashboardCardComponent,
    DataTableComponent,
    StatusBadgeComponent,
    IconComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .card-panel {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .panel-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .panel-head h3 {
      margin: 0;
      font-size: 1.0625rem;
      font-weight: 700;
      color: var(--admin-ink);
    }
    .panel-sub {
      margin: 0.25rem 0 0;
      font-size: 0.8125rem;
      color: var(--admin-muted);
    }
    .category-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1.125rem;
    }
    .category-row {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.2fr) auto;
      align-items: center;
      gap: 1rem;
    }
    .cat-meta {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .cat-name {
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--admin-ink);
    }
    .cat-orders {
      font-size: 0.8125rem;
      color: var(--admin-muted);
    }
    .progress-track {
      width: 100%;
      height: 0.45rem;
      border-radius: var(--radius-pill);
      background: var(--admin-surface-subtle);
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      border-radius: var(--radius-pill);
      background: var(--admin-primary);
    }
    .cat-delta {
      display: inline-flex;
      align-items: center;
      gap: 0.1875rem;
      font-size: 0.8125rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .cat-delta.up {
      color: var(--status-success-ink);
    }
    .cat-delta.down {
      color: var(--status-danger-ink);
    }
    .quick-links {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .quick-link {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-surface-hover);
      color: var(--admin-ink);
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 600;
      transition: border-color var(--transition-fast), background-color var(--transition-fast);
    }
    .quick-link:hover {
      border-color: var(--admin-primary);
      background: var(--admin-primary-soft);
    }
    @media (max-width: 40rem) {
      .category-row {
        grid-template-columns: 1fr auto;
      }
      .progress-track {
        grid-column: 1 / -1;
      }
      .quick-links {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    <div class="page-stack">
      <admin-page-header
        heading="Airport Commerce Overview"
        subtitle="Unified Abu Dhabi Airport operations summary across retail, lounge, and shuttle services."
        mockBadge="Mock Data · Placeholder"
      >
        <a routerLink="/orders" class="btn btn-primary">View All Orders</a>
      </admin-page-header>

      <section class="kpi-grid" aria-label="Key operational metrics">
        @for (metric of metrics; track metric.id) {
          <admin-dashboard-card [metric]="metric" />
        }
      </section>

      <section class="dashboard-split" aria-label="Fulfillment breakdown and quick access">
        <div class="surface-card card-panel">
          <div class="panel-head">
            <div>
              <h3>Category Fulfillment Share</h3>
              <p class="panel-sub">Synthetic 7-day breakdown pending operations contract</p>
            </div>
            <admin-status-badge label="Phase 1 Scope" tone="neutral" />
          </div>

          <ul class="category-list">
            @for (item of categoryFulfillment; track item.category) {
              <li class="category-row">
                <div class="cat-meta">
                  <span class="cat-name">{{ item.category }}</span>
                  <span class="cat-orders">{{ item.ordersCount }} orders · {{ item.sharePercent }}%</span>
                </div>
                <div class="progress-track" aria-hidden="true">
                  <div class="progress-fill" [style.width.%]="item.sharePercent"></div>
                </div>
                <span class="cat-delta" [class.up]="item.trend === 'up'" [class.down]="item.trend === 'down'">
                  <admin-icon [name]="item.trend === 'up' ? 'arrow-up' : 'arrow-down'" [size]="14" />
                  {{ item.delta }}
                </span>
              </li>
            }
          </ul>
        </div>

        <div class="surface-card card-panel">
          <div class="panel-head">
            <div>
              <h3>Operational Workspaces</h3>
              <p class="panel-sub">Quick navigation across staff modules</p>
            </div>
          </div>

          <div class="quick-links">
            <a routerLink="/orders" class="quick-link">
              <admin-icon name="orders" [size]="18" />
              <span>Order Queue</span>
            </a>
            <a routerLink="/products" class="quick-link">
              <admin-icon name="products" [size]="18" />
              <span>Product Catalog</span>
            </a>
            <a routerLink="/shuttle/routes" class="quick-link">
              <admin-icon name="routes" [size]="18" />
              <span>Shuttle Routes</span>
            </a>
            <a routerLink="/shuttle/schedules" class="quick-link">
              <admin-icon name="schedules" [size]="18" />
              <span>Shuttle Schedules</span>
            </a>
            <a routerLink="/shuttle/vehicles" class="quick-link">
              <admin-icon name="vehicles" [size]="18" />
              <span>Fleet Vehicles</span>
            </a>
            <a routerLink="/management/user" class="quick-link">
              <admin-icon name="users" [size]="18" />
              <span>Staff Users</span>
            </a>
          </div>
        </div>
      </section>

      <section aria-label="Recent airport orders">
        <div class="panel-head" style="margin-block-end: 0.75rem;">
          <div>
            <h3>Recent Orders (Mock Preview)</h3>
            <p class="panel-sub">Latest synthetic order records across Terminal A and Curbside West</p>
          </div>
          <a routerLink="/orders" class="btn btn-secondary btn-sm">Manage Orders</a>
        </div>

        <admin-data-table
          caption="Recent mock airport orders"
          [columns]="columns"
          [rows]="recentOrders"
          trackByField="orderNumber"
          [cellTemplates]="{ totalAed: totalTpl, fulfillmentStatus: statusTpl }"
        />
      </section>

      <ng-template #totalTpl let-row>
        AED {{ row.totalAed }}
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.fulfillmentStatus" [tone]="statusTone(row.fulfillmentStatus)" />
      </ng-template>
    </div>
  `
})
export class DashboardPageComponent {
  readonly metrics = MOCK_DASHBOARD_METRICS;
  readonly categoryFulfillment = MOCK_CATEGORY_FULFILLMENT;
  readonly recentOrders = MOCK_ORDERS.slice(0, 6);

  readonly columns: readonly TableColumn<MockOrder>[] = [
    { key: 'orderNumber', header: 'Order ID', emphasize: true },
    { key: 'createdLabel', header: 'Created' },
    { key: 'travelerRef', header: 'Reference' },
    { key: 'category', header: 'Category' },
    { key: 'totalAed', header: 'Total', align: 'end' },
    { key: 'fulfillmentStatus', header: 'Status' }
  ];

  statusTone(status: MockOrder['fulfillmentStatus']): BadgeTone {
    switch (status) {
      case 'Completed':
      case 'Ready':
        return 'success';
      case 'Pending':
        return 'warning';
      case 'Confirmed':
      case 'Processing':
        return 'info';
      case 'Cancelled':
        return 'danger';
    }
  }
}
