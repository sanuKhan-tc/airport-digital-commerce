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
  FulfillmentFetchError,
  FulfillmentNotFoundError,
  FulfillmentPermissionError,
  FulfillmentUnavailableError,
  countFulfillmentUnits,
  formatFulfillmentDate,
  formatProposedFulfillmentLabel,
  formatWooOrderStatusLabel,
  type FulfillmentWorkItem
} from '../../core/fulfillment.adapter';
import { StaffFulfillmentService } from '../../core/staff-fulfillment.service';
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
import {
  FulfillmentDetailDrawerComponent,
  type FulfillmentDrawerStatus
} from './fulfillment-detail-drawer.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

interface QueueTab {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'admin-fulfillment-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    FulfillmentDetailDrawerComponent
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
    .cell-stack {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .cell-primary {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .cell-secondary {
      font-size: 0.75rem;
      color: var(--admin-muted);
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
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
        heading="Category Fulfillment Preview"
        subtitle="Read-only synthetic category work queues. WooCommerce order status is displayed separately from proposed airport fulfillment states."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="fulfillment-state-preview">Fulfillment view state preview</label>
        <select
          id="fulfillment-state-preview"
          class="state-preview-select"
          aria-label="Fulfillment state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadQueues()">
          Refresh Queues
        </button>
      </admin-page-header>

      <section class="summary-strip" aria-label="Category fulfillment queue summary">
        <article class="summary-tile">
          <span class="summary-label">Total Queue Items</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Showing on Page</span>
          <span class="summary-value">{{ sortedRows().length }}</span>
          <span class="summary-hint">Read-only category slice</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Active Work (Page)</span>
          <span class="summary-value">{{ activeWorkOnPage() }}</span>
          <span class="summary-hint">Queued, picking, or dispatched</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Ready / Handed Over</span>
          <span class="summary-value">{{ completedHandoffOnPage() }}</span>
          <span class="summary-hint">Proposed fulfillment states</span>
        </article>
      </section>

      <div class="status-tabs" role="tablist" aria-label="Filter by category fulfillment queue">
        @for (tab of queueTabs; track tab.value) {
          <button
            type="button"
            role="tab"
            class="status-tab"
            [attr.aria-selected]="categoryFilter() === tab.value"
            (click)="selectQueue(tab.value)"
          >
            <span>{{ tab.label }}</span>
          </button>
        }
      </div>

      <admin-search-filter-bar
        inputId="fulfillment-search"
        ariaLabel="Search and filter category fulfillment queues"
        searchPlaceholder="Search queue ref, order number, SKU, owner, or bay"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Category fulfillment work queues"
        [columns]="columns"
        [rows]="effectiveRows()"
        trackByField="id"
        [sort]="sort()"
        [loading]="effectiveLoading()"
        loadingMessage="Loading category fulfillment queues..."
        [forbiddenMessage]="effectiveForbiddenMessage()"
        forbiddenActionLabel="Re-verify access"
        [errorMessage]="effectiveErrorMessage()"
        emptyTitle="No matching fulfillment items"
        emptyDescription="No fulfillment queue items match the selected category queue, status filters, or search query."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          queueRef: queueRefTpl,
          operationalOwner: ownerTpl,
          wooOrderStatus: wooStatusTpl,
          proposedFulfillmentState: proposedStateTpl,
          lineItems: itemsTpl,
          id: actionTpl
        }"
        (sortChange)="sort.set($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadQueues()"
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

      <ng-template #queueRefTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary">{{ row.queueRef }}</span>
          <span class="cell-secondary">{{ row.orderNumber }} · {{ formatDate(row.createdAt) }}</span>
        </div>
      </ng-template>

      <ng-template #ownerTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary">{{ row.operationalOwner }}</span>
          <span class="cell-secondary mono">{{ row.pickupLocationId }}</span>
        </div>
      </ng-template>

      <ng-template #wooStatusTpl let-row>
        <admin-status-badge
          [label]="wooLabel(row.wooOrderStatus)"
          [tone]="wooTone(row.wooOrderStatus)"
        />
      </ng-template>

      <ng-template #proposedStateTpl let-row>
        <admin-status-badge
          [label]="proposedLabel(row.proposedFulfillmentState)"
          [tone]="proposedTone(row.proposedFulfillmentState)"
          [showDot]="true"
        />
      </ng-template>

      <ng-template #itemsTpl let-row>
        <admin-status-badge
          [label]="totalUnits(row) + (totalUnits(row) === 1 ? ' unit' : ' units')"
          tone="neutral"
        />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect fulfillment item ' + row.queueRef"
          (click)="openItem(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-fulfillment-detail-drawer
      [status]="drawerStatus()"
      [item]="selectedItem()"
      [errorMessage]="drawerErrorMessage()"
      [sourceLabel]="sourceBadgeLabel()"
      (closed)="closeItem()"
      (retry)="retryDrawer()"
    />
  `
})
export class FulfillmentPageComponent implements OnInit, OnDestroy {
  private readonly fulfillmentService = inject(StaffFulfillmentService);
  private readonly modalState = inject(ModalStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private detailRequestCounter = 0;
  private activeDetailItemId: number | null = null;

  readonly queueTabs: readonly QueueTab[] = [
    { value: 'all', label: 'All Queues' },
    { value: 'duty-free', label: 'Duty Free Retail' },
    { value: 'travel-retail', label: 'Travel Retail' },
    { value: 'airport-shuttle', label: 'Airport Shuttle' }
  ];

  readonly pageItems = signal<readonly FulfillmentWorkItem[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly categoryFilter = signal('all');
  readonly wooStatusFilter = signal('all');
  readonly proposedStateFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });

  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<FulfillmentDrawerStatus>('closed');
  readonly selectedItem = signal<FulfillmentWorkItem | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly formatDate = formatFulfillmentDate;
  readonly wooLabel = formatWooOrderStatusLabel;
  readonly proposedLabel = formatProposedFulfillmentLabel;
  readonly totalUnits = countFulfillmentUnits;

  readonly columns: readonly TableColumn<FulfillmentWorkItem>[] = [
    { key: 'queueRef', header: 'Queue / Order', sortable: true, emphasize: true },
    { key: 'categoryLabel', header: 'Category Queue', sortable: true },
    { key: 'operationalOwner', header: 'Owner & Bay', sortable: true },
    { key: 'wooOrderStatus', header: 'Woo Order Status', sortable: true },
    { key: 'proposedFulfillmentState', header: 'Proposed Fulfillment', sortable: true },
    { key: 'lineItems', header: 'Units' },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Synthetic Preview · Unapproved API'
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'wooStatus',
      label: 'Filter by WooCommerce order status',
      value: this.wooStatusFilter(),
      options: [
        { label: 'All Woo order statuses', value: 'all' },
        { label: 'Pending', value: 'pending' },
        { label: 'Processing', value: 'processing' },
        { label: 'On Hold', value: 'on-hold' },
        { label: 'Completed', value: 'completed' }
      ]
    },
    {
      id: 'proposedState',
      label: 'Filter by proposed fulfillment state',
      value: this.proposedStateFilter(),
      options: [
        { label: 'All proposed states', value: 'all' },
        { label: 'Queued', value: 'queued' },
        { label: 'Picking', value: 'picking' },
        { label: 'Ready for Pickup', value: 'ready_for_pickup' },
        { label: 'Dispatched', value: 'dispatched' },
        { label: 'Handed Over', value: 'handed_over' },
        { label: 'Exception', value: 'exception' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.categoryFilter() !== 'all' ||
      this.wooStatusFilter() !== 'all' ||
      this.proposedStateFilter() !== 'all'
  );

  readonly sortedRows = computed(() => sortItems(this.pageItems(), this.sort()));

  readonly activeWorkOnPage = computed(
    () =>
      this.sortedRows().filter((item) =>
        ['queued', 'picking', 'dispatched'].includes(item.proposedFulfillmentState.toLowerCase())
      ).length
  );

  readonly completedHandoffOnPage = computed(
    () =>
      this.sortedRows().filter((item) =>
        ['ready_for_pickup', 'handed_over'].includes(item.proposedFulfillmentState.toLowerCase())
      ).length
  );

  readonly effectiveLoading = computed(() => this.previewState() === 'loading' || this.loading());

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'Category fulfillment queues require approved operations contracts and backend authorization.';
    }
    return this.forbiddenMessage();
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Simulated fulfillment REST error. Retry once the approved backend contract is reachable.';
    }
    return this.errorMessage();
  });

  readonly effectiveRows = computed<readonly FulfillmentWorkItem[]>(() => {
    if (this.previewState() === 'empty') {
      return [];
    }
    return this.sortedRows();
  });

  ngOnInit(): void {
    void this.reloadQueues();

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const rawId = params.get('id');
      if (!rawId) {
        this.activeDetailItemId = null;
        this.selectedItem.set(null);
        this.drawerErrorMessage.set('');
        this.drawerStatus.set('closed');
        this.modalState.setPageModalOpen(false);
        return;
      }

      const parsedId = Number(rawId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        void this.loadItemDetail(parsedId);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeParamSub?.unsubscribe();
    this.modalState.setPageModalOpen(false);
  }

  async reloadQueues(): Promise<void> {
    const reqId = ++this.listRequestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.fulfillmentService.loadFulfillmentPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        categoryQueue: this.categoryFilter(),
        wooOrderStatus: this.wooStatusFilter(),
        proposedFulfillmentState: this.proposedStateFilter()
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

      if (error instanceof FulfillmentPermissionError || error instanceof FulfillmentUnavailableError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof FulfillmentFetchError || error instanceof FulfillmentNotFoundError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading category fulfillment queues.');
      }
    } finally {
      if (reqId === this.listRequestCounter) {
        this.loading.set(false);
      }
    }
  }

  private async loadItemDetail(itemId: number): Promise<void> {
    const reqId = ++this.detailRequestCounter;
    this.activeDetailItemId = itemId;
    this.modalState.setPageModalOpen(true);

    const existing = this.pageItems().find((item) => item.id === itemId);
    if (existing) {
      this.selectedItem.set(existing);
      this.drawerErrorMessage.set('');
      this.drawerStatus.set('ready');
      return;
    }

    this.selectedItem.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('loading');

    try {
      const detail = await this.fulfillmentService.loadWorkItemById(itemId);
      if (reqId !== this.detailRequestCounter) return;
      this.selectedItem.set(detail);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      if (reqId !== this.detailRequestCounter) return;
      this.selectedItem.set(null);
      if (error instanceof FulfillmentNotFoundError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('not-found');
      } else if (
        error instanceof FulfillmentPermissionError ||
        error instanceof FulfillmentUnavailableError
      ) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('forbidden');
      } else if (error instanceof FulfillmentFetchError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('error');
      } else {
        this.drawerErrorMessage.set('Unexpected error loading fulfillment details.');
        this.drawerStatus.set('error');
      }
    }
  }

  retryDrawer(): void {
    if (this.activeDetailItemId !== null) {
      void this.loadItemDetail(this.activeDetailItemId);
    }
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(next);
  }

  selectQueue(queue: string): void {
    this.categoryFilter.set(queue);
    this.currentPage.set(1);
    void this.reloadQueues();
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadQueues();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'wooStatus') {
      this.wooStatusFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadQueues();
    } else if (change.id === 'proposedState') {
      this.proposedStateFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadQueues();
    }
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadQueues();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadQueues();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.categoryFilter.set('all');
    this.wooStatusFilter.set('all');
    this.proposedStateFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadQueues();
  }

  openItem(item: FulfillmentWorkItem, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.activeDetailItemId = item.id;
    this.selectedItem.set(item);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.modalState.setPageModalOpen(true);
    void this.router.navigate(['/fulfillment', item.id]);
  }

  closeItem(): void {
    this.activeDetailItemId = null;
    this.selectedItem.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('closed');
    this.modalState.setPageModalOpen(false);
    void this.router.navigate(['/fulfillment']);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  wooTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'success';
      case 'pending':
      case 'on-hold':
        return 'warning';
      case 'processing':
        return 'info';
      case 'cancelled':
      case 'failed':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  proposedTone(state: string): BadgeTone {
    switch (state.toLowerCase()) {
      case 'handed_over':
      case 'ready_for_pickup':
        return 'success';
      case 'picking':
      case 'dispatched':
        return 'info';
      case 'queued':
        return 'warning';
      case 'exception':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
