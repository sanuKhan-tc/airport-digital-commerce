import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MOCK_ORDERS, type BadgeTone, type MockOrder } from '../../core/mock-data';
import { filterItems, paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { SearchFilterBarComponent, type FilterConfig } from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';

type OrderTab = 'All' | MockOrder['fulfillmentStatus'];

@Component({
  selector: 'admin-orders-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-stack">
      <admin-page-header
        heading="Order Management"
        subtitle="Track unified single-checkout airport orders with category-level fulfillment status."
        mockBadge="Mock Data · Placeholder"
      >
        <button type="button" class="btn btn-secondary btn-sm" (click)="simulateRefresh()">
          {{ loading() ? 'Loading...' : 'Simulate Loading' }}
        </button>
      </admin-page-header>

      <div class="status-tabs" role="tablist" aria-label="Filter orders by fulfillment status">
        @for (tab of statusTabs; track tab) {
          <button
            type="button"
            role="tab"
            class="status-tab"
            [attr.aria-selected]="activeTab() === tab"
            (click)="selectTab(tab)"
          >
            <span>{{ tab }}</span>
            <span class="status-tab-count">{{ countByTab(tab) }}</span>
          </button>
        }
      </div>

      <admin-search-filter-bar
        inputId="orders-search"
        ariaLabel="Search and filter orders"
        searchPlaceholder="Search by order ID or reference"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Airport orders table"
        [columns]="columns"
        [rows]="paginated().items"
        trackByField="orderNumber"
        [sort]="sort()"
        [loading]="loading()"
        loadingMessage="Loading order queue..."
        emptyTitle="No matching orders"
        emptyDescription="No mock orders match the selected status tab, search query, or filters."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ totalAed: totalTpl, fulfillmentStatus: statusTpl }"
        (sortChange)="onSortChange($event)"
        (emptyAction)="resetAll()"
      >
        <admin-pagination
          table-footer
          [currentPage]="paginated().currentPage"
          [totalPages]="paginated().totalPages"
          [totalItems]="paginated().totalItems"
          [pageSize]="pageSize()"
          (pageChange)="currentPage.set($event)"
          (pageSizeChange)="onPageSizeChange($event)"
        />
      </admin-data-table>

      <ng-template #totalTpl let-row>
        AED {{ row.totalAed }}
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.fulfillmentStatus" [tone]="statusTone(row.fulfillmentStatus)" />
      </ng-template>
    </div>
  `
})
export class OrdersPageComponent {
  readonly statusTabs: readonly OrderTab[] = [
    'All',
    'Pending',
    'Confirmed',
    'Processing',
    'Ready',
    'Completed',
    'Cancelled'
  ];

  readonly activeTab = signal<OrderTab>('All');
  readonly searchQuery = signal('');
  readonly categoryFilter = signal('all');
  readonly terminalFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly loading = signal(false);

  readonly columns: readonly TableColumn<MockOrder>[] = [
    { key: 'orderNumber', header: 'Order ID', sortable: true, emphasize: true },
    { key: 'createdLabel', header: 'Created' },
    { key: 'travelerRef', header: 'Reference', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'terminal', header: 'Terminal', sortable: true },
    { key: 'totalAed', header: 'Total', sortable: true, align: 'end' },
    { key: 'fulfillmentStatus', header: 'Status', sortable: true }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'category',
      label: 'Filter by category',
      value: this.categoryFilter(),
      options: [
        { label: 'All categories', value: 'all' },
        { label: 'Duty Free', value: 'Duty Free' },
        { label: 'Lounge Access', value: 'Lounge Access' },
        { label: 'Airport Shuttle', value: 'Airport Shuttle' },
        { label: 'Mixed Cart', value: 'Mixed Cart' }
      ]
    },
    {
      id: 'terminal',
      label: 'Filter by terminal',
      value: this.terminalFilter(),
      options: [
        { label: 'All zones', value: 'all' },
        { label: 'Terminal A', value: 'Terminal A' },
        { label: 'Transfer Zone', value: 'Transfer Zone' },
        { label: 'Curbside West', value: 'Curbside West' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.activeTab() !== 'All' ||
      this.searchQuery().trim().length > 0 ||
      this.categoryFilter() !== 'all' ||
      this.terminalFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const tab = this.activeTab();
    const category = this.categoryFilter();
    const terminal = this.terminalFilter();

    const matched = filterItems(
      MOCK_ORDERS,
      this.searchQuery(),
      ['orderNumber', 'travelerRef', 'category', 'terminal', 'fulfillmentStatus'],
      [
        (item) => tab === 'All' || item.fulfillmentStatus === tab,
        (item) => category === 'all' || item.category === category,
        (item) => terminal === 'all' || item.terminal === terminal
      ]
    );

    return sortItems(matched, this.sort());
  });

  readonly paginated = computed(() =>
    paginateItems(this.filtered(), this.currentPage(), this.pageSize())
  );

  countByTab(tab: OrderTab): number {
    if (tab === 'All') return MOCK_ORDERS.length;
    return MOCK_ORDERS.filter((item) => item.fulfillmentStatus === tab).length;
  }

  selectTab(tab: OrderTab): void {
    this.activeTab.set(tab);
    this.currentPage.set(1);
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'category') this.categoryFilter.set(change.value);
    if (change.id === 'terminal') this.terminalFilter.set(change.value);
    this.currentPage.set(1);
  }

  onSortChange(sort: SortState): void {
    this.sort.set(sort);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  resetAll(): void {
    this.activeTab.set('All');
    this.searchQuery.set('');
    this.categoryFilter.set('all');
    this.terminalFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
  }

  simulateRefresh(): void {
    this.loading.set(true);
    window.setTimeout(() => this.loading.set(false), 600);
  }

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
