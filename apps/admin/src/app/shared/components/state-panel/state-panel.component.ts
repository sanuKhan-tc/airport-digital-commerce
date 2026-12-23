import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

export type StatePanelMode = 'loading' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'admin-state-panel',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .state-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 2.75rem 1.5rem;
      gap: 0.75rem;
    }
    .state-icon {
      width: 3rem;
      height: 3rem;
      border-radius: 9999px;
      display: grid;
      place-items: center;
      background: var(--admin-surface-subtle);
      color: var(--admin-muted);
    }
    .state-icon.error {
      background: var(--status-danger-bg);
      color: var(--status-danger-ink);
    }
    .state-icon.forbidden {
      background: var(--status-warning-bg);
      color: var(--status-warning-ink);
    }
    .state-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: var(--admin-ink);
    }
    .state-description {
      margin: 0;
      max-width: 28rem;
      font-size: 0.875rem;
      color: var(--admin-muted);
    }
    .skeleton-list {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 1.25rem;
    }
    .skeleton-row {
      display: grid;
      grid-template-columns: 1.2fr 1fr 1.4fr 0.8fr 0.9fr;
      gap: 1rem;
      align-items: center;
      padding-block: 0.5rem;
    }
    .skeleton-bar {
      height: 0.875rem;
      border-radius: var(--radius-sm);
      background: linear-gradient(90deg, #eceff5 25%, #f6f7fb 50%, #eceff5 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s ease infinite;
    }
    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .skeleton-bar {
        animation: none;
        background: #eceff5;
      }
    }
  `],
  template: `
    @if (mode() === 'loading') {
      <div class="skeleton-list" role="status" aria-live="polite" aria-busy="true">
        <span class="sr-only">{{ title() || 'Loading records...' }}</span>
        @for (row of skeletonRows; track row) {
          <div class="skeleton-row" aria-hidden="true">
            <div class="skeleton-bar"></div>
            <div class="skeleton-bar"></div>
            <div class="skeleton-bar"></div>
            <div class="skeleton-bar"></div>
            <div class="skeleton-bar"></div>
          </div>
        }
      </div>
    } @else {
      <div class="state-box" [attr.role]="mode() === 'error' || mode() === 'forbidden' ? 'alert' : 'status'" aria-live="polite">
        <div class="state-icon" [class.error]="mode() === 'error'" [class.forbidden]="mode() === 'forbidden'">
          <admin-icon [name]="mode() === 'error' ? 'alert' : mode() === 'forbidden' ? 'shield' : 'empty'" [size]="24" />
        </div>
        <h3 class="state-title">{{ title() }}</h3>
        @if (description()) {
          <p class="state-description">{{ description() }}</p>
        }
        @if (actionLabel()) {
          <button type="button" class="btn btn-secondary btn-sm" (click)="action.emit()">
            {{ actionLabel() }}
          </button>
        }
      </div>
    }
  `
})
export class StatePanelComponent {
  readonly mode = input.required<StatePanelMode>();
  readonly title = input<string>('No records found');
  readonly description = input<string>('');
  readonly actionLabel = input<string>('');
  readonly action = output<void>();

  readonly skeletonRows = [1, 2, 3, 4, 5];
}
