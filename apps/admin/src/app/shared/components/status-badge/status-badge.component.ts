import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { BadgeTone } from '../../../core/mock-data';

@Component({
  selector: 'admin-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.25rem 0.625rem;
      border-radius: var(--radius-sm);
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.15;
      white-space: nowrap;
    }
    .dot {
      width: 0.375rem;
      height: 0.375rem;
      border-radius: 9999px;
      background: currentColor;
      flex-shrink: 0;
    }
    .tone-success {
      background: var(--status-success-bg);
      color: var(--status-success-ink);
    }
    .tone-warning {
      background: var(--status-warning-bg);
      color: var(--status-warning-ink);
    }
    .tone-info {
      background: var(--status-info-bg);
      color: var(--status-info-ink);
    }
    .tone-danger {
      background: var(--status-danger-bg);
      color: var(--status-danger-ink);
    }
    .tone-neutral {
      background: var(--status-neutral-bg);
      color: var(--status-neutral-ink);
    }
  `],
  template: `
    <span class="badge" [class]="'badge tone-' + tone()">
      @if (showDot()) {
        <span class="dot" aria-hidden="true"></span>
      }
      {{ label() }}
    </span>
  `
})
export class StatusBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input<BadgeTone>('neutral');
  readonly showDot = input<boolean>(false);
}
