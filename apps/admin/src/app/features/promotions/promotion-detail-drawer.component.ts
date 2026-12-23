import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  input,
  output,
  viewChild
} from '@angular/core';
import type { BadgeTone } from '../../core/mock-data';
import {
  formatPromotionDate,
  formatPromotionMinSpend,
  formatPromotionStatusLabel,
  formatPromotionTypeLabel,
  formatRedemptionUsage,
  type StaffPromotion
} from '../../core/promotions.adapter';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';

export type PromotionDrawerStatus =
  | 'closed'
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'forbidden'
  | 'error';

@Component({
  selector: 'admin-promotion-detail-drawer',
  standalone: true,
  imports: [IconComponent, StatusBadgeComponent, StatePanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 42, 38, 0.42);
      z-index: 60;
    }
    .drawer-panel {
      position: fixed;
      inset-block: 0;
      inset-inline-end: 0;
      width: min(38rem, 100vw);
      background: var(--admin-surface);
      border-inline-start: 1px solid var(--admin-border);
      box-shadow: var(--shadow-md);
      z-index: 65;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .drawer-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.25rem 1.5rem;
      border-block-end: 1px solid var(--admin-border);
      background: var(--admin-surface-subtle);
    }
    .eyebrow {
      margin: 0 0 0.25rem;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--admin-primary);
    }
    .drawer-title {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--admin-ink);
      line-height: 1.3;
    }
    .drawer-sub {
      margin: 0.25rem 0 0;
      font-size: 0.875rem;
      color: var(--admin-muted);
    }
    .close-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.125rem;
      height: 2.125rem;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-sm);
      background: var(--admin-surface);
      color: var(--admin-ink);
      cursor: pointer;
      flex-shrink: 0;
    }
    .close-btn:hover {
      background: var(--admin-surface-hover);
    }
    .drawer-body {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 1.25rem 1.5rem 2rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .meta-card {
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-bg);
    }
    .meta-label {
      display: block;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--admin-muted);
      margin-block-end: 0.25rem;
    }
    .meta-value {
      font-size: 0.9375rem;
      font-weight: 700;
      color: var(--admin-ink);
      word-break: break-word;
    }
    .section-title {
      margin: 0 0 0.625rem;
      font-size: 0.8125rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--admin-muted);
    }
    .status-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.625rem;
    }
    .readonly-banner {
      display: flex;
      align-items: flex-start;
      gap: 0.625rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-primary-soft);
      color: var(--admin-primary);
      font-size: 0.8125rem;
      line-height: 1.45;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    @media (max-width: 34rem) {
      .meta-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    @if (status() !== 'closed') {
      <div class="drawer-backdrop" aria-hidden="true" (click)="closed.emit()"></div>

      <aside
        #drawerPanel
        class="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="promotion-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            @if (promotion(); as promo) {
              <p class="eyebrow mono">{{ promo.code }} · {{ sourceLabel() }}</p>
              <h2 id="promotion-drawer-title" class="drawer-title">{{ promo.name }}</h2>
              <p class="drawer-sub">{{ promo.channelScope }} · Promotion #{{ promo.id }}</p>
            } @else {
              <p class="eyebrow">Promotions Inspection</p>
              <h2 id="promotion-drawer-title" class="drawer-title">Promotion Record</h2>
              <p class="drawer-sub">Read-only synthetic promotions preview</p>
            }
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            aria-label="Close promotion details"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          @if (status() === 'loading') {
            <admin-state-panel mode="loading" title="Loading promotion record..." />
          } @else if (status() === 'not-found') {
            <admin-state-panel
              mode="empty"
              title="Promotion not found"
              [description]="errorMessage() || 'The requested promotion record does not exist on this airport site.'"
              actionLabel="Back to promotions"
              (action)="closed.emit()"
            />
          } @else if (status() === 'forbidden') {
            <admin-state-panel
              mode="forbidden"
              title="Permission unavailable"
              [description]="errorMessage() || 'Promotions access requires approved backend contracts and staff permissions.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'error') {
            <admin-state-panel
              mode="error"
              title="Unable to load promotion"
              [description]="errorMessage() || 'An unexpected error occurred while loading promotion details.'"
              actionLabel="Retry"
              (action)="retry.emit()"
            />
          } @else if (promotion(); as promo) {
            <section aria-label="Promotion status and classification">
              <h3 class="section-title">Status &amp; Discount Rules (Synthetic)</h3>
              <div class="status-row">
                <admin-status-badge
                  [label]="statusLabel(promo.status)"
                  [tone]="statusTone(promo.status)"
                  [showDot]="true"
                />
                <admin-status-badge
                  [label]="typeLabel(promo.promotionType)"
                  tone="neutral"
                />
                <admin-status-badge
                  [label]="promo.stackable ? 'Stackable (Preview)' : 'Non-stackable'"
                  tone="info"
                />
              </div>
            </section>

            <section aria-label="Promotion discount and eligibility details">
              <h3 class="section-title">Offer Parameters (Read-Only)</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Coupon Code (Synthetic)</span>
                  <span class="meta-value mono">{{ promo.code }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Discount Value</span>
                  <span class="meta-value">{{ promo.discountLabel }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Minimum Spend</span>
                  <span class="meta-value">{{ formatMinSpend(promo.minSpendAmount, promo.minSpendCurrency) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Synthetic Redemptions</span>
                  <span class="meta-value">{{ formatUsage(promo.redemptionCount, promo.redemptionLimit) }}</span>
                </div>
              </div>
            </section>

            <section aria-label="Promotion schedule and governance">
              <h3 class="section-title">Schedule &amp; Scope</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Start Date (UTC)</span>
                  <span class="meta-value">{{ formatDate(promo.startsAt) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">End Date (UTC)</span>
                  <span class="meta-value">{{ formatDate(promo.endsAt) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Channel Scope</span>
                  <span class="meta-value">{{ promo.channelScope }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Governance Note</span>
                  <span class="meta-value">{{ promo.governanceNote }}</span>
                </div>
              </div>
            </section>

            <div class="readonly-banner" role="note">
              <admin-icon name="shield" [size]="18" />
              <span>
                <strong>Read-only promotions preview:</strong> Coupon creation, live cart discount application, permission changes, and backend mutations are intentionally disabled until the WordPress promotions contract is approved.
              </span>
            </div>
          }
        </div>
      </aside>
    }
  `
})
export class PromotionDetailDrawerComponent {
  readonly status = input<PromotionDrawerStatus>('closed');
  readonly promotion = input<StaffPromotion | null>(null);
  readonly errorMessage = input<string>('');
  readonly sourceLabel = input<string>('Synthetic Preview');

  readonly closed = output<void>();
  readonly retry = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  readonly formatDate = formatPromotionDate;
  readonly formatMinSpend = formatPromotionMinSpend;
  readonly formatUsage = formatRedemptionUsage;
  readonly statusLabel = formatPromotionStatusLabel;
  readonly typeLabel = formatPromotionTypeLabel;

  constructor() {
    effect(() => {
      if (this.status() !== 'closed') {
        queueMicrotask(() => this.closeBtn()?.nativeElement.focus());
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.status() !== 'closed') {
      this.closed.emit();
    }
  }

  onTabKey(event: Event): void {
    const panel = this.drawerPanel()?.nativeElement;
    if (!panel) return;
    const keyboardEvent = event as KeyboardEvent;
    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => el.offsetParent !== null);

    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (keyboardEvent.shiftKey) {
      if (!active || active === first || !panel.contains(active)) {
        keyboardEvent.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !panel.contains(active)) {
      keyboardEvent.preventDefault();
      first.focus();
    }
  }

  statusTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'active':
        return 'success';
      case 'scheduled':
        return 'info';
      case 'paused':
        return 'warning';
      case 'expired':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
