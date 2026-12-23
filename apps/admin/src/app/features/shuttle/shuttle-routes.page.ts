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
  type ShuttleRoute,
  type ShuttleRouteStatus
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
  selector: 'admin-shuttle-routes-page',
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
    .route-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .route-title {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .route-meta {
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
        heading="Shuttle Routes"
        subtitle="Read-only airport-to-city shuttle corridors, bays, and headway references. Live pricing and booking remain pending backend contracts."
        mockBadge="Synthetic Data · Read-Only"
      >
        <label class="sr-only" for="shuttle-routes-state-preview">Shuttle routes state preview</label>
        <select
          id="shuttle-routes-state-preview"
          class="state-preview-select"
          aria-label="Shuttle routes state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadRoutes()">
          Refresh Routes
        </button>
      </admin-page-header>

      <section class="summary-strip" aria-label="Shuttle routes summary">
        <article class="summary-tile">
          <span class="summary-label">Matching Corridors</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Operational (Page)</span>
          <span class="summary-value">{{ operationalOnPage() }}</span>
          <span class="summary-hint">Active synthetic corridors</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Scheduled (Page)</span>
          <span class="summary-value">{{ scheduledOnPage() }}</span>
          <span class="summary-hint">Planned seasonal or timed routes</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Booking Engine</span>
          <span class="summary-value">Pending</span>
          <span class="summary-hint">No live fare or capacity claims</span>
        </article>
      </section>

      <div class="status-tabs" role="tablist" aria-label="Filter shuttle routes by status">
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
        inputId="shuttle-routes-search"
        ariaLabel="Search and filter shuttle routes"
        searchPlaceholder="Search by route code, corridor, bay, or destination"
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
        [rows]="viewState().rows"
        trackByField="routeCode"
        [sort]="sort()"
        [loading]="viewState().loading"
        loadingMessage="Loading airport shuttle routes..."
        [forbiddenMessage]="viewState().forbiddenMessage"
        forbiddenActionLabel="Re-verify shuttle access"
        [errorMessage]="viewState().errorMessage"
        emptyTitle="No matching shuttle routes"
        emptyDescription="Reset search or status filters to inspect all synthetic shuttle corridors."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          routeName: routeNameTpl,
          corridorType: corridorTypeTpl,
          estimatedDurationMinutes: durationTpl,
          status: statusTpl,
          dataOrigin: actionTpl
        }"
        (sortChange)="onSortChange($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadRoutes()"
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

      <ng-template #routeNameTpl let-row>
        <div class="route-cell">
          <span class="route-title">{{ row.routeName }}</span>
          <span class="route-meta">{{ row.serviceWindow }} · Every {{ row.headwayMinutes }} min</span>
        </div>
      </ng-template>

      <ng-template #corridorTypeTpl let-row>
        <admin-status-badge [label]="row.corridorType" tone="neutral" />
      </ng-template>

      <ng-template #durationTpl let-row>
        {{ row.estimatedDurationMinutes }} min ({{ row.distanceKm }} km)
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect details for ' + row.routeCode"
          (click)="openRoute(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-shuttle-detail-drawer
      [status]="drawerStatus()"
      [detail]="drawerDetail()"
      [errorMessage]="drawerErrorMessage()"
      fallbackTitle="Route Details"
      closeAriaLabel="Close route details"
      (closed)="closeDrawer()"
      (retry)="retryDrawer()"
    />
  `
})
export class ShuttleRoutesPageComponent implements OnInit, OnDestroy {
  private readonly shuttleService = inject(StaffShuttleOperationsService);
  private readonly modalState = inject(ModalStateService);
  private readonly injector = inject(Injector);

  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private activeRouteCode: string | null = null;

  readonly statusTabs: readonly StatusTabOption[] = [
    { value: 'all', label: 'All' },
    { value: 'Operational', label: 'Operational' },
    { value: 'Scheduled', label: 'Scheduled' },
    { value: 'Maintenance', label: 'Maintenance' }
  ];

  readonly pageItems = signal<readonly ShuttleRoute[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<ShuttlePreviewState>('live');

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly corridorFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<ShuttleDrawerStatus>('closed');
  readonly selectedRoute = signal<ShuttleRoute | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly columns: readonly TableColumn<ShuttleRoute>[] = [
    { key: 'routeCode', header: 'Route Code', sortable: true, emphasize: true },
    { key: 'routeName', header: 'Corridor', sortable: true },
    { key: 'corridorType', header: 'Type', sortable: true },
    { key: 'originBay', header: 'Origin Bay', sortable: true },
    { key: 'destinationHub', header: 'Destination', sortable: true },
    { key: 'estimatedDurationMinutes', header: 'Est. Duration', sortable: true, align: 'end' },
    { key: 'status', header: 'Status', sortable: true },
    { key: 'dataOrigin', header: 'Details', align: 'end' }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'corridorType',
      label: 'Filter by corridor type',
      value: this.corridorFilter(),
      options: [
        { label: 'All corridor types', value: 'all' },
        { label: 'Express', value: 'Express' },
        { label: 'City Link', value: 'City Link' },
        { label: 'Cultural', value: 'Cultural' },
        { label: 'Business', value: 'Business' },
        { label: 'Event', value: 'Event' }
      ]
    },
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
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.corridorFilter() !== 'all'
  );

  readonly operationalOnPage = computed(
    () => this.pageItems().filter((item) => item.status === 'Operational').length
  );

  readonly scheduledOnPage = computed(
    () => this.pageItems().filter((item) => item.status === 'Scheduled').length
  );

  readonly viewState = computed(() =>
    resolveShuttleViewState({
      previewState: this.previewState(),
      loading: this.loading(),
      errorMessage: this.errorMessage(),
      forbiddenMessage: this.forbiddenMessage(),
      rows: this.pageItems(),
      previewErrorMessage:
        'Simulated shuttle routes error. Retry once the approved shuttle operations contract is connected.',
      previewForbiddenMessage:
        'WordPress manage_airport_staff and an approved shuttle operations read capability are required to inspect shuttle routes.'
    })
  );

  readonly drawerDetail = computed<ShuttleDrawerDetail | null>(() => {
    const route = this.selectedRoute();
    if (!route) return null;
    return {
      eyebrow: `Route ${route.routeCode} · ${route.originTerminal}`,
      title: route.routeName,
      subtitle: `${route.originBay} → ${route.destinationHub}`,
      badges: [
        { label: route.status, tone: this.statusTone(route.status), showDot: true },
        { label: route.corridorType, tone: 'info' },
        { label: 'Synthetic Data · Read-Only', tone: 'neutral' }
      ],
      sectionTitle: 'Corridor Reference Metadata',
      fields: [
        { label: 'Route Code', value: route.routeCode },
        { label: 'Origin Bay', value: `${route.originTerminal} · ${route.originBay}` },
        { label: 'Destination Hub', value: route.destinationHub },
        { label: 'Estimated Duration', value: `${route.estimatedDurationMinutes} min (${route.distanceKm} km)` },
        { label: 'Service Window', value: route.serviceWindow },
        { label: 'Reference Headway', value: `Every ${route.headwayMinutes} min` }
      ],
      listTitle: 'Intermediate Stops',
      listItems: route.intermediateStops,
      notesTitle: 'Accessibility & Boarding Notes',
      notesBody: route.accessibilityNotes,
      boundaryNotice:
        'Read-only synthetic corridor record: route edits, live fare calculation, and passenger booking capacity are intentionally disabled until backend contracts are approved.'
    };
  });

  ngOnInit(): void {
    void this.reloadRoutes();
  }

  ngOnDestroy(): void {
    this.modalState.setPageModalOpen(false);
  }

  async reloadRoutes(): Promise<void> {
    const reqId = ++this.listRequestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.shuttleService.loadRoutesPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        status: this.statusFilter(),
        corridorType: this.corridorFilter(),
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
        this.errorMessage.set('Unexpected error loading shuttle routes.');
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
    void this.reloadRoutes();
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadRoutes();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'status') this.statusFilter.set(change.value);
    if (change.id === 'corridorType') this.corridorFilter.set(change.value);
    this.currentPage.set(1);
    void this.reloadRoutes();
  }

  onSortChange(sort: SortState): void {
    this.sort.set(sort);
    void this.reloadRoutes();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadRoutes();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadRoutes();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.corridorFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadRoutes();
  }

  openRoute(route: ShuttleRoute, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.activeRouteCode = route.routeCode;
    this.selectedRoute.set(route);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.modalState.setPageModalOpen(true);
  }

  async retryDrawer(): Promise<void> {
    if (!this.activeRouteCode) return;
    this.drawerStatus.set('loading');
    this.drawerErrorMessage.set('');
    try {
      const route = await this.shuttleService.loadRouteByCode(this.activeRouteCode);
      this.selectedRoute.set(route);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      this.selectedRoute.set(null);
      if (error instanceof ShuttleNotFoundError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('not-found');
      } else if (error instanceof ShuttlePermissionError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('forbidden');
      } else {
        this.drawerErrorMessage.set(error instanceof Error ? error.message : 'Unable to load route details.');
        this.drawerStatus.set('error');
      }
    }
  }

  closeDrawer(): void {
    this.activeRouteCode = null;
    this.selectedRoute.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('closed');
    this.modalState.setPageModalOpen(false);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  statusTone(status: ShuttleRouteStatus): BadgeTone {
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
