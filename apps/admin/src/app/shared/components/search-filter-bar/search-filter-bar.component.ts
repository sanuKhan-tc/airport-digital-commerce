import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

export interface FilterSelectOption {
  label: string;
  value: string;
}

export interface FilterConfig {
  id: string;
  label: string;
  value: string;
  options: readonly FilterSelectOption[];
}

@Component({
  selector: 'admin-search-filter-bar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .search-box {
      position: relative;
      display: flex;
      align-items: center;
      flex: 1 1 15rem;
      max-width: 22rem;
    }
    .search-input {
      width: 100%;
      height: 2.5rem;
      padding-block: 0.5rem;
      padding-inline-start: 0.875rem;
      padding-inline-end: 3.75rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--admin-border);
      background: var(--admin-surface);
      box-shadow: var(--shadow-xs);
      font-size: 0.9375rem;
      color: var(--admin-ink);
    }
    .search-input::placeholder {
      color: var(--admin-muted);
    }
    .search-icon {
      position: absolute;
      inset-inline-end: 0.75rem;
      color: var(--admin-muted);
      pointer-events: none;
    }
    .clear-btn {
      position: absolute;
      inset-inline-end: 2.125rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.5rem;
      height: 1.5rem;
      border: 0;
      border-radius: var(--radius-pill);
      background: transparent;
      color: var(--admin-muted);
      cursor: pointer;
    }
    .clear-btn:hover {
      background: var(--admin-surface-subtle);
      color: var(--admin-ink);
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.625rem;
    }
    .filter-select {
      height: 2.5rem;
      padding-inline: 0.875rem 2rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--admin-border);
      background: var(--admin-surface);
      box-shadow: var(--shadow-xs);
      color: var(--admin-ink-secondary);
      font-size: 0.875rem;
      font-weight: 500;
      cursor: pointer;
    }
    @media (max-width: 40rem) {
      .search-box {
        max-width: none;
      }
      .filters {
        width: 100%;
      }
      .filter-select {
        flex: 1 1 auto;
      }
    }
  `],
  template: `
    <div class="toolbar" role="search" [attr.aria-label]="ariaLabel()">
      <div class="search-box">
        <label class="sr-only" [attr.for]="inputId()">{{ searchPlaceholder() }}</label>
        <input
          [id]="inputId()"
          type="search"
          class="search-input"
          [value]="searchQuery()"
          [placeholder]="searchPlaceholder()"
          (input)="onSearchInput($event)"
        />
        @if (searchQuery()) {
          <button
            type="button"
            class="clear-btn"
            aria-label="Clear search"
            (click)="searchChange.emit('')"
          >
            <admin-icon name="close" [size]="14" />
          </button>
        }
        <span class="search-icon" aria-hidden="true">
          <admin-icon name="search" [size]="17" />
        </span>
      </div>

      <div class="filters">
        @for (filter of filters(); track filter.id) {
          <label class="sr-only" [attr.for]="'filter-' + filter.id">{{ filter.label }}</label>
          <select
            [id]="'filter-' + filter.id"
            class="filter-select"
            [value]="filter.value"
            [attr.aria-label]="filter.label"
            (change)="onFilterSelect(filter.id, $event)"
          >
            @for (option of filter.options; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        }

        @if (hasActiveFilters()) {
          <button type="button" class="btn btn-ghost btn-sm" (click)="resetFilters.emit()">
            Reset
          </button>
        }

        <ng-content />
      </div>
    </div>
  `
})
export class SearchFilterBarComponent {
  readonly inputId = input<string>('admin-search-input');
  readonly ariaLabel = input<string>('Search and filter records');
  readonly searchPlaceholder = input<string>('Search records...');
  readonly searchQuery = input<string>('');
  readonly filters = input<readonly FilterConfig[]>([]);
  readonly hasActiveFilters = input<boolean>(false);

  readonly searchChange = output<string>();
  readonly filterChange = output<{ id: string; value: string }>();
  readonly resetFilters = output<void>();

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchChange.emit(value);
  }

  onFilterSelect(id: string, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterChange.emit({ id, value });
  }
}
