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
  countOrderUnits,
  formatFulfillmentStatusLabel,
  formatOrderDate,
  formatOrderMoney,
  formatOrderStatusLabel,
  type StaffOrder
} from '../../core/orders.adapter';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';

export type OrderDrawerStatus = 'closed' | 'loading' | 'ready' | 'not-found' | 'forbidden' | 'error';

@Component({
  selector: 'admin-order-detail-drawer',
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
    .order-eyebrow {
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
    .badge-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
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
      vertical-align: top;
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
    .item-sub {
      display: block;
      font-size: 0.75rem;
      color: var(--admin-muted);
      margin-block-start: 0.125rem;
    }
    .totals-box {
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-md);
      background: var(--admin-bg);
      padding: 0.875rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      font-size: 0.875rem;
    }
    .totals-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: var(--admin-ink-secondary);
    }
    .totals-row.grand {
      padding-block-start: 0.5rem;
      border-block-start: 1px solid var(--admin-border);
      font-size: 1rem;
      font-weight: 700;
      color: var(--admin-ink);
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
    @media (max-width: 32rem) {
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
        aria-labelledby="order-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            @if (order(); as item) {
              <p class="order-eyebrow">
                Order #{{ item.id }}
                @if (item.airportSiteId) {
                  <span> · Site #{{ item.airportSiteId }}</span>
                }
              </p>
              <h2 id="order-drawer-title" class="drawer-title">{{ item.number }}</h2>
              <p class="drawer-sub">Created: {{ formatDate(item.createdAt) }}</p>
            } @else {
              <p class="order-eyebrow">Order Inspection</p>
              <h2 id="order-drawer-title" class="drawer-title">Order Details</h2>
              <p class="drawer-sub">Read-only airport commerce order record</p>
            }
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            aria-label="Close order details"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          @if (status() === 'loading') {
            <admin-state-panel mode="loading" title="Loading order details..." />
          } @else if (status() === 'not-found') {
            <admin-state-panel
              mode="empty"
              title="Order not found"
              [description]="errorMessage() || 'The requested order ID does not exist on this airport site.'"
              actionLabel="Back to orders"
              (action)="closed.emit()"
            />
          } @else if (status() === 'forbidden') {
            <admin-state-panel
              mode="forbidden"
              title="Permission unavailable"
              [description]="errorMessage() || 'WordPress manage_airport_staff and edit_shop_orders capabilities are required to inspect this order.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'error') {
            <admin-state-panel
              mode="error"
              title="Unable to load order"
              [description]="errorMessage() || 'An unexpected error occurred while loading order details.'"
              actionLabel="Retry"
              (action)="retry.emit()"
            />
          } @else if (order(); as item) {
            <div class="badge-row">
              <admin-status-badge
                [label]="statusLabel(item.status)"
                [tone]="statusTone(item.status)"
                [showDot]="true"
              />
              <admin-status-badge
                [label]="'Fulfillment: ' + fulfillmentLabel(item.fulfillmentStatus)"
                [tone]="fulfillmentTone(item.fulfillmentStatus)"
              />
              <admin-status-badge [label]="item.currency" tone="info" />
              <admin-status-badge [label]="sourceLabel()" tone="neutral" />
            </div>

            <section aria-label="Order summary">
              <h3 class="section-title">Order Metadata (WP-003)</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Order Number</span>
                  <span class="meta-value">{{ item.number }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Order Status</span>
                  <span class="meta-value">{{ statusLabel(item.status) }} ({{ item.status }})</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Fulfillment Status</span>
                  <span class="meta-value">{{ fulfillmentLabel(item.fulfillmentStatus) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Total Units</span>
                  <span class="meta-value">{{ totalUnits(item) }}</span>
                </div>
              </div>
            </section>

            <section aria-label="Order line items">
              <h3 class="section-title">Line Items ({{ item.lineItems.length }})</h3>
              <table class="items-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col" class="num">Qty</th>
                    <th scope="col" class="num">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  @for (li of item.lineItems; track li.id) {
                    <tr>
                      <td>
                        <strong>{{ li.name }}</strong>
                        <span class="item-sub">
                          Product #{{ li.productId }}
                          @if (li.sku) {
                            <span> · SKU: {{ li.sku }}</span>
                          }
                          @if (li.categoryName) {
                            <span> · {{ li.categoryName }}</span>
                          }
                          @if (li.operationalOwner) {
                            <span> · {{ li.operationalOwner }}</span>
                          }
                        </span>
                      </td>
                      <td class="num">{{ li.quantity }}</td>
                      <td class="num"><strong>{{ formatMoney(item.currency, li.total) }}</strong></td>
                    </tr>
                  }
                </tbody>
              </table>
            </section>

            <section aria-label="Authoritative order total">
              <h3 class="section-title">Authoritative Total</h3>
              <div class="totals-box">
                <div class="totals-row">
                  <span>Order Currency</span>
                  <span>{{ item.currency }}</span>
                </div>
                <div class="totals-row grand">
                  <span>Order Total</span>
                  <span>{{ formatMoney(item.currency, item.total) }}</span>
                </div>
              </div>
            </section>

            <div class="readonly-banner" role="note">
              <admin-icon name="shield" [size]="18" />
              <span>
                <strong>Read-only order inspection:</strong> Customer contact data, payment metadata, status mutations, and refunds are intentionally omitted per WP-003 security boundaries.
              </span>
            </div>
          }
        </div>
      </aside>
    }
  `
})
export class OrderDetailDrawerComponent {
  readonly status = input<OrderDrawerStatus>('closed');
  readonly order = input<StaffOrder | null>(null);
  readonly errorMessage = input<string>('');
  readonly sourceLabel = input<string>('Mock Data · Read-Only');

  readonly closed = output<void>();
  readonly retry = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  readonly formatDate = formatOrderDate;
  readonly formatMoney = formatOrderMoney;
  readonly statusLabel = formatOrderStatusLabel;
  readonly fulfillmentLabel = formatFulfillmentStatusLabel;
  readonly totalUnits = countOrderUnits;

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
    switch (status) {
      case 'completed':
        return 'success';
      case 'pending':
      case 'on-hold':
        return 'warning';
      case 'processing':
        return 'info';
      case 'cancelled':
      case 'refunded':
      case 'failed':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  fulfillmentTone(fulfillmentStatus: string | null): BadgeTone {
    switch (fulfillmentStatus) {
      case 'fulfilled':
        return 'success';
      case 'partially_fulfilled':
        return 'info';
      case 'unfulfilled':
        return 'warning';
      default:
        return 'neutral';
    }
  }
}
