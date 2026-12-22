import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'admin-pagination',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .pagination-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 1.25rem;
      border-block-start: 1px solid var(--admin-border);
    }
    .summary {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--admin-muted);
    }
    .size-select {
      height: 2.125rem;
      padding-inline: 0.625rem 1.25rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--admin-border-strong);
      background: var(--admin-surface);
      color: var(--admin-ink);
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
    }
    .pages {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }
    .page-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 2rem;
      height: 2rem;
      padding-inline: 0.5rem;
      border: 0;
      border-radius: var(--radius-sm);
      background: var(--admin-surface-subtle);
      color: var(--admin-muted);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--transition-fast), color var(--transition-fast);
    }
    .page-btn:hover:not(:disabled):not(.active) {
      background: var(--admin-border);
      color: var(--admin-ink);
    }
    .page-btn.active {
      background: var(--admin-primary);
      color: #ffffff;
      box-shadow: var(--shadow-primary);
    }
    .page-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `],
  template: `
    <nav class="pagination-bar" aria-label="Table pagination">
      <div class="summary">
        <span>Showing</span>
        <label class="sr-only" for="admin-page-size">Rows per page</label>
        <select
          id="admin-page-size"
          class="size-select"
          [value]="pageSize()"
          (change)="onPageSizeChange($event)"
        >
          @for (size of pageSizeOptions(); track size) {
            <option [value]="size">{{ size }}</option>
          }
        </select>
        <span>of {{ totalItems() }}</span>
      </div>

      <div class="pages">
        <button
          type="button"
          class="page-btn"
          aria-label="Previous page"
          [disabled]="currentPage() <= 1"
          (click)="pageChange.emit(currentPage() - 1)"
        >
          <admin-icon name="chevron-left" [size]="15" />
        </button>

        @for (page of pageNumbers(); track page) {
          <button
            type="button"
            class="page-btn"
            [class.active]="page === currentPage()"
            [attr.aria-current]="page === currentPage() ? 'page' : null"
            [attr.aria-label]="'Page ' + page"
            (click)="pageChange.emit(page)"
          >
            {{ page }}
          </button>
        }

        <button
          type="button"
          class="page-btn"
          aria-label="Next page"
          [disabled]="currentPage() >= totalPages()"
          (click)="pageChange.emit(currentPage() + 1)"
        >
          <admin-icon name="chevron-right" [size]="15" />
        </button>
      </div>
    </nav>
  `
})
export class PaginationComponent {
  readonly currentPage = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalItems = input.required<number>();
  readonly pageSize = input<number>(10);
  readonly pageSizeOptions = input<readonly number[]>([5, 10, 25]);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly pageNumbers = computed(() => {
    const total = Math.max(1, this.totalPages());
    return Array.from({ length: total }, (_, index) => index + 1);
  });

  onPageSizeChange(event: Event): void {
    const nextSize = Number((event.target as HTMLSelectElement).value);
    if (Number.isFinite(nextSize) && nextSize > 0) {
      this.pageSizeChange.emit(nextSize);
    }
  }
}
