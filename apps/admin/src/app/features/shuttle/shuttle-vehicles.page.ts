import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MOCK_SHUTTLE_VEHICLES, type BadgeTone, type MockShuttleVehicle } from '../../core/mock-data';
import { filterItems, paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { SearchFilterBarComponent, type FilterConfig } from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';

@Component({
  selector: 'admin-shuttle-vehicles-page',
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
        heading="Shuttle Vehicles"
        subtitle="Track airport shuttle fleet availability, seating capacity, and maintenance windows."
        mockBadge="Mock Data · Placeholder"
      />

      <admin-search-filter-bar
        inputId="shuttle-vehicles-search"
        ariaLabel="Search and filter shuttle vehicles"
        searchPlaceholder="Search by fleet ID, plate code, or zone"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Airport shuttle fleet vehicles"
        [columns]="columns"
        [rows]="paginated().items"
        trackByField="fleetId"
        [sort]="sort()"
        emptyTitle="No matching vehicles"
        emptyDescription="Adjust your search query or fleet status filter to view available vehicles."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ seatCapacity: capacityTpl, status: statusTpl }"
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

      <ng-template #capacityTpl let-row>
        {{ row.seatCapacity }} seats
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>
    </div>
  `
})
export class ShuttleVehiclesPageComponent {
  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly classFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);

  readonly columns: readonly TableColumn<MockShuttleVehicle>[] = [
    { key: 'fleetId', header: 'Fleet ID', sortable: true, emphasize: true },
    { key: 'plateCode', header: 'Plate Code', sortable: true },
    { key: 'vehicleClass', header: 'Vehicle Class', sortable: true },
    { key: 'seatCapacity', header: 'Capacity', sortable: true, align: 'end' },
    { key: 'assignedZone', header: 'Assigned Zone' },
    { key: 'inspectionDate', header: 'Last Inspection', sortable: true },
    { key: 'status', header: 'Status', sortable: true }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'class',
      label: 'Filter by vehicle class',
      value: this.classFilter(),
      options: [
        { label: 'All classes', value: 'all' },
        { label: 'Electric Shuttle', value: 'Electric Shuttle' },
        { label: 'Executive Van', value: 'Executive Van' },
        { label: 'Accessible Coach', value: 'Accessible Coach' }
      ]
    },
    {
      id: 'status',
      label: 'Filter by fleet status',
      value: this.statusFilter(),
      options: [
        { label: 'All statuses', value: 'all' },
        { label: 'Available', value: 'Available' },
        { label: 'In Service', value: 'In Service' },
        { label: 'Maintenance', value: 'Maintenance' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.classFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const status = this.statusFilter();
    const vehicleClass = this.classFilter();
    const matched = filterItems(
      MOCK_SHUTTLE_VEHICLES,
      this.searchQuery(),
      ['fleetId', 'plateCode', 'vehicleClass', 'assignedZone', 'status'],
      [
        (item) => status === 'all' || item.status === status,
        (item) => vehicleClass === 'all' || item.vehicleClass === vehicleClass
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
    if (change.id === 'status') this.statusFilter.set(change.value);
    if (change.id === 'class') this.classFilter.set(change.value);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  resetAll(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.classFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
  }

  statusTone(status: MockShuttleVehicle['status']): BadgeTone {
    switch (status) {
      case 'Available':
        return 'success';
      case 'In Service':
        return 'info';
      case 'Maintenance':
        return 'warning';
    }
  }
}
