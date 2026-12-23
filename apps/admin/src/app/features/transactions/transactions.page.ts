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
  TransactionsFetchError,
  TransactionsNotFoundError,
  TransactionsPermissionError,
  TransactionsUnavailableError,
  formatPaymentStatusLabel,
  formatTransactionDate,
  formatTransactionMoney,
  formatTransactionOrderStatusLabel,
  type StaffTransaction,
  type TransactionDatePreset
} from '../../core/transactions.adapter';
import { StaffTransactionsService } from '../../core/staff-transactions.service';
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
  TransactionDetailDrawerComponent,
  type TransactionDrawerStatus
} from './transaction-detail-drawer.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

interface PaymentStatusTab {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'admin-transactions-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    IconComponent,
    TransactionDetailDrawerComponent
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
        heading="Transactions Reporting Preview"
        subtitle="Read-only synthetic payment transactions. Payment status is tracked separately from WooCommerce order status with no credentials or mutations."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="transactions-state-preview">Transactions view state preview</label>
        <select
          id="transactions-state-preview"
          class="state-preview-select"
          aria-label="Transactions state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadTransactions()">
          Refresh Transactions
        </button>
      </admin-page-header>

      <div class="governance-banner" role="note">
        <admin-icon name="shield" [size]="18" />
        <span>
          <strong>Synthetic &amp; Proposed Preview:</strong> All transaction amounts and settlement statuses are synthetic placeholders. Payment provider contracts and staff reporting permissions remain unapproved; WordPress sessions fail closed without rendering mock data.
        </span>
      </div>

      @if (!effectiveForbiddenMessage()) {
        <section class="summary-strip" aria-label="Synthetic transactions summary">
          <article class="summary-tile">
            <span class="summary-label">Matching Transactions</span>
            <span class="summary-value">{{ totalItems() }}</span>
            <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }} · Synthetic</span>
          </article>
          <article class="summary-tile">
            <span class="summary-label">Page Gross Volume (Synthetic)</span>
            <span class="summary-value">{{ formatMoney(pageGrossVolume(), 'AED') }}</span>
            <span class="summary-hint">Visible page slice only</span>
          </article>
          <article class="summary-tile">
            <span class="summary-label">Captured Payments (Page)</span>
            <span class="summary-value">{{ capturedCountOnPage() }}</span>
            <span class="summary-hint">Payment status = captured</span>
          </article>
          <article class="summary-tile">
            <span class="summary-label">Pending / Failed (Page)</span>
            <span class="summary-value">{{ attentionCountOnPage() }}</span>
            <span class="summary-hint">Authorized, pending, or failed</span>
          </article>
        </section>
      }

      <div class="status-tabs" role="tablist" aria-label="Filter by payment status">
        @for (tab of paymentTabs; track tab.value) {
          <button
            type="button"
            role="tab"
            class="status-tab"
            [attr.aria-selected]="paymentStatusFilter() === tab.value"
            (click)="selectPaymentStatus(tab.value)"
          >
            <span>{{ tab.label }}</span>
          </button>
        }
      </div>

      <admin-search-filter-bar
        inputId="transactions-search"
        ariaLabel="Search and filter synthetic transactions"
        searchPlaceholder="Search transaction ref, order number, channel, or method class"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <div class="date-filter-row" role="group" aria-label="Filter transactions by UTC date range">
        <label class="date-group" for="txn-date-from">
          <span>From (UTC)</span>
          <input
            id="txn-date-from"
            type="date"
            class="date-input"
            [value]="dateFrom()"
            (change)="onDateFromChange($event)"
          />
        </label>
        <label class="date-group" for="txn-date-to">
          <span>To (UTC)</span>
          <input
            id="txn-date-to"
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
        caption="Synthetic airport payment transactions"
        [columns]="columns"
        [rows]="effectiveRows()"
        trackByField="id"
        [sort]="sort()"
        [loading]="effectiveLoading()"
        loadingMessage="Loading transactions reporting preview..."
        [forbiddenMessage]="effectiveForbiddenMessage()"
        forbiddenActionLabel="Re-verify access"
        [errorMessage]="effectiveErrorMessage()"
        emptyTitle="No matching transactions"
        emptyDescription="No synthetic transaction records match the selected date range, payment status, order status, or search query."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          transactionRef: refTpl,
          createdAt: dateTpl,
          grossAmount: amountTpl,
          paymentStatus: paymentStatusTpl,
          orderStatus: orderStatusTpl,
          id: actionTpl
        }"
        (sortChange)="sort.set($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadTransactions()"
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

      <ng-template #refTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary mono">{{ row.transactionRef }}</span>
          <span class="cell-secondary">{{ row.orderNumber }} · {{ row.channelScope }}</span>
        </div>
      </ng-template>

      <ng-template #dateTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary">{{ formatDate(row.createdAt) }}</span>
          <span class="cell-secondary">{{ row.paymentMethodLabel }}</span>
        </div>
      </ng-template>

      <ng-template #amountTpl let-row>
        <div class="cell-stack">
          <span class="cell-primary">{{ formatMoney(row.grossAmount, row.currency) }}</span>
          <span class="cell-secondary">Net: {{ formatMoney(row.netAmount, row.currency) }}</span>
        </div>
      </ng-template>

      <ng-template #paymentStatusTpl let-row>
        <admin-status-badge
          [label]="paymentLabel(row.paymentStatus)"
          [tone]="paymentTone(row.paymentStatus)"
          [showDot]="true"
        />
      </ng-template>

      <ng-template #orderStatusTpl let-row>
        <admin-status-badge
          [label]="orderLabel(row.orderStatus)"
          [tone]="orderTone(row.orderStatus)"
        />
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect transaction ' + row.transactionRef"
          (click)="openTransaction(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-transaction-detail-drawer
      [status]="drawerStatus()"
      [transaction]="selectedTransaction()"
      [errorMessage]="drawerErrorMessage()"
      [sourceLabel]="sourceBadgeLabel()"
      (closed)="closeTransaction()"
      (retry)="retryDrawer()"
    />
  `
})
export class TransactionsPageComponent implements OnInit, OnDestroy {
  private readonly transactionsService = inject(StaffTransactionsService);
  private readonly modalState = inject(ModalStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private detailRequestCounter = 0;
  private activeDetailId: number | null = null;

  readonly paymentTabs: readonly PaymentStatusTab[] = [
    { value: 'all', label: 'All Payments' },
    { value: 'captured', label: 'Captured' },
    { value: 'authorized', label: 'Authorized' },
    { value: 'pending_settlement', label: 'Pending Settlement' },
    { value: 'failed', label: 'Failed' },
    { value: 'refunded', label: 'Refunded' }
  ];

  readonly pageItems = signal<readonly StaffTransaction[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly paymentStatusFilter = signal('all');
  readonly orderStatusFilter = signal('all');
  readonly datePresetFilter = signal<TransactionDatePreset>('all');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly sort = signal<SortState>({ column: null, direction: null });

  readonly currentPage = signal(1);
  readonly pageSize = signal(6);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<TransactionDrawerStatus>('closed');
  readonly selectedTransaction = signal<StaffTransaction | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly formatDate = formatTransactionDate;
  readonly formatMoney = formatTransactionMoney;
  readonly paymentLabel = formatPaymentStatusLabel;
  readonly orderLabel = formatTransactionOrderStatusLabel;

  readonly columns: readonly TableColumn<StaffTransaction>[] = [
    { key: 'transactionRef', header: 'Transaction / Order', sortable: true, emphasize: true },
    { key: 'createdAt', header: 'Timestamp / Method', sortable: true },
    { key: 'grossAmount', header: 'Amount (Synthetic)', sortable: true },
    { key: 'paymentStatus', header: 'Payment Status', sortable: true },
    { key: 'orderStatus', header: 'Order Status', sortable: true },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Synthetic Preview · Unapproved API'
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'datePreset',
      label: 'Filter by date window',
      value: this.datePresetFilter(),
      options: [
        { label: 'All synthetic dates', value: 'all' },
        { label: 'Last 7 days', value: '7d' },
        { label: 'Last 14 days', value: '14d' },
        { label: 'Last 30 days', value: '30d' }
      ]
    },
    {
      id: 'orderStatus',
      label: 'Filter by WooCommerce order status',
      value: this.orderStatusFilter(),
      options: [
        { label: 'All order statuses', value: 'all' },
        { label: 'Processing', value: 'processing' },
        { label: 'Completed', value: 'completed' },
        { label: 'On Hold', value: 'on-hold' },
        { label: 'Cancelled', value: 'cancelled' },
        { label: 'Refunded', value: 'refunded' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.paymentStatusFilter() !== 'all' ||
      this.orderStatusFilter() !== 'all' ||
      this.datePresetFilter() !== 'all' ||
      this.dateFrom().length > 0 ||
      this.dateTo().length > 0
  );

  readonly sortedRows = computed(() => sortItems(this.pageItems(), this.sort()));

  readonly effectiveLoading = computed(() =>
    this.previewState() === 'loading' ? true : this.previewState() === 'live' && this.loading()
  );

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'Transactions reporting requires approved backend permissions and payment provider contracts.';
    }
    return this.previewState() === 'live' ? this.forbiddenMessage() : '';
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Unable to reach the transactions reporting endpoint. Retry or verify your staff session.';
    }
    return this.previewState() === 'live' ? this.errorMessage() : '';
  });

  readonly effectiveRows = computed<readonly StaffTransaction[]>(() => {
    if (this.previewState() !== 'live') {
      return [];
    }
    if (this.forbiddenMessage() || this.errorMessage()) {
      return [];
    }
    return this.sortedRows();
  });

  readonly pageGrossVolume = computed(() =>
    this.effectiveRows().reduce((sum, item) => sum + item.grossAmount, 0)
  );

  readonly capturedCountOnPage = computed(
    () => this.effectiveRows().filter((item) => item.paymentStatus === 'captured').length
  );

  readonly attentionCountOnPage = computed(
    () =>
      this.effectiveRows().filter((item) =>
        ['authorized', 'pending_settlement', 'failed'].includes(item.paymentStatus)
      ).length
  );

  ngOnInit(): void {
    void this.loadTransactions();

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const idParam = params.get('id');
      if (!idParam) {
        this.closeDrawerStateOnly();
        return;
      }

      const parsedId = Number(idParam);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        this.openDrawerError('not-found', `Invalid transaction identifier "${idParam}".`);
        return;
      }

      void this.loadTransactionDetail(parsedId);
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

  selectPaymentStatus(status: string): void {
    this.paymentStatusFilter.set(status);
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'datePreset') {
      this.datePresetFilter.set(change.value as TransactionDatePreset);
    } else if (change.id === 'orderStatus') {
      this.orderStatusFilter.set(change.value);
    }
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  onDateFromChange(event: Event): void {
    this.dateFrom.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  onDateToChange(event: Event): void {
    this.dateTo.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  clearCustomDates(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  resetAll(): void {
    this.searchQuery.set('');
    this.paymentStatusFilter.set('all');
    this.orderStatusFilter.set('all');
    this.datePresetFilter.set('all');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.sort.set({ column: null, direction: null });
    this.previewState.set('live');
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadTransactions();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.loadTransactions();
  }

  reloadTransactions(): void {
    this.previewState.set('live');
    void this.loadTransactions();
  }

  openTransaction(row: StaffTransaction, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.selectedTransaction.set(row);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.activeDetailId = row.id;
    this.modalState.setPageModalOpen(true);
    void this.router.navigate(['/transactions', row.id]);
  }

  closeTransaction(): void {
    this.closeDrawerStateOnly();
    if (this.route.snapshot.paramMap.has('id')) {
      void this.router.navigate(['/transactions']);
    }
  }

  retryDrawer(): void {
    if (this.activeDetailId !== null) {
      void this.loadTransactionDetail(this.activeDetailId);
    }
  }

  paymentTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'captured':
        return 'success';
      case 'authorized':
      case 'pending_settlement':
        return 'warning';
      case 'partially_refunded':
      case 'refunded':
        return 'info';
      case 'failed':
      case 'voided':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  orderTone(status: string): BadgeTone {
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

  private closeDrawerStateOnly(): void {
    const wasOpen = this.drawerOpen();
    this.drawerStatus.set('closed');
    this.selectedTransaction.set(null);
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
    this.selectedTransaction.set(null);
    this.drawerErrorMessage.set(message);
    this.drawerStatus.set(status);
    this.modalState.setPageModalOpen(true);
  }

  private async loadTransactions(): Promise<void> {
    const requestId = ++this.listRequestCounter;
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const response = await this.transactionsService.loadTransactionsPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        paymentStatus: this.paymentStatusFilter(),
        orderStatus: this.orderStatusFilter(),
        datePreset: this.datePresetFilter(),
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

      if (error instanceof TransactionsUnavailableError || error instanceof TransactionsPermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof TransactionsFetchError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unable to load transactions reporting preview.');
      }
    } finally {
      if (requestId === this.listRequestCounter) {
        this.loading.set(false);
      }
    }
  }

  private async loadTransactionDetail(transactionId: number): Promise<void> {
    this.activeDetailId = transactionId;
    const existing = this.selectedTransaction();
    if (existing && existing.id === transactionId && this.drawerStatus() === 'ready') {
      return;
    }

    const requestId = ++this.detailRequestCounter;
    this.drawerStatus.set('loading');
    this.drawerErrorMessage.set('');
    this.modalState.setPageModalOpen(true);

    try {
      const record = await this.transactionsService.loadTransactionById(transactionId);
      if (requestId !== this.detailRequestCounter) {
        return;
      }
      this.selectedTransaction.set(record);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      if (requestId !== this.detailRequestCounter) {
        return;
      }
      if (error instanceof TransactionsUnavailableError || error instanceof TransactionsPermissionError) {
        this.openDrawerError('forbidden', error.message);
      } else if (error instanceof TransactionsNotFoundError) {
        this.openDrawerError('not-found', error.message);
      } else if (error instanceof TransactionsFetchError) {
        this.openDrawerError('error', error.message);
      } else {
        this.openDrawerError('error', 'Unable to load transaction details.');
      }
    }
  }
}
