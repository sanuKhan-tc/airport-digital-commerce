import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ReportingFetchError,
  ReportingPermissionError,
  ReportingUnavailableError,
  type CategoryFulfillmentReportRow,
  type DashboardReportSnapshot,
  type ReportingDateRange,
  type ReportingTrendPoint
} from '../../core/dashboard-reporting.adapter';
import { StaffDashboardReportingService } from '../../core/staff-dashboard-reporting.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { DashboardCardComponent } from '../../shared/components/dashboard-card/dashboard-card.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'admin-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    DashboardCardComponent,
    DataTableComponent,
    StatusBadgeComponent,
    StatePanelComponent,
    IconComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .control-select {
      height: 2rem;
      padding-inline: 0.625rem 1.5rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--admin-border-strong);
      background: var(--admin-surface);
      color: var(--admin-ink-secondary);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .governance-banner {
      display: flex;
      align-items: flex-start;
      gap: 0.625rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-primary-soft);
      color: var(--admin-primary);
      font-size: 0.8125rem;
      line-height: 1.45;
    }
    .card-panel {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .panel-head {
      display: flex;
      flex-wrap: wrap;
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
    .chart-bars {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(3.25rem, 1fr));
      gap: 0.75rem;
      align-items: end;
      min-height: 11.5rem;
      padding-block: 0.75rem 0.25rem;
      border-block-end: 1px solid var(--admin-border);
    }
    .bar-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.375rem;
      height: 100%;
      justify-content: flex-end;
    }
    .bar-value {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--admin-muted);
      white-space: nowrap;
    }
    .bar-track {
      width: 100%;
      max-width: 2.5rem;
      height: 7.5rem;
      border-radius: var(--radius-sm);
      background: var(--admin-surface-subtle);
      display: flex;
      align-items: flex-end;
      overflow: hidden;
    }
    .bar-fill {
      width: 100%;
      border-radius: var(--radius-sm);
      background: linear-gradient(180deg, var(--admin-accent), var(--admin-primary));
      transition: height var(--transition-fast);
    }
    .bar-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--admin-ink-secondary);
      text-align: center;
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
        heading="Airport Commerce Reporting"
        subtitle="Synthetic and proposed operational reporting foundation across retail and shuttle categories."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="dashboard-date-range">Reporting date range</label>
        <select
          id="dashboard-date-range"
          class="control-select"
          aria-label="Reporting date range"
          [value]="dateRange()"
          (change)="onDateRangeChange($event)"
        >
          <option value="7d">Last 7 days</option>
          <option value="14d">Last 14 days</option>
          <option value="30d">Last 30 days</option>
        </select>

        <label class="sr-only" for="dashboard-state-preview">Dashboard view state preview</label>
        <select
          id="dashboard-state-preview"
          class="control-select"
          aria-label="Dashboard state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadReport()">
          Refresh
        </button>
      </admin-page-header>

      <div class="governance-banner" role="note">
        <admin-icon name="shield" [size]="18" />
        <span>
          <strong>Synthetic & Proposed KPIs:</strong> Metrics below are placeholder reporting proposals pending operations sign-off and backend reporting contracts. Live reports, exports, and mutations are disabled.
        </span>
      </div>

      @if (effectiveLoading()) {
        <div class="surface-card">
          <admin-state-panel mode="loading" title="Loading dashboard reporting snapshot..." />
        </div>
      } @else if (effectiveForbiddenMessage()) {
        <div class="surface-card">
          <admin-state-panel
            mode="forbidden"
            title="Permission unavailable"
            [description]="effectiveForbiddenMessage()"
            actionLabel="Re-verify access"
            (action)="reloadReport()"
          />
        </div>
      } @else if (effectiveErrorMessage()) {
        <div class="surface-card">
          <admin-state-panel
            mode="error"
            title="Unable to load reporting data"
            [description]="effectiveErrorMessage()"
            actionLabel="Retry"
            (action)="reloadReport()"
          />
        </div>
      } @else if (!effectiveSnapshot()) {
        <div class="surface-card">
          <admin-state-panel
            mode="empty"
            title="No reporting data available"
            description="No synthetic reporting data is available for the selected date range."
            actionLabel="Reset filters"
            (action)="resetToDefault()"
          />
        </div>
      } @else if (effectiveSnapshot(); as report) {
        <section class="kpi-grid" aria-label="Synthetic sales and order summary cards">
          @for (metric of report.summaryCards; track metric.id) {
            <admin-dashboard-card [metric]="metric" />
          }
        </section>

        <section class="surface-card card-panel" aria-label="Sales and order trend chart">
          <div class="panel-head">
            <div>
              <h3>Sales & Order Trend ({{ report.rangeLabel }})</h3>
              <p class="panel-sub">Visual bar trend paired with an accessible tabular breakdown below</p>
            </div>
            <admin-status-badge label="Synthetic · Proposed" tone="info" />
          </div>

          <div class="chart-bars" aria-hidden="true">
            @for (point of report.trendSeries; track point.periodLabel) {
              <div class="bar-col">
                <span class="bar-value">{{ formatCompactAed(point.salesAed) }}</span>
                <div class="bar-track">
                  <div class="bar-fill" [style.height.%]="barHeightPercent(point.salesAed)"></div>
                </div>
                <span class="bar-label">{{ point.periodLabel }}</span>
              </div>
            }
          </div>

          <admin-data-table
            caption="Accessible data table for sales and order trend chart"
            [columns]="trendColumns"
            [rows]="report.trendSeries"
            trackByField="periodLabel"
            [cellTemplates]="{ salesAed: salesTpl }"
          />
        </section>

        <section class="dashboard-split" aria-label="Category fulfillment overview and workspaces">
          <div class="surface-card card-panel">
            <div class="panel-head">
              <div>
                <h3>Category-Level Fulfillment Overview</h3>
                <p class="panel-sub">Proposed fulfillment breakdown kept separate from WooCommerce order status</p>
              </div>
              <a routerLink="/fulfillment" class="btn btn-secondary btn-sm">Open Queues</a>
            </div>

            <ul class="category-list">
              @for (item of report.categoryOverview; track item.category) {
                <li class="category-row">
                  <div class="cat-meta">
                    <span class="cat-name">{{ item.category }}</span>
                    <span class="cat-orders">{{ item.handedOverCount }} handed over · {{ item.sharePercent }}%</span>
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

            <admin-data-table
              caption="Accessible data table for category-level fulfillment overview"
              [columns]="categoryColumns"
              [rows]="report.categoryOverview"
              trackByField="category"
              [cellTemplates]="{ sharePercent: shareTpl }"
            />
          </div>

          <div class="surface-card card-panel">
            <div class="panel-head">
              <div>
                <h3>Operational Workspaces</h3>
                <p class="panel-sub">Read-only navigation across staff modules</p>
              </div>
            </div>

            <div class="quick-links">
              <a routerLink="/orders" class="quick-link">
                <admin-icon name="orders" [size]="18" />
                <span>Order Management</span>
              </a>
              <a routerLink="/fulfillment" class="quick-link">
                <admin-icon name="products" [size]="18" />
                <span>Category Fulfillment</span>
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
              <a routerLink="/management/user" class="quick-link">
                <admin-icon name="users" [size]="18" />
                <span>Staff Users</span>
              </a>
            </div>
          </div>
        </section>

        <ng-template #salesTpl let-row>
          {{ report.currency }} {{ row.salesAed.toLocaleString('en-US') }}
        </ng-template>

        <ng-template #shareTpl let-row>
          {{ row.sharePercent }}%
        </ng-template>
      }
    </div>
  `
})
export class DashboardPageComponent implements OnInit {
  private readonly reportingService = inject(StaffDashboardReportingService);
  private requestCounter = 0;

  readonly dateRange = signal<ReportingDateRange>('7d');
  readonly previewState = signal<PreviewStateOverride>('live');
  readonly snapshot = signal<DashboardReportSnapshot | null>(null);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');

  readonly trendColumns: readonly TableColumn<ReportingTrendPoint>[] = [
    { key: 'periodLabel', header: 'Period', emphasize: true },
    { key: 'salesAed', header: 'Synthetic Sales', align: 'end' },
    { key: 'ordersCount', header: 'Orders', align: 'end' },
    { key: 'fulfilledCount', header: 'Fulfilled (Proposed)', align: 'end' }
  ];

  readonly categoryColumns: readonly TableColumn<CategoryFulfillmentReportRow>[] = [
    { key: 'category', header: 'Category', emphasize: true },
    { key: 'queuedCount', header: 'Queued', align: 'end' },
    { key: 'activeCount', header: 'Active', align: 'end' },
    { key: 'handedOverCount', header: 'Handed Over', align: 'end' },
    { key: 'sharePercent', header: 'Share', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Synthetic · Proposed KPIs'
  );

  readonly effectiveLoading = computed(() => this.previewState() === 'loading' || this.loading());

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'Dashboard reporting requires approved KPI definitions and backend reporting permissions.';
    }
    return this.forbiddenMessage();
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Simulated reporting REST error. Retry once the approved reporting endpoint is reachable.';
    }
    return this.errorMessage();
  });

  readonly effectiveSnapshot = computed<DashboardReportSnapshot | null>(() => {
    if (this.previewState() === 'empty') {
      return null;
    }
    return this.snapshot();
  });

  ngOnInit(): void {
    void this.reloadReport();
  }

  async reloadReport(): Promise<void> {
    const reqId = ++this.requestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.reportingService.loadReport(this.dateRange());
      if (reqId !== this.requestCounter) return;
      this.snapshot.set(result);
      this.dataSource.set(result.source);
    } catch (error: unknown) {
      if (reqId !== this.requestCounter) return;
      this.snapshot.set(null);
      if (error instanceof ReportingPermissionError || error instanceof ReportingUnavailableError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof ReportingFetchError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading dashboard reporting snapshot.');
      }
    } finally {
      if (reqId === this.requestCounter) {
        this.loading.set(false);
      }
    }
  }

  onDateRangeChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as ReportingDateRange;
    this.dateRange.set(next);
    void this.reloadReport();
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(next);
  }

  resetToDefault(): void {
    this.previewState.set('live');
    this.dateRange.set('7d');
    void this.reloadReport();
  }

  barHeightPercent(salesAed: number): number {
    const series = this.effectiveSnapshot()?.trendSeries ?? [];
    const max = Math.max(1, ...series.map((p) => p.salesAed));
    return Math.max(14, Math.round((salesAed / max) * 100));
  }

  formatCompactAed(amount: number): string {
    if (amount >= 1000) {
      return `${Math.round(amount / 1000)}K`;
    }
    return String(amount);
  }
}
