import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MOCK_SHUTTLE_SCHEDULES, type BadgeTone, type MockShuttleSchedule } from '../../core/mock-data';
import { filterItems, paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { SearchFilterBarComponent, type FilterConfig } from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';

@Component({
  selector: 'admin-shuttle-schedules-page',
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
        heading="Shuttle Schedules"
        subtitle="Monitor departure windows, bay allocations, and backend-authoritative seat utilization."
        mockBadge="Mock Data · Placeholder"
      />

      <admin-search-filter-bar
        inputId="shuttle-schedules-search"
        ariaLabel="Search and filter shuttle schedules"
        searchPlaceholder="Search by schedule ID, route, bay, or vehicle"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Airport shuttle departure schedules"
        [columns]="columns"
        [rows]="paginated().items"
        trackByField="scheduleId"
        [sort]="sort()"
        emptyTitle="No matching schedules"
        emptyDescription="Clear active filters to inspect all placeholder departure times."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ bookedSeats: seatsTpl, status: statusTpl }"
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

      <ng-template #seatsTpl let-row>
        {{ row.bookedSeats }} / {{ row.seatCapacity }} seats
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>
    </div>
  `
})
export class ShuttleSchedulesPageComponent {
  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);

  readonly columns: readonly TableColumn<MockShuttleSchedule>[] = [
    { key: 'scheduleId', header: 'Schedule ID', sortable: true, emphasize: true },
    { key: 'routeCode', header: 'Route', sortable: true },
    { key: 'departureTime', header: 'Departure', sortable: true },
    { key: 'terminalBay', header: 'Terminal Bay', sortable: true },
    { key: 'assignedVehicle', header: 'Vehicle', sortable: true },
    { key: 'bookedSeats', header: 'Capacity', sortable: true, align: 'end' },
    { key: 'status', header: 'Status', sortable: true }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'status',
      label: 'Filter by dispatch status',
      value: this.statusFilter(),
      options: [
        { label: 'All statuses', value: 'all' },
        { label: 'Boarding', value: 'Boarding' },
        { label: 'On Time', value: 'On Time' },
        { label: 'Delayed', value: 'Delayed' },
        { label: 'Completed', value: 'Completed' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.statusFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const status = this.statusFilter();
    const matched = filterItems(
      MOCK_SHUTTLE_SCHEDULES,
      this.searchQuery(),
      ['scheduleId', 'routeCode', 'terminalBay', 'assignedVehicle', 'status'],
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

  statusTone(status: MockShuttleSchedule['status']): BadgeTone {
    switch (status) {
      case 'On Time':
      case 'Completed':
        return 'success';
      case 'Boarding':
        return 'info';
      case 'Delayed':
        return 'danger';
    }
  }
}
