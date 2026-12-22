import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MOCK_SHUTTLE_ROUTES, type BadgeTone, type MockShuttleRoute } from '../../core/mock-data';
import { filterItems, paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { SearchFilterBarComponent, type FilterConfig } from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';

@Component({
  selector: 'admin-shuttle-routes-page',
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
        heading="Shuttle Routes"
        subtitle="Configure airport-to-city shuttle corridors, travel windows, and base fare references."
        mockBadge="Mock Data · Placeholder"
      />

      <admin-search-filter-bar
        inputId="shuttle-routes-search"
        ariaLabel="Search and filter shuttle routes"
        searchPlaceholder="Search by route code, origin, or destination"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Airport shuttle routes"
        [columns]="columns"
        [rows]="paginated().items"
        trackByField="routeCode"
        [sort]="sort()"
        emptyTitle="No matching shuttle routes"
        emptyDescription="Reset search or status filters to view all placeholder shuttle corridors."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ durationMinutes: durationTpl, baseFareAed: fareTpl, status: statusTpl }"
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

      <ng-template #durationTpl let-row>
        {{ row.durationMinutes }} min
      </ng-template>

      <ng-template #fareTpl let-row>
        AED {{ row.baseFareAed }}
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>
    </div>
  `
})
export class ShuttleRoutesPageComponent {
  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);

  readonly columns: readonly TableColumn<MockShuttleRoute>[] = [
    { key: 'routeCode', header: 'Route Code', sortable: true, emphasize: true },
    { key: 'routeName', header: 'Corridor', sortable: true },
    { key: 'origin', header: 'Origin Bay' },
    { key: 'destination', header: 'Destination' },
    { key: 'durationMinutes', header: 'Est. Duration', sortable: true, align: 'end' },
    { key: 'baseFareAed', header: 'Base Fare', sortable: true, align: 'end' },
    { key: 'status', header: 'Status', sortable: true }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'status',
      label: 'Filter by route status',
      value: this.statusFilter(),
      options: [
        { label: 'All statuses', value: 'all' },
        { label: 'Operational', value: 'Operational' },
        { label: 'Scheduled', value: 'Scheduled' },
        { label: 'Maintenance', value: 'Maintenance' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.statusFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const status = this.statusFilter();
    const matched = filterItems(
      MOCK_SHUTTLE_ROUTES,
      this.searchQuery(),
      ['routeCode', 'routeName', 'origin', 'destination', 'status'],
      [(item) => status === 'all' || item.status === status]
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
    if (change.id === 'status') this.statusFilter.set(change.value);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  resetAll(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
  }

  statusTone(status: MockShuttleRoute['status']): BadgeTone {
    switch (status) {
      case 'Operational':
        return 'success';
      case 'Scheduled':
        return 'info';
      case 'Maintenance':
        return 'warning';
    }
  }
}
