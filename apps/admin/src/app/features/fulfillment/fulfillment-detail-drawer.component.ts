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
  countFulfillmentUnits,
  formatFulfillmentDate,
  formatProposedFulfillmentLabel,
  formatWooOrderStatusLabel,
  type FulfillmentWorkItem
} from '../../core/fulfillment.adapter';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';

export type FulfillmentDrawerStatus =
  | 'closed'
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'forbidden'
  | 'error';

@Component({
  selector: 'admin-fulfillment-detail-drawer',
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
    .status-separation {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .status-box {
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-bg);
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      align-items: flex-start;
    }
    .status-caption {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--admin-muted);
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
    .items-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-md);
      overflow: hidden;
      font-size: 0.875rem;
    }
    .items-table th,
    .items-table td {
      padding: 0.625rem 0.75rem;
      text-align: start;
      border-block-end: 1px solid var(--admin-border);
    }
    .items-table th {
      background: var(--admin-surface-subtle);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      color: var(--admin-muted);
    }
    .items-table tr:last-child td {
      border-block-end: 0;
    }
    .items-table .num {
      text-align: end;
      white-space: nowrap;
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
    @media (max-width: 34rem) {
      .status-separation,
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
        aria-labelledby="fulfillment-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            @if (item(); as work) {
              <p class="eyebrow">{{ work.queueRef }} · {{ work.categoryLabel }}</p>
              <h2 id="fulfillment-drawer-title" class="drawer-title">Order {{ work.orderNumber }}</h2>
              <p class="drawer-sub">Queued: {{ formatDate(work.createdAt) }} · Order #{{ work.orderId }}</p>
            } @else {
              <p class="eyebrow">Category Fulfillment Inspection</p>
              <h2 id="fulfillment-drawer-title" class="drawer-title">Fulfillment Work Item</h2>
              <p class="drawer-sub">Read-only category fulfillment preview</p>
            }
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            aria-label="Close fulfillment details"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          @if (status() === 'loading') {
            <admin-state-panel mode="loading" title="Loading fulfillment work item..." />
          } @else if (status() === 'not-found') {
            <admin-state-panel
              mode="empty"
              title="Fulfillment item not found"
              [description]="errorMessage() || 'The requested fulfillment work item does not exist on this airport site.'"
              actionLabel="Back to queues"
              (action)="closed.emit()"
            />
          } @else if (status() === 'forbidden') {
            <admin-state-panel
              mode="forbidden"
              title="Permission unavailable"
              [description]="errorMessage() || 'Category fulfillment access requires approved backend contracts and permissions.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'error') {
            <admin-state-panel
              mode="error"
              title="Unable to load fulfillment item"
              [description]="errorMessage() || 'An unexpected error occurred while loading fulfillment details.'"
              actionLabel="Retry"
              (action)="retry.emit()"
            />
          } @else if (item(); as work) {
            <section aria-label="Separate WooCommerce order status and proposed fulfillment state">
              <h3 class="section-title">Status Separation (ADR-0005)</h3>
              <div class="status-separation">
                <div class="status-box">
                  <span class="status-caption">WooCommerce Order Status</span>
                  <admin-status-badge
                    [label]="wooLabel(work.wooOrderStatus)"
                    [tone]="wooTone(work.wooOrderStatus)"
                    [showDot]="true"
                  />
                </div>
                <div class="status-box">
                  <span class="status-caption">Proposed Airport Fulfillment</span>
                  <admin-status-badge
                    [label]="proposedLabel(work.proposedFulfillmentState)"
                    [tone]="proposedTone(work.proposedFulfillmentState)"
                    [showDot]="true"
                  />
                </div>
              </div>
            </section>

            <section aria-label="Operational ownership and routing">
              <h3 class="section-title">Queue Routing & Ownership</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Category Queue</span>
                  <span class="meta-value">{{ work.categoryLabel }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Operational Owner</span>
                  <span class="meta-value">{{ work.operationalOwner }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Pickup Location Ref</span>
                  <span class="meta-value">{{ work.pickupLocationId }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Total Units</span>
                  <span class="meta-value">{{ totalUnits(work) }} ({{ sourceLabel() }})</span>
                </div>
              </div>
            </section>

            <section aria-label="Queue line items">
              <h3 class="section-title">Category Line Items ({{ work.lineItems.length }})</h3>
              <table class="items-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">SKU</th>
                    <th scope="col" class="num">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  @for (li of work.lineItems; track li.id) {
                    <tr>
                      <td><strong>{{ li.name }}</strong></td>
                      <td>{{ li.sku }}</td>
                      <td class="num">{{ li.quantity }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </section>

            <div class="readonly-banner" role="note">
              <admin-icon name="shield" [size]="18" />
              <span>
                <strong>Read-only preview:</strong> Proposed airport fulfillment states are kept strictly separate from WooCommerce order status. Status mutations, refunds, and payment changes are disabled until operations and backend contracts are approved.
              </span>
            </div>
          }
        </div>
      </aside>
    }
  `
})
export class FulfillmentDetailDrawerComponent {
  readonly status = input<FulfillmentDrawerStatus>('closed');
  readonly item = input<FulfillmentWorkItem | null>(null);
  readonly errorMessage = input<string>('');
  readonly sourceLabel = input<string>('Synthetic Preview');

  readonly closed = output<void>();
  readonly retry = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  readonly formatDate = formatFulfillmentDate;
  readonly wooLabel = formatWooOrderStatusLabel;
  readonly proposedLabel = formatProposedFulfillmentLabel;
  readonly totalUnits = countFulfillmentUnits;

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

  wooTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'success';
      case 'pending':
      case 'on-hold':
        return 'warning';
      case 'processing':
        return 'info';
      case 'cancelled':
      case 'failed':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  proposedTone(state: string): BadgeTone {
    switch (state.toLowerCase()) {
      case 'handed_over':
      case 'ready_for_pickup':
        return 'success';
      case 'picking':
      case 'dispatched':
        return 'info';
      case 'queued':
        return 'warning';
      case 'exception':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
