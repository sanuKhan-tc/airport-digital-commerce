import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { StaffSessionService } from '../../core/staff-session.service';
import { MOCK_STAFF_USERS, type BadgeTone, type MockStaffUser } from '../../core/mock-data';
import { filterItems, paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { SearchFilterBarComponent, type FilterConfig } from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'admin-staff-users-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    IconComponent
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
  `],
  template: `
    <div class="page-stack">
      <admin-page-header
        heading="Staff User Management"
        subtitle="Role assignments are enforced by WordPress capabilities. Directory rows below use placeholder data until the staff role matrix is approved."
        mockBadge="Mock Directory · Live Session"
      />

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

      <admin-search-filter-bar
        inputId="staff-search"
        ariaLabel="Search and filter staff users"
        searchPlaceholder="Search by staff code, role, or department"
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
        [rows]="paginated().items"
        trackByField="staffCode"
        [sort]="sort()"
        emptyTitle="No matching staff records"
        emptyDescription="Clear your search query or status filter to view all placeholder staff accounts."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{ status: statusTpl }"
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

      <ng-template #statusTpl let-row>
        <admin-status-badge [label]="row.status" [tone]="statusTone(row.status)" [showDot]="true" />
      </ng-template>
    </div>
  `
})
export class StaffUsersPageComponent {
  readonly session = inject(StaffSessionService);

  readonly searchQuery = signal('');
  readonly statusFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);

  readonly columns: readonly TableColumn<MockStaffUser>[] = [
    { key: 'staffCode', header: 'Staff ID', sortable: true, emphasize: true },
    { key: 'displayName', header: 'Staff Account', sortable: true },
    { key: 'roleLabel', header: 'Operational Role', sortable: true },
    { key: 'department', header: 'Department', sortable: true },
    { key: 'capabilityScope', header: 'WP Capability' },
    { key: 'lastActiveLabel', header: 'Last Activity' },
    { key: 'status', header: 'Status', sortable: true }
  ];

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'status',
      label: 'Filter by account status',
      value: this.statusFilter(),
      options: [
        { label: 'All statuses', value: 'all' },
        { label: 'Active', value: 'Active' },
        { label: 'Pending Review', value: 'Pending Review' },
        { label: 'Suspended', value: 'Suspended' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.statusFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const status = this.statusFilter();
    const matched = filterItems(
      MOCK_STAFF_USERS,
      this.searchQuery(),
      ['staffCode', 'displayName', 'roleLabel', 'department', 'capabilityScope'],
      [(item) => status === 'all' || item.status === status]
    );
    return sortItems(matched, this.sort());
  });

  readonly paginated = computed(() =>
    paginateItems(this.filtered(), this.currentPage(), this.pageSize())
  );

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

  statusTone(status: MockStaffUser['status']): BadgeTone {
    switch (status) {
      case 'Active':
        return 'success';
      case 'Pending Review':
        return 'warning';
      case 'Suspended':
        return 'danger';
    }
  }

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
}
