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
import type { BadgeTone } from '../../core/mock-data';
import {
  ShuttleFetchError,
  ShuttleNotFoundError,
  ShuttlePermissionError,
  resolveShuttleViewState,
  type ShuttlePreviewState,
  type ShuttleVehicle,
  type ShuttleVehicleStatus
} from '../../core/shuttle-operations.adapter';
import { StaffShuttleOperationsService } from '../../core/staff-shuttle-operations.service';
import { ModalStateService } from '../../core/modal-state.service';
import type { SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  SearchFilterBarComponent,
  type FilterConfig
} from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import {
  ShuttleDetailDrawerComponent,
  type ShuttleDrawerDetail,
  type ShuttleDrawerStatus
} from './shuttle-detail-drawer.component';

interface StatusTabOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'admin-shuttle-vehicles-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    ShuttleDetailDrawerComponent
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
    .vehicle-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .vehicle-primary {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .vehicle-meta {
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
        heading="Shuttle Vehicles"
        subtitle="Read-only airport shuttle fleet inventory, nominal seating configurations, and inspection records. Live telemetry and vehicle assignments remain pending backend contracts."
        mockBadge="Synthetic Data · Read-Only"
      >
        <label class="sr-only" for="shuttle-vehicles-state-preview">Shuttle vehicles state preview</label>
        <select
          id="shuttle-vehicles-state-preview"
          class="state-preview-select"
          aria-label="Shuttle vehicles state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadVehicles()">
          Refresh Fleet
        </button>
      </admin-page-header>

      <section class="summary-strip" aria-label="Shuttle fleet summary">
        <article class="summary-tile">
          <span class="summary-label">Matching Vehicles</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Available (Page)</span>
          <span class="summary-value">{{ availableOnPage() }}</span>
          <span class="summary-hint">Staged for future dispatch</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">In Service (Page)</span>
          <span class="summary-value">{{ inServiceOnPage() }}</span>
          <span class="summary-hint">Synthetic operational reference</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Maintenance (Page)</span>
          <span class="summary-value">{{ maintenanceOnPage() }}</span>
          <span class="summary-hint">Inspection / depot status</span>
        </article>
      </section>

      <div class="status-tabs" role="tablist" aria-label="Filter shuttle vehicles by fleet status">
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
        inputId="shuttle-vehicles-search"
        ariaLabel="Search and filter shuttle vehicles"
        searchPlaceholder="Search by fleet ID, registration, class, or staging zone"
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
        [rows]="viewState().rows"
        trackByField="fleetId"
        [sort]="sort()"
        [loading]="viewState().loading"
        loadingMessage="Loading airport shuttle fleet..."
        [forbiddenMessage]="viewState().forbiddenMessage"
        forbiddenActionLabel="Re-verify shuttle access"
        [errorMessage]="viewState().errorMessage"
        emptyTitle="No matching vehicles"
        emptyDescription="Adjust your search query or fleet filters to inspect available synthetic vehicles."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          vehicleClass: classTpl,
          nominalSeatCapacity: capacityTpl,
          status: statusTpl,
          dataOrigin: actionTpl
        }"
        (sortChange)="onSortChange($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadVehicles()"
      >
        <admin-pagination
          table-footer
          [currentPage]="currentPage()"
          [totalPages]="totalPages()"
          [totalItems]="totalItems()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[5, 10, 20]"
          (pageChange)="onPageChange($event)"
          (pageSizeChange)="onPageSizeChange($event)"
        />
      </admin-data-table>

      <ng-template #classTpl let-row>
        <div class="vehicle-cell">
          <span class="vehicle-primary">{{ row.vehicleClass }}</span>
          <span class="vehicle-meta">{{ row.propulsion }}</span>
        </div>
      </ng-template>

      <ng-template #capacityTpl let-row>
        <div class="vehicle-cell">
          <span class="vehicle-primary">{{ row.nominalSeatCapacity }} seats</span>
          <span class="vehicle-meta">{{ row.wheelchairBays }} wheelchair · {{ row.luggageCapacityUnits }} bags</span>
        </div>
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect details for ' + row.fleetId"
          (click)="openVehicle(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-shuttle-detail-drawer
      [status]="drawerStatus()"
      [detail]="drawerDetail()"
      [errorMessage]="drawerErrorMessage()"
      fallbackTitle="Vehicle Details"
      closeAriaLabel="Close vehicle details"
      (closed)="closeDrawer()"
      (retry)="retryDrawer()"
    />
  `
})
export class ShuttleVehiclesPageComponent implements OnInit, OnDestroy {
  private readonly shuttleService = inject(StaffShuttleOperationsService);
  private readonly modalState = inject(ModalStateService);
  private readonly injector = inject(Injector);

  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private activeFleetId: string | null = null;

  readonly statusTabs: readonly StatusTabOption[] = [
    { value: 'all', label: 'All' },
    { value: 'Available', label: 'Available' },
    { value: 'In Service', label: 'In Service' },
    { value: 'Maintenance', label: 'Maintenance' }
  ];

  readonly pageItems = signal<readonly ShuttleVehicle[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<ShuttlePreviewState>('live');

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly classFilter = signal('all');
  readonly propulsionFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<ShuttleDrawerStatus>('closed');
  readonly selectedVehicle = signal<ShuttleVehicle | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly columns: readonly TableColumn<ShuttleVehicle>[] = [
    { key: 'fleetId', header: 'Fleet ID', sortable: true, emphasize: true },
    { key: 'registrationCode', header: 'Registration', sortable: true },
    { key: 'vehicleClass', header: 'Vehicle Class', sortable: true },
    { key: 'nominalSeatCapacity', header: 'Nominal Capacity', sortable: true, align: 'end' },
    { key: 'stagingZone', header: 'Staging Zone', sortable: true },
    { key: 'lastInspectionDate', header: 'Last Inspection', sortable: true },
    { key: 'status', header: 'Status', sortable: true },
    { key: 'dataOrigin', header: 'Details', align: 'end' }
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
      id: 'propulsion',
      label: 'Filter by propulsion type',
      value: this.propulsionFilter(),
      options: [
        { label: 'All propulsion', value: 'all' },
        { label: 'Battery Electric', value: 'Battery Electric' },
        { label: 'Hybrid', value: 'Hybrid' },
        { label: 'Low-Emission Diesel', value: 'Low-Emission Diesel' }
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
      this.classFilter() !== 'all' ||
      this.propulsionFilter() !== 'all'
  );

  readonly availableOnPage = computed(
    () => this.pageItems().filter((item) => item.status === 'Available').length
  );

  readonly inServiceOnPage = computed(
    () => this.pageItems().filter((item) => item.status === 'In Service').length
  );

  readonly maintenanceOnPage = computed(
    () => this.pageItems().filter((item) => item.status === 'Maintenance').length
  );

  readonly viewState = computed(() =>
    resolveShuttleViewState({
      previewState: this.previewState(),
      loading: this.loading(),
      errorMessage: this.errorMessage(),
      forbiddenMessage: this.forbiddenMessage(),
      rows: this.pageItems(),
      previewErrorMessage:
        'Simulated shuttle fleet error. Retry once the approved fleet operations contract is connected.',
      previewForbiddenMessage:
        'WordPress manage_airport_staff and an approved shuttle operations read capability are required to inspect shuttle vehicles.'
    })
  );

  readonly drawerDetail = computed<ShuttleDrawerDetail | null>(() => {
    const vehicle = this.selectedVehicle();
    if (!vehicle) return null;
    return {
      eyebrow: `Fleet ${vehicle.fleetId} · ${vehicle.registrationCode}`,
      title: `${vehicle.fleetId} — ${vehicle.vehicleClass}`,
      subtitle: `${vehicle.stagingZone} · ${vehicle.propulsion}`,
      badges: [
        { label: vehicle.status, tone: this.statusTone(vehicle.status), showDot: true },
        { label: vehicle.propulsion, tone: 'info' },
        { label: 'Telemetry: Contract Pending', tone: 'warning' },
        { label: 'Synthetic Data · Read-Only', tone: 'neutral' }
      ],
      sectionTitle: 'Fleet Reference Specifications',
      fields: [
        { label: 'Fleet ID', value: vehicle.fleetId },
        { label: 'Registration Code', value: vehicle.registrationCode },
        { label: 'Vehicle Class', value: vehicle.vehicleClass },
        { label: 'Propulsion', value: vehicle.propulsion },
        { label: 'Nominal Seat Capacity', value: `${vehicle.nominalSeatCapacity} seats (static spec)` },
        { label: 'Wheelchair Bays', value: String(vehicle.wheelchairBays) },
        { label: 'Luggage Allowance', value: `${vehicle.luggageCapacityUnits} standard bags` },
        { label: 'Staging Zone', value: vehicle.stagingZone },
        { label: 'Last Inspection', value: vehicle.lastInspectionDate },
        { label: 'Next Inspection Due', value: vehicle.nextInspectionDue }
      ],
      notesTitle: 'Maintenance & Inspection Notes',
      notesBody: vehicle.maintenanceNotes,
      boundaryNotice:
        'Read-only synthetic fleet record: driver personal data, live GPS telemetry, vehicle assignments, and maintenance mutations are excluded until fleet contracts are approved.'
    };
  });

  ngOnInit(): void {
    void this.reloadVehicles();
  }

  ngOnDestroy(): void {
    this.modalState.setPageModalOpen(false);
  }

  async reloadVehicles(): Promise<void> {
    const reqId = ++this.listRequestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.shuttleService.loadVehiclesPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        status: this.statusFilter(),
        vehicleClass: this.classFilter(),
        propulsion: this.propulsionFilter(),
        sort: this.sort()
      });

      if (reqId !== this.listRequestCounter) return;
      this.pageItems.set(result.items);
      this.currentPage.set(result.page);
      this.pageSize.set(result.perPage);
      this.totalItems.set(result.total);
      this.totalPages.set(result.totalPages);
    } catch (error: unknown) {
      if (reqId !== this.listRequestCounter) return;
      this.pageItems.set([]);
      this.totalItems.set(0);
      this.totalPages.set(1);

      if (error instanceof ShuttlePermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof ShuttleFetchError || error instanceof ShuttleNotFoundError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading shuttle vehicles.');
      }
    } finally {
      if (reqId === this.listRequestCounter) {
        this.loading.set(false);
      }
    }
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as ShuttlePreviewState;
    this.previewState.set(next);
  }

  selectStatus(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
    void this.reloadVehicles();
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadVehicles();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'status') this.statusFilter.set(change.value);
    if (change.id === 'class') this.classFilter.set(change.value);
    if (change.id === 'propulsion') this.propulsionFilter.set(change.value);
    this.currentPage.set(1);
    void this.reloadVehicles();
  }

  onSortChange(sort: SortState): void {
    this.sort.set(sort);
    void this.reloadVehicles();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadVehicles();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadVehicles();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.classFilter.set('all');
    this.propulsionFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadVehicles();
  }

  openVehicle(vehicle: ShuttleVehicle, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.activeFleetId = vehicle.fleetId;
    this.selectedVehicle.set(vehicle);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.modalState.setPageModalOpen(true);
  }

  async retryDrawer(): Promise<void> {
    if (!this.activeFleetId) return;
    this.drawerStatus.set('loading');
    this.drawerErrorMessage.set('');
    try {
      const vehicle = await this.shuttleService.loadVehicleById(this.activeFleetId);
      this.selectedVehicle.set(vehicle);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      this.selectedVehicle.set(null);
      if (error instanceof ShuttleNotFoundError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('not-found');
      } else if (error instanceof ShuttlePermissionError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('forbidden');
      } else {
        this.drawerErrorMessage.set(
          error instanceof Error ? error.message : 'Unable to load vehicle details.'
        );
        this.drawerStatus.set('error');
      }
    }
  }

  closeDrawer(): void {
    this.activeFleetId = null;
    this.selectedVehicle.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('closed');
    this.modalState.setPageModalOpen(false);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  statusTone(status: ShuttleVehicleStatus): BadgeTone {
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
