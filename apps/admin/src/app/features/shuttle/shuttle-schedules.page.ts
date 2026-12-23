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
  SYNTHETIC_SHUTTLE_ROUTES,
  ShuttleFetchError,
  ShuttleNotFoundError,
  ShuttlePermissionError,
  resolveShuttleViewState,
  type ShuttleDispatchStatus,
  type ShuttlePreviewState,
  type ShuttleSchedule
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
  selector: 'admin-shuttle-schedules-page',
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
    .schedule-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .schedule-primary {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .schedule-meta {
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
        heading="Shuttle Schedules"
        subtitle="Read-only synthetic departure windows and terminal bays. Live seat reservations, holds, and capacity are pending an approved booking contract."
        mockBadge="Synthetic Data · Read-Only"
      >
        <label class="sr-only" for="shuttle-schedules-state-preview">Shuttle schedules state preview</label>
        <select
          id="shuttle-schedules-state-preview"
          class="state-preview-select"
          aria-label="Shuttle schedules state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadSchedules()">
          Refresh Schedules
        </button>
      </admin-page-header>

      <section class="summary-strip" aria-label="Shuttle schedule summary">
        <article class="summary-tile">
          <span class="summary-label">Matching Departures</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">On Time / Boarding</span>
          <span class="summary-value">{{ activeOnPage() }}</span>
          <span class="summary-hint">Visible on current page</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Delayed (Page)</span>
          <span class="summary-value">{{ delayedOnPage() }}</span>
          <span class="summary-hint">Read-only dispatch visibility</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Live Seat Capacity</span>
          <span class="summary-value">Pending</span>
          <span class="summary-hint">Requires booking engine contract</span>
        </article>
      </section>

      <div class="status-tabs" role="tablist" aria-label="Filter shuttle schedules by dispatch status">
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
        inputId="shuttle-schedules-search"
        ariaLabel="Search and filter shuttle schedules"
        searchPlaceholder="Search by schedule ID, route, bay, or planned vehicle"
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
        [rows]="viewState().rows"
        trackByField="scheduleId"
        [sort]="sort()"
        [loading]="viewState().loading"
        loadingMessage="Loading airport shuttle schedules..."
        [forbiddenMessage]="viewState().forbiddenMessage"
        forbiddenActionLabel="Re-verify shuttle access"
        [errorMessage]="viewState().errorMessage"
        emptyTitle="No matching schedules"
        emptyDescription="Clear active filters to inspect all synthetic departure windows."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          routeCode: routeTpl,
          departureTimeLocal: departureTpl,
          nominalSeatCapacity: capacityTpl,
          status: statusTpl,
          dataOrigin: actionTpl
        }"
        (sortChange)="onSortChange($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadSchedules()"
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

      <ng-template #routeTpl let-row>
        <div class="schedule-cell">
          <span class="schedule-primary">{{ row.routeCode }}</span>
          <span class="schedule-meta">{{ row.routeName }}</span>
        </div>
      </ng-template>

      <ng-template #departureTpl let-row>
        <div class="schedule-cell">
          <span class="schedule-primary">{{ row.departureTimeLocal }}</span>
          <span class="schedule-meta">Est. arrival {{ row.arrivalTimeEstimateLocal }}</span>
        </div>
      </ng-template>

      <ng-template #capacityTpl let-row>
        <div class="schedule-cell">
          <span class="schedule-primary">{{ row.nominalSeatCapacity }} nominal seats</span>
          <span class="schedule-meta">Live booking: Contract pending</span>
        </div>
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect details for ' + row.scheduleId"
          (click)="openSchedule(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-shuttle-detail-drawer
      [status]="drawerStatus()"
      [detail]="drawerDetail()"
      [errorMessage]="drawerErrorMessage()"
      fallbackTitle="Schedule Details"
      closeAriaLabel="Close schedule details"
      (closed)="closeDrawer()"
      (retry)="retryDrawer()"
    />
  `
})
export class ShuttleSchedulesPageComponent implements OnInit, OnDestroy {
  private readonly shuttleService = inject(StaffShuttleOperationsService);
  private readonly modalState = inject(ModalStateService);
  private readonly injector = inject(Injector);

  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private activeScheduleId: string | null = null;

  readonly statusTabs: readonly StatusTabOption[] = [
    { value: 'all', label: 'All' },
    { value: 'Boarding', label: 'Boarding' },
    { value: 'On Time', label: 'On Time' },
    { value: 'Delayed', label: 'Delayed' },
    { value: 'Completed', label: 'Completed' }
  ];

  readonly pageItems = signal<readonly ShuttleSchedule[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<ShuttlePreviewState>('live');

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly routeFilter = signal('all');
  readonly dayTypeFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<ShuttleDrawerStatus>('closed');
  readonly selectedSchedule = signal<ShuttleSchedule | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly columns: readonly TableColumn<ShuttleSchedule>[] = [
    { key: 'scheduleId', header: 'Schedule ID', sortable: true, emphasize: true },
    { key: 'routeCode', header: 'Route', sortable: true },
    { key: 'departureTimeLocal', header: 'Departure', sortable: true },
    { key: 'terminalBay', header: 'Terminal Bay', sortable: true },
    { key: 'plannedVehicleRef', header: 'Planned Vehicle', sortable: true },
    { key: 'nominalSeatCapacity', header: 'Nominal Capacity', sortable: true, align: 'end' },
    { key: 'status', header: 'Status', sortable: true },
    { key: 'dataOrigin', header: 'Details', align: 'end' }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'routeCode',
      label: 'Filter by shuttle route',
      value: this.routeFilter(),
      options: [
        { label: 'All routes', value: 'all' },
        ...SYNTHETIC_SHUTTLE_ROUTES.map((route) => ({
          label: route.routeCode,
          value: route.routeCode
        }))
      ]
    },
    {
      id: 'serviceDayType',
      label: 'Filter by service cadence',
      value: this.dayTypeFilter(),
      options: [
        { label: 'All cadences', value: 'all' },
        { label: 'Daily', value: 'Daily' },
        { label: 'Peak', value: 'Peak' },
        { label: 'Off-Peak', value: 'Off-Peak' }
      ]
    },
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
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.routeFilter() !== 'all' ||
      this.dayTypeFilter() !== 'all'
  );

  readonly activeOnPage = computed(
    () =>
      this.pageItems().filter(
        (item) => item.status === 'On Time' || item.status === 'Boarding'
      ).length
  );

  readonly delayedOnPage = computed(
    () => this.pageItems().filter((item) => item.status === 'Delayed').length
  );

  readonly viewState = computed(() =>
    resolveShuttleViewState({
      previewState: this.previewState(),
      loading: this.loading(),
      errorMessage: this.errorMessage(),
      forbiddenMessage: this.forbiddenMessage(),
      rows: this.pageItems(),
      previewErrorMessage:
        'Simulated shuttle schedules error. Retry once the approved shuttle operations contract is connected.',
      previewForbiddenMessage:
        'WordPress manage_airport_staff and an approved shuttle operations read capability are required to inspect shuttle schedules.'
    })
  );

  readonly drawerDetail = computed<ShuttleDrawerDetail | null>(() => {
    const schedule = this.selectedSchedule();
    if (!schedule) return null;
    return {
      eyebrow: `Schedule ${schedule.scheduleId} · ${schedule.routeCode}`,
      title: `${schedule.departureTimeLocal} · ${schedule.routeName}`,
      subtitle: `${schedule.terminalBay} · ${schedule.timezoneLabel}`,
      badges: [
        { label: schedule.status, tone: this.statusTone(schedule.status), showDot: true },
        { label: schedule.serviceDayType, tone: 'info' },
        { label: 'Live Capacity: Contract Pending', tone: 'warning' },
        { label: 'Synthetic Data · Read-Only', tone: 'neutral' }
      ],
      sectionTitle: 'Departure Reference Metadata',
      fields: [
        { label: 'Schedule ID', value: schedule.scheduleId },
        { label: 'Route Corridor', value: `${schedule.routeCode} (${schedule.routeName})` },
        { label: 'Scheduled Departure', value: schedule.departureTimeLocal },
        { label: 'Estimated Arrival', value: schedule.arrivalTimeEstimateLocal },
        { label: 'Terminal Bay', value: schedule.terminalBay },
        { label: 'Planned Vehicle Reference', value: `${schedule.plannedVehicleRef} (${schedule.plannedVehicleClass})` },
        { label: 'Nominal Vehicle Seats', value: `${schedule.nominalSeatCapacity} seats (static reference)` },
        { label: 'Booking / Seat Holds', value: 'Not connected — pending booking contract' }
      ],
      notesTitle: 'Operational Reference Notes',
      notesBody: schedule.operationalNotes,
      boundaryNotice:
        'Read-only synthetic schedule record: no live booking counts, seat holds, schedule edits, vehicle reassignments, or cancellations are performed in this phase.'
    };
  });

  ngOnInit(): void {
    void this.reloadSchedules();
  }

  ngOnDestroy(): void {
    this.modalState.setPageModalOpen(false);
  }

  async reloadSchedules(): Promise<void> {
    const reqId = ++this.listRequestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.shuttleService.loadSchedulesPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        status: this.statusFilter(),
        routeCode: this.routeFilter(),
        serviceDayType: this.dayTypeFilter(),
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
        this.errorMessage.set('Unexpected error loading shuttle schedules.');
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
    void this.reloadSchedules();
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadSchedules();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'status') this.statusFilter.set(change.value);
    if (change.id === 'routeCode') this.routeFilter.set(change.value);
    if (change.id === 'serviceDayType') this.dayTypeFilter.set(change.value);
    this.currentPage.set(1);
    void this.reloadSchedules();
  }

  onSortChange(sort: SortState): void {
    this.sort.set(sort);
    void this.reloadSchedules();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadSchedules();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadSchedules();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.routeFilter.set('all');
    this.dayTypeFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadSchedules();
  }

  openSchedule(schedule: ShuttleSchedule, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.activeScheduleId = schedule.scheduleId;
    this.selectedSchedule.set(schedule);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.modalState.setPageModalOpen(true);
  }

  async retryDrawer(): Promise<void> {
    if (!this.activeScheduleId) return;
    this.drawerStatus.set('loading');
    this.drawerErrorMessage.set('');
    try {
      const schedule = await this.shuttleService.loadScheduleById(this.activeScheduleId);
      this.selectedSchedule.set(schedule);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      this.selectedSchedule.set(null);
      if (error instanceof ShuttleNotFoundError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('not-found');
      } else if (error instanceof ShuttlePermissionError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('forbidden');
      } else {
        this.drawerErrorMessage.set(
          error instanceof Error ? error.message : 'Unable to load schedule details.'
        );
        this.drawerStatus.set('error');
      }
    }
  }

  closeDrawer(): void {
    this.activeScheduleId = null;
    this.selectedSchedule.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('closed');
    this.modalState.setPageModalOpen(false);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  statusTone(status: ShuttleDispatchStatus): BadgeTone {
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
