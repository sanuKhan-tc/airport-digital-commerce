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
import { StaffSessionService } from '../../core/staff-session.service';
import { ModalStateService } from '../../core/modal-state.service';
import type { BadgeTone } from '../../core/mock-data';
import {
  MOCK_STAFF_DIRECTORY,
  StaffUsersFetchError,
  StaffUsersNotFoundError,
  StaffUsersPermissionError,
  StaffUsersUnavailableError,
  formatStaffStatusLabel,
  getStaffDepartments,
  type StaffUserRecord
} from '../../core/staff-users.adapter';
import { StaffUsersService } from '../../core/staff-users.service';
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
  StaffUserDetailDrawerComponent,
  type StaffDrawerStatus
} from './staff-user-detail-drawer.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'admin-staff-users-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    IconComponent,
    StaffUserDetailDrawerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .session-card {
      padding: 1.25rem 1.5rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .session-info {
      display: flex;
      align-items: center;
      gap: 0.875rem;
    }
    .session-icon {
      width: 2.5rem;
      height: 2.5rem;
      border-radius: var(--radius-md);
      background: var(--admin-primary-soft);
      color: var(--admin-primary);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .session-title {
      margin: 0;
      font-size: 0.9375rem;
      font-weight: 700;
      color: var(--admin-ink);
    }
    .session-meta {
      margin: 0.2rem 0 0;
      font-size: 0.8125rem;
      color: var(--admin-muted);
    }
    .session-actions {
      display: flex;
      align-items: center;
      gap: 0.625rem;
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
    .staff-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .staff-name {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .staff-code {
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
        heading="Staff Users Management"
        subtitle="Read-only staff directory foundation. Role matrix and staff-user API require backend and operations approval; no role or account mutations are permitted."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="staff-state-preview">Staff directory state preview</label>
        <select
          id="staff-state-preview"
          class="state-preview-select"
          aria-label="Staff directory state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadUsers()">
          Refresh Directory
        </button>
      </admin-page-header>

      <section class="surface-card session-card" aria-label="Current authenticated WordPress staff session">
        <div class="session-info">
          <div class="session-icon" aria-hidden="true">
            <admin-icon name="shield" [size]="20" />
          </div>
          <div>
            <h3 class="session-title">
              Current Session: {{ session.displayName() }}
              @if (session.identity(); as id) {
                <span>(WP User #{{ id.id }})</span>
              }
            </h3>
            <p class="session-meta">
              @if (session.errorMessage(); as error) {
                {{ error }}
              } @else if (session.status() === 'authenticated') {
                Verified via /wp-json/airport-commerce/v1/staff/me using WordPress REST nonce boundary.
              } @else {
                Running outside WordPress shell (local preview). Permissions remain authoritative on the backend.
              }
            </p>
          </div>
        </div>

        <div class="session-actions">
          <admin-status-badge
            [label]="session.statusBadgeText()"
            [tone]="sessionBadgeTone()"
            [showDot]="true"
          />
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            (click)="session.loadSession()"
          >
            Re-verify Session
          </button>
        </div>
      </section>

      <section class="summary-strip" aria-label="Staff directory summary">
        <article class="summary-tile">
          <span class="summary-label">Total Staff Records</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Showing on Page</span>
          <span class="summary-value">{{ sortedRows().length }}</span>
          <span class="summary-hint">Read-only directory slice</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Active Accounts (Page)</span>
          <span class="summary-value">{{ activeOnPage() }}</span>
          <span class="summary-hint">Current page status</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Pending Review (Page)</span>
          <span class="summary-value">{{ pendingOnPage() }}</span>
          <span class="summary-hint">Awaiting role matrix approval</span>
        </article>
      </section>

      <admin-search-filter-bar
        inputId="staff-search"
        ariaLabel="Search and filter staff users"
        searchPlaceholder="Search by staff name, code, department, or role label"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Staff users directory"
        [columns]="columns"
        [rows]="effectiveRows()"
        trackByField="id"
        [sort]="sort()"
        [loading]="effectiveLoading()"
        loadingMessage="Loading staff directory..."
        [forbiddenMessage]="effectiveForbiddenMessage()"
        forbiddenActionLabel="Re-verify access"
        [errorMessage]="effectiveErrorMessage()"
        emptyTitle="No matching staff records"
        emptyDescription="No staff records match the active search query, department, or status filters."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ displayName: nameTpl, status: statusTpl, id: actionTpl }"
        (sortChange)="sort.set($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadUsers()"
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

      <ng-template #nameTpl let-row>
        <div class="staff-cell">
          <span class="staff-name">{{ row.displayName }}</span>
          <span class="staff-code">{{ row.staffCode }} · #{{ row.id }}</span>
        </div>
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
          [attr.aria-label]="'Inspect details for ' + row.staffCode"
          (click)="openUser(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-staff-user-detail-drawer
      [status]="drawerStatus()"
      [user]="selectedUser()"
      [errorMessage]="drawerErrorMessage()"
      [sourceLabel]="sourceBadgeLabel()"
      (closed)="closeUser()"
      (retry)="retryDrawer()"
    />
  `
})
export class StaffUsersPageComponent implements OnInit, OnDestroy {
  readonly session = inject(StaffSessionService);
  private readonly staffUsersService = inject(StaffUsersService);
  private readonly modalState = inject(ModalStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;
  private listRequestCounter = 0;
  private detailRequestCounter = 0;
  private activeDetailUserId: number | null = null;

  readonly pageItems = signal<readonly StaffUserRecord[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly departmentFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });

  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly drawerStatus = signal<StaffDrawerStatus>('closed');
  readonly selectedUser = signal<StaffUserRecord | null>(null);
  readonly drawerErrorMessage = signal('');
  readonly drawerOpen = computed(() => this.drawerStatus() !== 'closed');

  readonly statusLabel = formatStaffStatusLabel;

  readonly columns: readonly TableColumn<StaffUserRecord>[] = [
    { key: 'displayName', header: 'Staff Name', sortable: true, emphasize: true },
    { key: 'department', header: 'Department', sortable: true },
    { key: 'roleLabel', header: 'Role Label', sortable: true },
    { key: 'status', header: 'Account Status', sortable: true },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Synthetic Mock · Unapproved API'
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => {
    const knownDepts = getStaffDepartments(
      this.dataSource() === 'mock' ? MOCK_STAFF_DIRECTORY : this.pageItems()
    );
    return [
      {
        id: 'department',
        label: 'Filter by department',
        value: this.departmentFilter(),
        options: [
          { label: 'All departments', value: 'all' },
          ...knownDepts.map((dept) => ({ label: dept, value: dept }))
        ]
      },
      {
        id: 'status',
        label: 'Filter by account status',
        value: this.statusFilter(),
        options: [
          { label: 'All statuses', value: 'all' },
          { label: 'Active', value: 'active' },
          { label: 'Pending Review', value: 'pending_review' },
          { label: 'Suspended', value: 'suspended' }
        ]
      }
    ];
  });

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.departmentFilter() !== 'all'
  );

  readonly sortedRows = computed(() => sortItems(this.pageItems(), this.sort()));

  readonly activeOnPage = computed(
    () => this.sortedRows().filter((u) => u.status.toLowerCase() === 'active').length
  );

  readonly pendingOnPage = computed(
    () => this.sortedRows().filter((u) => u.status.toLowerCase() === 'pending_review').length
  );

  readonly effectiveLoading = computed(() => this.previewState() === 'loading' || this.loading());

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'Staff directory access requires approved backend capabilities and role matrix authorization.';
    }
    return this.forbiddenMessage();
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Simulated staff directory REST error. Retry once the approved backend endpoint is available.';
    }
    return this.errorMessage();
  });

  readonly effectiveRows = computed<readonly StaffUserRecord[]>(() => {
    if (this.previewState() === 'empty') {
      return [];
    }
    return this.sortedRows();
  });

  ngOnInit(): void {
    void this.reloadUsers();

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const rawId = params.get('id');
      if (!rawId) {
        this.activeDetailUserId = null;
        this.selectedUser.set(null);
        this.drawerErrorMessage.set('');
        this.drawerStatus.set('closed');
        this.modalState.setPageModalOpen(false);
        return;
      }

      const parsedId = Number(rawId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        void this.loadUserDetail(parsedId);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeParamSub?.unsubscribe();
    this.modalState.setPageModalOpen(false);
  }

  async reloadUsers(): Promise<void> {
    const reqId = ++this.listRequestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.staffUsersService.loadStaffUsersPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        status: this.statusFilter(),
        department: this.departmentFilter()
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

      if (error instanceof StaffUsersPermissionError || error instanceof StaffUsersUnavailableError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof StaffUsersFetchError || error instanceof StaffUsersNotFoundError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading staff directory.');
      }
    } finally {
      if (reqId === this.listRequestCounter) {
        this.loading.set(false);
      }
    }
  }

  private async loadUserDetail(userId: number): Promise<void> {
    const reqId = ++this.detailRequestCounter;
    this.activeDetailUserId = userId;
    this.modalState.setPageModalOpen(true);

    const existing = this.pageItems().find((item) => item.id === userId);
    if (existing) {
      this.selectedUser.set(existing);
      this.drawerErrorMessage.set('');
      this.drawerStatus.set('ready');
      return;
    }

    this.selectedUser.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('loading');

    try {
      const detail = await this.staffUsersService.loadStaffUserById(userId);
      if (reqId !== this.detailRequestCounter) return;
      this.selectedUser.set(detail);
      this.drawerStatus.set('ready');
    } catch (error: unknown) {
      if (reqId !== this.detailRequestCounter) return;
      this.selectedUser.set(null);
      if (error instanceof StaffUsersNotFoundError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('not-found');
      } else if (
        error instanceof StaffUsersPermissionError ||
        error instanceof StaffUsersUnavailableError
      ) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('forbidden');
      } else if (error instanceof StaffUsersFetchError) {
        this.drawerErrorMessage.set(error.message);
        this.drawerStatus.set('error');
      } else {
        this.drawerErrorMessage.set('Unexpected error loading staff details.');
        this.drawerStatus.set('error');
      }
    }
  }

  retryDrawer(): void {
    if (this.activeDetailUserId !== null) {
      void this.loadUserDetail(this.activeDetailUserId);
    }
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(next);
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadUsers();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'status') {
      this.statusFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadUsers();
    } else if (change.id === 'department') {
      this.departmentFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadUsers();
    }
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadUsers();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadUsers();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.departmentFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadUsers();
  }

  openUser(user: StaffUserRecord, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.activeDetailUserId = user.id;
    this.selectedUser.set(user);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('ready');
    this.modalState.setPageModalOpen(true);
    void this.router.navigate(['/management/user', user.id]);
  }

  closeUser(): void {
    this.activeDetailUserId = null;
    this.selectedUser.set(null);
    this.drawerErrorMessage.set('');
    this.drawerStatus.set('closed');
    this.modalState.setPageModalOpen(false);
    void this.router.navigate(['/management/user']);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  sessionBadgeTone(): BadgeTone {
    switch (this.session.status()) {
      case 'authenticated':
        return 'success';
      case 'preview':
        return 'info';
      case 'unavailable':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  statusTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'active':
        return 'success';
      case 'pending_review':
        return 'warning';
      case 'suspended':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
