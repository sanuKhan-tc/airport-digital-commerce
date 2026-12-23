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
  PromotionsFetchError,
  PromotionsNotFoundError,
  PromotionsPermissionError,
  PromotionsUnavailableError,
  formatPromotionDate,
  formatPromotionStatusLabel,
  formatPromotionTypeLabel,
  formatRedemptionUsage,
  type PromotionDateWindow,
  type StaffPromotion
} from '../../core/promotions.adapter';
import { StaffPromotionsService } from '../../core/staff-promotions.service';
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
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  PromotionDetailDrawerComponent,
  type PromotionDrawerStatus
} from './promotion-detail-drawer.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

interface PromotionStatusTab {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'admin-promotions-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    IconComponent,
    PromotionDetailDrawerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .governance-banner {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-primary-soft);
      color: var(--admin-primary);
      font-size: 0.8125rem;
      line-height: 1.45;
    }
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
    .date-filter-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      background: var(--admin-surface);
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-md);
    }
    .date-group {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--admin-muted);
    }
    .date-input {
      height: 2rem;
      padding-inline: 0.625rem;
      border: 1px solid var(--admin-border-strong);
      border-radius: var(--radius-sm);
      background: var(--admin-surface);
      color: var(--admin-ink);
      font-size: 0.8125rem;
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
        heading="Promotions Management Preview"
        subtitle="Read-only synthetic promotions and coupon catalog. Coupon creation, live cart discounts, and permission mutations are disabled."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="promotions-state-preview">Promotions view state preview</label>
        <select
          id="promotions-state-preview"
          class="state-preview-select"
          aria-label="Promotions state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadPromotions()">
          Refresh Promotions
        </button>
      </admin-page-header>

      <div class="governance-banner" role="note">
        <admin-icon name="shield" [size]="18" />
        <span>
          <strong>Synthetic &amp; Read-Only Preview:</strong> All coupon codes and redemption figures are synthetic placeholders and are never applied to real carts. WordPress sessions fail closed until the promotions backend contract and staff capabilities are approved.
        </span>
      </div>

      @if (!effectiveForbiddenMessage()) {
        <section class="summary-strip" aria-label="Synthetic promotions summary">
          <article class="summary-tile">
            <span class="summary-label">Matching Promotions</span>
            <span class="summary-value">{{ totalItems() }}</span>
            <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }} · Synthetic</span>
          </article>
          <article class="summary-tile">
            <span class="summary-label">Active Campaigns (Page)</span>
            <span class="summary-value">{{ activeCountOnPage() }}</span>
            <span class="summary-hint">Status = active</span>
          </article>
          <article class="summary-tile">
            <span class="summary-label">Scheduled / Paused (Page)</span>
            <span class="summary-value">{{ plannedOrPausedOnPage() }}</span>
            <span class="summary-hint">Upcoming or paused preview</span>
          </article>
          <article class="summary-tile">
            <span class="summary-label">Synthetic Redemptions (Page)</span>
            <span class="summary-value">{{ redemptionsOnPage() }}</span>
            <span class="summary-hint">Non-authoritative preview totals</span>
          </article>
        </section>
      }

      <div class="status-tabs" role="tablist" aria-label="Filter by promotion status">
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
        inputId="promotions-search"
        ariaLabel="Search and filter synthetic promotions"
        searchPlaceholder="Search coupon code, campaign name, channel, or discount"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <div class="date-filter-row" role="group" aria-label="Filter promotions by UTC schedule overlap">
        <label class="date-group" for="promo-date-from">
          <span>Active From (UTC)</span>
          <input
            id="promo-date-from"
            type="date"
            class="date-input"
            [value]="dateFrom()"
            (change)="onDateFromChange($event)"
          />
        </label>
        <label class="date-group" for="promo-date-to">
          <span>Active To (UTC)</span>
          <input
            id="promo-date-to"
            type="date"
            class="date-input"
            [value]="dateTo()"
            (change)="onDateToChange($event)"
          />
        </label>
        @if (dateFrom() || dateTo()) {
          <button type="button" class="btn btn-secondary btn-sm" (click)="clearCustomDates()">
            Clear Dates
          </button>
        }
      </div>

      <admin-data-table
        caption="Synthetic airport promotions and coupons"
        [columns]="columns"
        [rows]="effectiveRows()"
        trackByField="id"
        [sort]="sort()"
        [loading]="effectiveLoading()"
        loadingMessage="Loading promotions preview..."
        [forbiddenMessage]="effectiveForbiddenMessage()"
        forbiddenActionLabel="Re-verify access"
        [errorMessage]="effectiveErrorMessage()"
        emptyTitle="No matching promotions"
        emptyDescription="No synthetic promotions match the selected status, channel, date range, or search query."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          code: codeTpl,
          discountLabel: discountTpl,
          startsAt: scheduleTpl,
          redemptionCount: usageTpl,
          status: statusTpl,
          id: actionTpl
        }"
        (sortChange)="sort.set($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadPromotions()"
      >
        <admin-pagination
          table-footer
          [currentPage]="currentPage()"
          [totalPages]="totalPages()"
          [totalItems]="totalItems()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[6, 12, 20]"
          (pageChange)="onPageChange($event)"
          (pageSizeChange)="onPageSizeChange($event)"
        />
      </admin-data-table>

      <ng-template #codeTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary mono">{{ row.code }}</span>
          <span class="cell-secondary">{{ row.name }}</span>
        </div>
      </ng-template>

      <ng-template #discountTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary">{{ row.discountLabel }}</span>
          <span class="cell-secondary">{{ typeLabel(row.promotionType) }} · {{ row.channelScope }}</span>
        </div>
      </ng-template>

      <ng-template #scheduleTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary">{{ formatDate(row.startsAt) }}</span>
          <span class="cell-secondary">Ends: {{ formatDate(row.endsAt) }}</span>
        </div>
      </ng-template>

      <ng-template #usageTpl let-row>
        <span class="cell-primary">{{ formatUsage(row.redemptionCount, row.redemptionLimit) }}</span>
      </ng-template>

      <ng-template #statusTpl let-row>
        <admin-status-badge
          [label]="statusLabel(row.status)"
          [tone]="statusTone(row.status)"
          [showDot]="true"
        />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect promotion ' + row.code"
          (click)="openPromotion(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-promotion-detail-drawer
      [status]="drawerStatus()"
      [promotion]="selectedPromotion()"
      [errorMessage]="drawerErrorMessage()"
      [sourceLabel]="sourceBadgeLabel()"
      (closed)="closePromotion()"
      (retry)="retryDrawer()"
    />
  `
})
export class PromotionsPageComponent implements OnInit, OnDestroy {
  private readonly promotionsService = inject(StaffPromotionsService);
  private readonly modalState = inject(ModalStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private detailRequestCounter = 0;
  private activeDetailId: number | null = null;

  readonly statusTabs: readonly PromotionStatusTab[] = [
    { value: 'all', label: 'All Promotions' },
    { value: 'active', label: 'Active' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'paused', label: 'Paused' },
    { value: 'expired', label: 'Expired' },
    { value: 'draft', label: 'Draft' }
  ];

  readonly pageItems = signal<readonly StaffPromotion[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly channelScopeFilter = signal('all');
  readonly dateWindowFilter = signal<PromotionDateWindow>('all');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly sort = signal<SortState>({ column: null, direction: null });

  readonly currentPage = signal(1);
  readonly pageSize = signal(6);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<PromotionDrawerStatus>('closed');
  readonly selectedPromotion = signal<StaffPromotion | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly formatDate = formatPromotionDate;
  readonly formatUsage = formatRedemptionUsage;
  readonly statusLabel = formatPromotionStatusLabel;
  readonly typeLabel = formatPromotionTypeLabel;

  readonly columns: readonly TableColumn<StaffPromotion>[] = [
    { key: 'code', header: 'Coupon / Campaign', sortable: true, emphasize: true },
    { key: 'discountLabel', header: 'Offer / Scope', sortable: true },
    { key: 'startsAt', header: 'Schedule Window', sortable: true },
    { key: 'redemptionCount', header: 'Redemptions', sortable: true },
    { key: 'status', header: 'Status', sortable: true },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Synthetic Preview · Unapproved API'
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'dateWindow',
      label: 'Filter by schedule window',
      value: this.dateWindowFilter(),
      options: [
        { label: 'All schedule windows', value: 'all' },
        { label: 'Active window now', value: 'active_now' },
        { label: 'Upcoming schedule', value: 'upcoming' },
        { label: 'Expired window', value: 'expired_window' }
      ]
    },
    {
      id: 'channelScope',
      label: 'Filter by channel scope',
      value: this.channelScopeFilter(),
      options: [
        { label: 'All channel scopes', value: 'all' },
        { label: 'Duty Free', value: 'Duty Free' },
        { label: 'Travel Retail', value: 'Travel Retail' },
        { label: 'Airport Shuttle', value: 'Airport Shuttle' },
        { label: 'Mixed Cart (Preview)', value: 'Mixed Cart (Preview)' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.channelScopeFilter() !== 'all' ||
      this.dateWindowFilter() !== 'all' ||
      this.dateFrom().length > 0 ||
      this.dateTo().length > 0
  );

  readonly sortedRows = computed(() => sortItems(this.pageItems(), this.sort()));

  readonly effectiveLoading = computed(() =>
    this.previewState() === 'loading' ? true : this.previewState() === 'live' && this.loading()
  );

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'Promotions management requires approved backend contracts and staff permissions.';
    }
    return this.previewState() === 'live' ? this.forbiddenMessage() : '';
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Unable to reach the promotions endpoint. Retry or verify your staff session.';
    }
    return this.previewState() === 'live' ? this.errorMessage() : '';
  });

  readonly effectiveRows = computed<readonly StaffPromotion[]>(() => {
    if (this.previewState() !== 'live') {
      return [];
    }
    if (this.forbiddenMessage() || this.errorMessage()) {
      return [];
    }
    return this.sortedRows();
  });

  readonly activeCountOnPage = computed(
    () => this.effectiveRows().filter((item) => item.status === 'active').length
  );

  readonly plannedOrPausedOnPage = computed(
    () =>
      this.effectiveRows().filter((item) => item.status === 'scheduled' || item.status === 'paused')
        .length
  );

  readonly redemptionsOnPage = computed(() =>
    this.effectiveRows().reduce((sum, item) => sum + item.redemptionCount, 0)
  );

  ngOnInit(): void {
    void this.loadPromotions();

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const idParam = params.get('id');
      if (!idParam) {
        this.closeDrawerStateOnly();
        return;
      }

      const parsedId = Number(idParam);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        this.openDrawerError('not-found', `Invalid promotion identifier "${idParam}".`);
        return;
      }

      void this.loadPromotionDetail(parsedId);
    });
  }

  ngOnDestroy(): void {
    this.routeParamSub?.unsubscribe();
    this.modalState.setPageModalOpen(false);
  }

  onPreviewStateChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(value);
  }

  selectStatus(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'dateWindow') {
      this.dateWindowFilter.set(change.value as PromotionDateWindow);
    } else if (change.id === 'channelScope') {
      this.channelScopeFilter.set(change.value);
    }
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  onDateFromChange(event: Event): void {
    this.dateFrom.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  onDateToChange(event: Event): void {
    this.dateTo.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  clearCustomDates(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  resetAll(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.channelScopeFilter.set('all');
    this.dateWindowFilter.set('all');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.sort.set({ column: null, direction: null });
    this.previewState.set('live');
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadPromotions();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.loadPromotions();
  }

  reloadPromotions(): void {
    this.previewState.set('live');
    void this.loadPromotions();
  }

  openPromotion(row: StaffPromotion, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.selectedPromotion.set(row);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.activeDetailId = row.id;
    this.modalState.setPageModalOpen(true);
    void this.router.navigate(['/promotions', row.id]);
  }

  closePromotion(): void {
    this.closeDrawerStateOnly();
    if (this.route.snapshot.paramMap.has('id')) {
      void this.router.navigate(['/promotions']);
    }
  }

  retryDrawer(): void {
    if (this.activeDetailId !== null) {
      void this.loadPromotionDetail(this.activeDetailId);
    }
  }

  statusTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'active':
        return 'success';
      case 'scheduled':
        return 'info';
      case 'paused':
        return 'warning';
      case 'expired':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  private closeDrawerStateOnly(): void {
    const wasOpen = this.drawerOpen();
    this.drawerStatus.set('closed');
    this.selectedPromotion.set(null);
    this.drawerErrorMessage.set('');
    this.activeDetailId = null;
    this.modalState.setPageModalOpen(false);

    if (wasOpen && this.lastTriggerElement) {
      const target = this.lastTriggerElement;
      this.lastTriggerElement = null;
      afterNextRender(
        () => {
          if (target.isConnected) {
            target.focus();
          }
        },
        { injector: this.injector }
      );
    }
  }

  private openDrawerError(status: 'not-found' | 'forbidden' | 'error', message: string): void {
    this.selectedPromotion.set(null);
    this.drawerErrorMessage.set(message);
    this.drawerStatus.set(status);
    this.modalState.setPageModalOpen(true);
  }

  private async loadPromotions(): Promise<void> {
    const requestId = ++this.listRequestCounter;
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const response = await this.promotionsService.loadPromotionsPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        status: this.statusFilter(),
        channelScope: this.channelScopeFilter(),
        dateWindow: this.dateWindowFilter(),
        dateFrom: this.dateFrom() || undefined,
        dateTo: this.dateTo() || undefined
      });

      if (requestId !== this.listRequestCounter) {
        return;
      }

      this.dataSource.set(response.source);
      this.pageItems.set(response.items);
      this.currentPage.set(response.page);
      this.totalItems.set(response.total);
      this.totalPages.set(response.totalPages);
    } catch (error: unknown) {
      if (requestId !== this.listRequestCounter) {
        return;
      }
      this.pageItems.set([]);
      this.totalItems.set(0);
      this.totalPages.set(1);

      if (error instanceof PromotionsUnavailableError || error instanceof PromotionsPermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof PromotionsFetchError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unable to load promotions preview.');
      }
    } finally {
      if (requestId === this.listRequestCounter) {
        this.loading.set(false);
      }
    }
  }

  private async loadPromotionDetail(promotionId: number): Promise<void> {
    this.activeDetailId = promotionId;
    const existing = this.selectedPromotion();
    if (existing && existing.id === promotionId && this.drawerStatus() === 'ready') {
      return;
    }

    const requestId = ++this.detailRequestCounter;
    this.drawerStatus.set('loading');
    this.drawerErrorMessage.set('');
    this.modalState.setPageModalOpen(true);

    try {
      const record = await this.promotionsService.loadPromotionById(promotionId);
      if (requestId !== this.detailRequestCounter) {
        return;
      }
      this.selectedPromotion.set(record);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      if (requestId !== this.detailRequestCounter) {
        return;
      }
      if (error instanceof PromotionsUnavailableError || error instanceof PromotionsPermissionError) {
        this.openDrawerError('forbidden', error.message);
      } else if (error instanceof PromotionsNotFoundError) {
        this.openDrawerError('not-found', error.message);
      } else if (error instanceof PromotionsFetchError) {
        this.openDrawerError('error', error.message);
      } else {
        this.openDrawerError('error', 'Unable to load promotion details.');
      }
    }
  }
}
