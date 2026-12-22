import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MOCK_PRODUCTS, type BadgeTone, type MockProduct } from '../../core/mock-data';
import { filterItems, paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { SearchFilterBarComponent, type FilterConfig } from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';

@Component({
  selector: 'admin-products-page',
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
        heading="Products & Services Catalog"
        subtitle="Manage airport-scoped retail items, lounge passes, and shuttle service SKUs."
        mockBadge="Mock Data · Placeholder"
      />

      <admin-search-filter-bar
        inputId="products-search"
        ariaLabel="Search and filter products"
        searchPlaceholder="Search by SKU or product title"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Airport products catalog"
        [columns]="columns"
        [rows]="paginated().items"
        trackByField="sku"
        [sort]="sort()"
        emptyTitle="No matching products"
        emptyDescription="Adjust your search query or category filter to view catalog items."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ priceAed: priceTpl, status: statusTpl }"
        (sortChange)="sort.set($event)"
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

      <ng-template #priceTpl let-row>
        AED {{ row.priceAed }}
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" />
      </ng-template>
    </div>
  `
})
export class ProductsPageComponent {
  readonly searchQuery = signal('');
  readonly categoryFilter = signal('all');
  readonly statusFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);

  readonly columns: readonly TableColumn<MockProduct>[] = [
    { key: 'sku', header: 'SKU', sortable: true, emphasize: true },
    { key: 'title', header: 'Product / Service', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'terminal', header: 'Availability Zone', sortable: true },
    { key: 'priceAed', header: 'Price', sortable: true, align: 'end' },
    { key: 'stockCount', header: 'Inventory', sortable: true, align: 'end' },
    { key: 'status', header: 'Status', sortable: true }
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
        { label: 'Travel Retail', value: 'Travel Retail' }
      ]
    },
    {
      id: 'status',
      label: 'Filter by status',
      value: this.statusFilter(),
      options: [
        { label: 'All statuses', value: 'all' },
        { label: 'Active', value: 'Active' },
        { label: 'Low Stock', value: 'Low Stock' },
        { label: 'Draft', value: 'Draft' },
        { label: 'Paused', value: 'Paused' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.categoryFilter() !== 'all' ||
      this.statusFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const category = this.categoryFilter();
    const status = this.statusFilter();

    const matched = filterItems(
      MOCK_PRODUCTS,
      this.searchQuery(),
      ['sku', 'title', 'category', 'terminal', 'status'],
      [
        (item) => category === 'all' || item.category === category,
        (item) => status === 'all' || item.status === status
      ]
    );
    return sortItems(matched, this.sort());
  });

  readonly paginated = computed(() =>
    paginateItems(this.filtered(), this.currentPage(), this.pageSize())
  );

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'category') this.categoryFilter.set(change.value);
    if (change.id === 'status') this.statusFilter.set(change.value);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  resetAll(): void {
    this.searchQuery.set('');
    this.categoryFilter.set('all');
    this.statusFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
  }

  statusTone(status: MockProduct['status']): BadgeTone {
    switch (status) {
      case 'Active':
        return 'success';
      case 'Low Stock':
        return 'warning';
      case 'Draft':
        return 'info';
      case 'Paused':
        return 'neutral';
    }
  }
}
