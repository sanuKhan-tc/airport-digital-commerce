import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import type { BadgeTone } from '../../core/mock-data';
import {
  OrderFetchError,
  OrderNotFoundError,
  OrderPermissionError,
  countOrderUnits,
  formatFulfillmentStatusLabel,
  formatOrderDate,
  formatOrderMoney,
  formatOrderStatusLabel,
  type StaffOrder
} from '../../core/orders.adapter';
import { StaffOrdersService } from '../../core/staff-orders.service';
import { ModalStateService } from '../../core/modal-state.service';
import { sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  SearchFilterBarComponent,
  type FilterConfig
} from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { OrderDetailDrawerComponent, type OrderDrawerStatus } from './order-detail-drawer.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

interface StatusTabOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'admin-orders-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    OrderDetailDrawerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .summary-strip {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .summary-tile {
      background: var(--admin-surface);
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-lg);
      padding: 1rem 1.25rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .summary-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--admin-muted);
    }
    .summary-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--admin-ink);
      line-height: 1.2;
    }
    .summary-hint {
      font-size: 0.75rem;
      color: var(--admin-muted);
    }
    .state-preview-select {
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
    .order-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .order-number {
      font-weight: 700;
      color: var(--admin-ink);
    }
    .order-meta {
      font-size: 0.75rem;
      color: var(--admin-muted);
    }
    @media (max-width: 72rem) {
      .summary-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 36rem) {
      .summary-strip {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    <div
      class="page-stack"
      [attr.inert]="drawerOpen() ? '' : null"
      [attr.aria-hidden]="drawerOpen() ? 'true' : null"
    >
      <admin-page-header
        heading="Staff Order Management"
        subtitle="Read-only airport order queue aligned with the WP-003 WooCommerce REST contract."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="orders-state-preview">Orders view state preview</label>
        <select
          id="orders-state-preview"
          class="state-preview-select"
          aria-label="Orders state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadOrders()">
          Refresh Orders
        </button>
      </admin-page-header>

      <section class="summary-strip" aria-label="Order queue summary">
        <article class="summary-tile">
          <span class="summary-label">Total Matching Orders</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Showing on Page</span>
          <span class="summary-value">{{ sortedRows().length }}</span>
          <span class="summary-hint">Paginated read-only queue</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Pending / Processing</span>
          <span class="summary-value">{{ activeFulfillmentOnPage() }}</span>
          <span class="summary-hint">Visible on current page</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Completed (Page)</span>
          <span class="summary-value">{{ completedOnPage() }}</span>
          <span class="summary-hint">Completed airport orders</span>
        </article>
      </section>

      <div class="status-tabs" role="tablist" aria-label="Filter orders by order status">
        @for (tab of statusTabs; track tab.value) {
          <button
            type="button"
            role="tab"
            class="status-tab"
            [attr.aria-selected]="statusFilter() === tab.value"
            (click)="selectStatus(tab.value)"
          >
            <span>{{ tab.label }}</span>
          </button>
        }
      </div>

      <admin-search-filter-bar
        inputId="orders-search"
        ariaLabel="Search and filter orders"
        searchPlaceholder="Search orders (server query)"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Staff airport orders table"
        [columns]="columns"
        [rows]="effectiveRows()"
        trackByField="id"
        [sort]="sort()"
        [loading]="effectiveLoading()"
        loadingMessage="Loading airport orders..."
        [forbiddenMessage]="effectiveForbiddenMessage()"
        forbiddenActionLabel="Re-verify order access"
        [errorMessage]="effectiveErrorMessage()"
        emptyTitle="No matching orders"
        emptyDescription="No orders match the active order status, fulfillment status, or search query."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          number: numberTpl,
          createdAt: createdTpl,
          lineItems: itemsTpl,
          total: totalTpl,
          status: statusTpl,
          fulfillmentStatus: fulfillmentTpl,
          id: actionTpl
        }"
        (sortChange)="sort.set($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadOrders()"
      >
        <admin-pagination
          table-footer
          [currentPage]="currentPage()"
          [totalPages]="totalPages()"
          [totalItems]="totalItems()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[5, 10, 20, 50]"
          (pageChange)="onPageChange($event)"
          (pageSizeChange)="onPageSizeChange($event)"
        />
      </admin-data-table>

      <ng-template #numberTpl let-row>
        <div class="order-cell">
          <span class="order-number">{{ row.number }}</span>
          <span class="order-meta">Order #{{ row.id }}</span>
        </div>
      </ng-template>

      <ng-template #createdTpl let-row>
        {{ formatDate(row.createdAt) }}
      </ng-template>

      <ng-template #itemsTpl let-row>
        <admin-status-badge
          [label]="totalUnits(row) + (totalUnits(row) === 1 ? ' unit' : ' units')"
          tone="neutral"
        />
      </ng-template>

      <ng-template #totalTpl let-row>
        <strong>{{ formatMoney(row.currency, row.total) }}</strong>
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge
          [label]="statusLabel(row.status)"
          [tone]="statusTone(row.status)"
          [showDot]="true"
        />
      </ng-template>

      <ng-template #fulfillmentTpl let-row>
        <admin-status-badge
          [label]="fulfillmentLabel(row.fulfillmentStatus)"
          [tone]="fulfillmentTone(row.fulfillmentStatus)"
        />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect details for ' + row.number"
          (click)="openOrder(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-order-detail-drawer
      [status]="drawerStatus()"
      [order]="selectedOrder()"
      [errorMessage]="drawerErrorMessage()"
      [sourceLabel]="sourceBadgeLabel()"
      (closed)="closeOrder()"
      (retry)="retryDrawer()"
    />
  `
})
export class OrdersPageComponent implements OnInit, OnDestroy {
  private readonly ordersService = inject(StaffOrdersService);
  private readonly modalState = inject(ModalStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private detailRequestCounter = 0;
  private activeDetailOrderId: number | null = null;

  readonly statusTabs: readonly StatusTabOption[] = [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'processing', label: 'Processing' },
    { value: 'on-hold', label: 'On Hold' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' }
  ];

  readonly pageItems = signal<readonly StaffOrder[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly fulfillmentFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });

  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<OrderDrawerStatus>('closed');
  readonly selectedOrder = signal<StaffOrder | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly formatDate = formatOrderDate;
  readonly formatMoney = formatOrderMoney;
  readonly statusLabel = formatOrderStatusLabel;
  readonly fulfillmentLabel = formatFulfillmentStatusLabel;
  readonly totalUnits = countOrderUnits;

  readonly columns: readonly TableColumn<StaffOrder>[] = [
    { key: 'number', header: 'Order Number', sortable: true, emphasize: true },
    { key: 'createdAt', header: 'Date', sortable: true },
    { key: 'lineItems', header: 'Line Items' },
    { key: 'total', header: 'Total', sortable: true, align: 'end' },
    { key: 'status', header: 'Order Status', sortable: true },
    { key: 'fulfillmentStatus', header: 'Fulfillment', sortable: true },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Mock Data · Read-Only'
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'status',
      label: 'Filter by order status',
      value: this.statusFilter(),
      options: [
        { label: 'All order statuses', value: 'all' },
        { label: 'Pending', value: 'pending' },
        { label: 'Processing', value: 'processing' },
        { label: 'On Hold', value: 'on-hold' },
        { label: 'Completed', value: 'completed' },
        { label: 'Cancelled', value: 'cancelled' },
        { label: 'Refunded', value: 'refunded' },
        { label: 'Failed', value: 'failed' }
      ]
    },
    {
      id: 'fulfillment',
      label: 'Filter by fulfillment status',
      value: this.fulfillmentFilter(),
      options: [
        { label: 'All fulfillments', value: 'all' },
        { label: 'Fulfilled', value: 'fulfilled' },
        { label: 'Partially Fulfilled', value: 'partially_fulfilled' },
        { label: 'Unfulfilled', value: 'unfulfilled' },
        { label: 'No Fulfillments', value: 'no_fulfillments' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.fulfillmentFilter() !== 'all'
  );

  readonly sortedRows = computed(() => sortItems(this.pageItems(), this.sort()));

  readonly activeFulfillmentOnPage = computed(
    () =>
      this.sortedRows().filter(
        (order) => order.status === 'pending' || order.status === 'processing' || order.status === 'on-hold'
      ).length
  );

  readonly completedOnPage = computed(
    () => this.sortedRows().filter((order) => order.status === 'completed').length
  );

  readonly effectiveLoading = computed(() => this.previewState() === 'loading' || this.loading());

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'WordPress manage_airport_staff and edit_shop_orders capabilities are required to view orders on this airport site.';
    }
    return this.forbiddenMessage();
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Simulated orders REST error. Retry once the protected WordPress orders endpoint is reachable.';
    }
    return this.errorMessage();
  });

  readonly effectiveRows = computed<readonly StaffOrder[]>(() => {
    if (this.previewState() === 'empty') {
      return [];
    }
    return this.sortedRows();
  });

  ngOnInit(): void {
    void this.reloadOrders();

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const rawId = params.get('id');
      if (!rawId) {
        this.activeDetailOrderId = null;
        this.selectedOrder.set(null);
        this.drawerErrorMessage.set('');
        this.drawerStatus.set('closed');
        this.modalState.setPageModalOpen(false);
        return;
      }

      const parsedId = Number(rawId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        void this.loadOrderDetail(parsedId);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeParamSub?.unsubscribe();
    this.modalState.setPageModalOpen(false);
  }

  async reloadOrders(): Promise<void> {
    const reqId = ++this.listRequestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.ordersService.loadOrdersPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        status: this.statusFilter(),
        fulfillmentStatus: this.fulfillmentFilter()
      });

      if (reqId !== this.listRequestCounter) return;

      this.pageItems.set(result.items);
      this.currentPage.set(result.page);
      this.pageSize.set(result.perPage);
      this.totalItems.set(result.total);
      this.totalPages.set(result.totalPages);
      this.dataSource.set(result.source);
    } catch (error: unknown) {
      if (reqId !== this.listRequestCounter) return;
      this.pageItems.set([]);
      this.totalItems.set(0);
      this.totalPages.set(1);

      if (error instanceof OrderPermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof OrderFetchError || error instanceof OrderNotFoundError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading orders.');
      }
    } finally {
      if (reqId === this.listRequestCounter) {
        this.loading.set(false);
      }
    }
  }

  private async loadOrderDetail(orderId: number): Promise<void> {
    const reqId = ++this.detailRequestCounter;
    this.activeDetailOrderId = orderId;
    this.modalState.setPageModalOpen(true);

    const existing = this.pageItems().find((item) => item.id === orderId);
    if (existing) {
      this.selectedOrder.set(existing);
      this.drawerErrorMessage.set('');
      this.drawerStatus.set('ready');
      return;
    }

    this.selectedOrder.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('loading');

    try {
      const detail = await this.ordersService.loadOrderById(orderId);
      if (reqId !== this.detailRequestCounter) return;
      this.selectedOrder.set(detail);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      if (reqId !== this.detailRequestCounter) return;
      this.selectedOrder.set(null);
      if (error instanceof OrderNotFoundError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('not-found');
      } else if (error instanceof OrderPermissionError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('forbidden');
      } else if (error instanceof OrderFetchError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('error');
      } else {
        this.drawerErrorMessage.set('Unexpected error loading order details.');
        this.drawerStatus.set('error');
      }
    }
  }

  retryDrawer(): void {
    if (this.activeDetailOrderId !== null) {
      void this.loadOrderDetail(this.activeDetailOrderId);
    }
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(next);
  }

  selectStatus(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
    void this.reloadOrders();
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadOrders();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'status') {
      this.statusFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadOrders();
    } else if (change.id === 'fulfillment') {
      this.fulfillmentFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadOrders();
    }
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadOrders();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadOrders();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.fulfillmentFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadOrders();
  }

  openOrder(order: StaffOrder, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.activeDetailOrderId = order.id;
    this.selectedOrder.set(order);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.modalState.setPageModalOpen(true);
    void this.router.navigate(['/orders', order.id]);
  }

  closeOrder(): void {
    this.activeDetailOrderId = null;
    this.selectedOrder.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('closed');
    this.modalState.setPageModalOpen(false);
    void this.router.navigate(['/orders']);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  statusTone(status: string): BadgeTone {
    switch (status) {
      case 'completed':
        return 'success';
      case 'pending':
      case 'on-hold':
        return 'warning';
      case 'processing':
        return 'info';
      case 'cancelled':
      case 'refunded':
      case 'failed':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  fulfillmentTone(fulfillmentStatus: string | null): BadgeTone {
    switch (fulfillmentStatus) {
      case 'fulfilled':
        return 'success';
      case 'partially_fulfilled':
        return 'info';
      case 'unfulfilled':
        return 'warning';
      default:
        return 'neutral';
    }
  }
}
