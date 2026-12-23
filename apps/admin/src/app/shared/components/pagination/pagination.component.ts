import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

let nextPaginationInstanceId = 1;

export type PageToken = number | 'ellipsis-start' | 'ellipsis-end';

export function buildPaginationTokens(currentPage: number, totalPages: number): readonly PageToken[] {
  const total = Math.max(1, Math.floor(totalPages));
  const current = Math.min(Math.max(1, Math.floor(currentPage)), total);

  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(total - 1, current + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis-start');
  }
  for (let page = windowStart; page <= windowEnd; page++) {
    tokens.push(page);
  }
  if (windowEnd < total - 1) {
    tokens.push('ellipsis-end');
  }

  tokens.push(total);
  return tokens;
}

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
    .page-ellipsis {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 1.5rem;
      height: 2rem;
      color: var(--admin-muted);
      font-size: 0.875rem;
      user-select: none;
    }
    .nav-chevron {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    :host-context([dir='rtl']) .nav-chevron {
      transform: scaleX(-1);
    }
  `],
  template: `
    <nav class="pagination-bar" aria-label="Table pagination">
      <div class="summary">
        <span>Showing</span>
        <label class="sr-only" [attr.for]="selectId">Rows per page</label>
        <select
          [id]="selectId"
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
          <span class="nav-chevron" aria-hidden="true">
            <admin-icon name="chevron-left" [size]="15" />
          </span>
        </button>

        @for (token of pageTokens(); track token) {
          @if (token === 'ellipsis-start' || token === 'ellipsis-end') {
            <span class="page-ellipsis" aria-hidden="true">…</span>
          } @else {
            <button
              type="button"
              class="page-btn"
              [class.active]="token === currentPage()"
              [attr.aria-current]="token === currentPage() ? 'page' : null"
              [attr.aria-label]="'Page ' + token"
              (click)="pageChange.emit(token)"
            >
              {{ token }}
            </button>
          }
        }

        <button
          type="button"
          class="page-btn"
          aria-label="Next page"
          [disabled]="currentPage() >= totalPages()"
          (click)="pageChange.emit(currentPage() + 1)"
        >
          <span class="nav-chevron" aria-hidden="true">
            <admin-icon name="chevron-right" [size]="15" />
          </span>
        </button>
      </div>
    </nav>
  `
})
export class PaginationComponent {
  readonly selectId = `admin-page-size-${nextPaginationInstanceId++}`;

  readonly currentPage = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalItems = input.required<number>();
  readonly pageSize = input<number>(10);
  readonly pageSizeOptions = input<readonly number[]>([5, 10, 25]);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly pageTokens = computed(() =>
    buildPaginationTokens(this.currentPage(), this.totalPages())
  );

  onPageSizeChange(event: Event): void {
    const nextSize = Number((event.target as HTMLSelectElement).value);
    if (Number.isFinite(nextSize) && nextSize > 0) {
      this.pageSizeChange.emit(nextSize);
    }
  }
}
