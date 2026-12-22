import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { DashboardMetric } from '../../../core/mock-data';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'admin-dashboard-card',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .kpi-card {
      background: var(--admin-surface);
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-lg);
      padding: 1.375rem 1.5rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1rem;
      min-height: 11.75rem;
    }
    .top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: var(--admin-ink);
    }
    .period {
      margin: 0.25rem 0 0;
      font-size: 0.8125rem;
      color: var(--admin-muted);
    }
    .middle {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
    }
    .value-group {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .value {
      font-size: 1.5rem;
      font-weight: 700;
      line-height: 1.15;
      letter-spacing: -0.02em;
      color: var(--admin-ink);
      white-space: nowrap;
    }
    .secondary {
      font-size: 0.8125rem;
      color: var(--admin-muted);
      font-weight: 500;
    }
    .sparkline {
      width: 6.5rem;
      height: 3rem;
      flex-shrink: 0;
    }
    .footer {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8125rem;
    }
    .delta {
      display: inline-flex;
      align-items: center;
      gap: 0.1875rem;
      font-weight: 600;
    }
    .delta.up {
      color: var(--status-success-ink);
    }
    .delta.down {
      color: var(--status-danger-ink);
    }
    .comparison {
      color: var(--admin-muted);
    }
  `],
  template: `
    <article class="kpi-card" [attr.aria-label]="metric().title">
      <div class="top">
        <div>
          <h3 class="title">{{ metric().title }}</h3>
          <p class="period">{{ metric().period }}</p>
        </div>
      </div>

      <div class="middle">
        <div class="value-group">
          <div class="value">{{ metric().value }}</div>
          @if (metric().secondaryValue) {
            <div class="secondary">{{ metric().secondaryValue }}</div>
          }
        </div>

        <svg class="sparkline" viewBox="0 0 112 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient [attr.id]="gradientId()" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" [attr.stop-color]="strokeColor()" stop-opacity="0.22" />
              <stop offset="100%" [attr.stop-color]="strokeColor()" stop-opacity="0.01" />
            </linearGradient>
          </defs>
          <path [attr.d]="areaPath()" [attr.fill]="'url(#' + gradientId() + ')'" />
          <path
            [attr.d]="linePath()"
            [attr.stroke]="strokeColor()"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </div>

      <div class="footer">
        <span class="delta" [class.up]="metric().trend === 'up'" [class.down]="metric().trend === 'down'">
          <admin-icon [name]="metric().trend === 'up' ? 'arrow-up' : 'arrow-down'" [size]="14" />
          {{ metric().delta }}
        </span>
        <span class="comparison">{{ metric().comparisonLabel }}</span>
      </div>
    </article>
  `
})
export class DashboardCardComponent {
  readonly metric = input.required<DashboardMetric>();

  readonly gradientId = computed(() => `spark-${this.metric().id}`);

  readonly strokeColor = computed(() => {
    switch (this.metric().accent) {
      case 'success':
        return '#1a8f5c';
      case 'warning':
        return '#e8ad24';
      case 'info':
        return '#232a54';
      default:
        return '#00534c';
    }
  });

  private readonly points = computed(() => {
    const data = this.metric().sparkline;
    if (data.length < 2) {
      return [{ x: 0, y: 24 }, { x: 112, y: 24 }];
    }
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = Math.max(1, max - min);
    const stepX = 104 / (data.length - 1);

    return data.map((value, index) => ({
      x: Number((4 + index * stepX).toFixed(1)),
      y: Number((40 - ((value - min) / range) * 32).toFixed(1))
    }));
  });

  readonly linePath = computed(() => {
    const pts = this.points();
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  });

  readonly areaPath = computed(() => {
    const pts = this.points();
    const first = pts[0];
    const last = pts[pts.length - 1];
    return `${this.linePath()} L${last.x} 46 L${first.x} 46 Z`;
  });
}
