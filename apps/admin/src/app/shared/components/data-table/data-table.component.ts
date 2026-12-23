import { ChangeDetectionStrategy, Component, TemplateRef, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { SortState } from '../../../core/table-utils';
import { StatePanelComponent } from '../state-panel/state-panel.component';
import { IconComponent } from '../icon/icon.component';

export interface TableColumn<T> {
  key: keyof T & string;
  header: string;
  sortable?: boolean;
  align?: 'start' | 'end';
  emphasize?: boolean;
}

@Component({
  selector: 'admin-data-table',
  standalone: true,
  imports: [NgTemplateOutlet, StatePanelComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .table-card {
      background: var(--admin-surface);
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-sm);
      overflow: hidden;
    }
    .table-scroll {
      width: 100%;
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      min-width: 42rem;
    }
    thead tr {
      border-block-end: 1px solid var(--admin-border);
    }
    th {
      padding: 0.9375rem 1.25rem;
      text-align: start;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--admin-muted);
      white-space: nowrap;
      background: var(--admin-surface);
    }
    th.align-end,
    td.align-end {
      text-align: end;
    }
    .sort-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-transform: inherit;
      letter-spacing: inherit;
      cursor: pointer;
    }
    .sort-btn:hover {
      color: var(--admin-ink);
    }
    tbody tr {
      border-block-end: 1px solid var(--admin-border);
      transition: background-color var(--transition-fast);
    }
    tbody tr:last-child {
      border-block-end: 0;
    }
    tbody tr:hover {
      background: var(--admin-surface-hover);
    }
    td {
      padding: 0.9375rem 1.25rem;
      font-size: 0.9375rem;
      color: var(--admin-ink);
      vertical-align: middle;
    }
    td.emphasize {
      font-weight: 600;
    }
  `],
  template: `
    <div class="table-card">
      @if (loading()) {
        <admin-state-panel mode="loading" [title]="loadingMessage()" />
      } @else if (forbiddenMessage()) {
        <admin-state-panel
          mode="forbidden"
          title="Permission unavailable"
          [description]="forbiddenMessage()"
          [actionLabel]="forbiddenActionLabel()"
          (action)="retry.emit()"
        />
      } @else if (errorMessage()) {
        <admin-state-panel
          mode="error"
          title="Unable to load records"
          [description]="errorMessage()"
          actionLabel="Retry"
          (action)="retry.emit()"
        />
      } @else if (rows().length === 0) {
        <admin-state-panel
          mode="empty"
          [title]="emptyTitle()"
          [description]="emptyDescription()"
          [actionLabel]="emptyActionLabel()"
          (action)="emptyAction.emit()"
        />
      } @else {
        <div class="table-scroll" role="region" [attr.aria-label]="caption()" tabindex="0">
          <table>
            <caption class="sr-only">{{ caption() }}</caption>
            <thead>
              <tr>
                @for (col of columns(); track col.key) {
                  <th
                    scope="col"
                    [class.align-end]="col.align === 'end'"
                    [attr.aria-sort]="col.sortable ? getAriaSort(col.key) : null"
                  >
                    @if (col.sortable) {
                      <button type="button" class="sort-btn" (click)="onSort(col.key)">
                        <span>{{ col.header }}</span>
                        @if (sort().column === col.key && sort().direction === 'asc') {
                          <admin-icon name="arrow-up" [size]="13" />
                        } @else if (sort().column === col.key && sort().direction === 'desc') {
                          <admin-icon name="arrow-down" [size]="13" />
                        }
                      </button>
                    } @else {
                      {{ col.header }}
                    }
                  </th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track trackRow($index, row)) {
                <tr>
                  @for (col of columns(); track col.key) {
                    <td [class.align-end]="col.align === 'end'" [class.emphasize]="col.emphasize">
                      @if (cellTemplates()[col.key]; as tpl) {
                        <ng-container
                          *ngTemplateOutlet="tpl; context: { $implicit: row, value: row[col.key] }"
                        />
                      } @else {
                        {{ row[col.key] }}
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <ng-content select="[table-footer]" />
      }
    </div>
  `
})
export class DataTableComponent<T extends object> {
  readonly caption = input<string>('Data records');
  readonly columns = input.required<readonly TableColumn<T>[]>();
  readonly rows = input.required<readonly T[]>();
  readonly trackByField = input<(keyof T & string) | null>(null);
  readonly cellTemplates = input<Partial<Record<string, TemplateRef<unknown>>>>({});
  readonly sort = input<SortState>({ column: null, direction: null });
  readonly loading = input<boolean>(false);
  readonly loadingMessage = input<string>('Loading records...');
  readonly forbiddenMessage = input<string>('');
  readonly forbiddenActionLabel = input<string>('Re-verify access');
  readonly errorMessage = input<string>('');
  readonly emptyTitle = input<string>('No matching records');
  readonly emptyDescription = input<string>('Try adjusting your search query or active filters.');
  readonly emptyActionLabel = input<string>('');

  readonly sortChange = output<SortState>();
  readonly emptyAction = output<void>();
  readonly retry = output<void>();

  trackRow(index: number, row: T): unknown {
    const field = this.trackByField();
    return field ? row[field] : index;
  }

  getAriaSort(key: string): 'ascending' | 'descending' | 'none' {
    const current = this.sort();
    if (current.column !== key || !current.direction) return 'none';
    return current.direction === 'asc' ? 'ascending' : 'descending';
  }

  onSort(column: string): void {
    const current = this.sort();
    if (current.column !== column) {
      this.sortChange.emit({ column, direction: 'asc' });
      return;
    }
    if (current.direction === 'asc') {
      this.sortChange.emit({ column, direction: 'desc' });
      return;
    }
    this.sortChange.emit({ column: null, direction: null });
  }
}
