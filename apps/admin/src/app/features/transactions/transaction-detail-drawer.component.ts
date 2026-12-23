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
  formatPaymentStatusLabel,
  formatReconciliationLabel,
  formatTransactionDate,
  formatTransactionMoney,
  formatTransactionOrderStatusLabel,
  type StaffTransaction
} from '../../core/transactions.adapter';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';

export type TransactionDrawerStatus =
  | 'closed'
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'forbidden'
  | 'error';

@Component({
  selector: 'admin-transaction-detail-drawer',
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
        aria-labelledby="transaction-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            @if (transaction(); as txn) {
              <p class="eyebrow">{{ txn.transactionRef }} · {{ sourceLabel() }}</p>
              <h2 id="transaction-drawer-title" class="drawer-title">Order {{ txn.orderNumber }}</h2>
              <p class="drawer-sub">Recorded: {{ formatDate(txn.createdAt) }} · Order #{{ txn.orderId }}</p>
            } @else {
              <p class="eyebrow">Transactions Reporting Inspection</p>
              <h2 id="transaction-drawer-title" class="drawer-title">Transaction Record</h2>
              <p class="drawer-sub">Read-only synthetic transactions preview</p>
            }
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            aria-label="Close transaction details"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          @if (status() === 'loading') {
            <admin-state-panel mode="loading" title="Loading transaction record..." />
          } @else if (status() === 'not-found') {
            <admin-state-panel
              mode="empty"
              title="Transaction not found"
              [description]="errorMessage() || 'The requested transaction record does not exist on this airport site.'"
              actionLabel="Back to transactions"
              (action)="closed.emit()"
            />
          } @else if (status() === 'forbidden') {
            <admin-state-panel
              mode="forbidden"
              title="Permission unavailable"
              [description]="errorMessage() || 'Transactions reporting requires approved backend permissions and provider contracts.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'error') {
            <admin-state-panel
              mode="error"
              title="Unable to load transaction"
              [description]="errorMessage() || 'An unexpected error occurred while loading transaction details.'"
              actionLabel="Retry"
              (action)="retry.emit()"
            />
          } @else if (transaction(); as txn) {
            <section aria-label="Separate payment status and order status">
              <h3 class="section-title">Payment vs Order Status Separation</h3>
              <div class="status-separation">
                <div class="status-box">
                  <span class="status-caption">Payment Status (Provider)</span>
                  <admin-status-badge
                    [label]="paymentLabel(txn.paymentStatus)"
                    [tone]="paymentTone(txn.paymentStatus)"
                    [showDot]="true"
                  />
                </div>
                <div class="status-box">
                  <span class="status-caption">Order Status (WooCommerce)</span>
                  <admin-status-badge
                    [label]="orderLabel(txn.orderStatus)"
                    [tone]="orderTone(txn.orderStatus)"
                    [showDot]="true"
                  />
                </div>
              </div>
            </section>

            <section aria-label="Transaction financial summary">
              <h3 class="section-title">Amounts & Settlement (Synthetic)</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Gross Amount</span>
                  <span class="meta-value">{{ formatMoney(txn.grossAmount, txn.currency) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Net Settlement (Synthetic)</span>
                  <span class="meta-value">{{ formatMoney(txn.netAmount, txn.currency) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Settlement Timestamp</span>
                  <span class="meta-value">{{ formatDate(txn.settledAt) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Reconciliation State</span>
                  <span class="meta-value">{{ reconciliationLabel(txn.reconciliationState) }}</span>
                </div>
              </div>
            </section>

            <section aria-label="Payment method and operational metadata">
              <h3 class="section-title">Channel & Provider Metadata</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Transaction Reference</span>
                  <span class="meta-value mono">{{ txn.transactionRef }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Channel Scope</span>
                  <span class="meta-value">{{ txn.channelScope }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Payment Method Class</span>
                  <span class="meta-value">{{ txn.paymentMethodLabel }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Payment Provider</span>
                  <span class="meta-value">{{ txn.providerLabel }}</span>
                </div>
              </div>
            </section>

            <div class="readonly-banner" role="note">
              <admin-icon name="shield" [size]="18" />
              <span>
                <strong>Read-only reporting preview:</strong> Payment status is tracked separately from WooCommerce order status. Payment credentials, card data, refunds, voids, and mutations are intentionally excluded until provider contracts and reporting permissions are approved.
              </span>
            </div>
          }
        </div>
      </aside>
    }
  `
})
export class TransactionDetailDrawerComponent {
  readonly status = input<TransactionDrawerStatus>('closed');
  readonly transaction = input<StaffTransaction | null>(null);
  readonly errorMessage = input<string>('');
  readonly sourceLabel = input<string>('Synthetic Preview');

  readonly closed = output<void>();
  readonly retry = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  readonly formatDate = formatTransactionDate;
  readonly formatMoney = formatTransactionMoney;
  readonly paymentLabel = formatPaymentStatusLabel;
  readonly orderLabel = formatTransactionOrderStatusLabel;
  readonly reconciliationLabel = formatReconciliationLabel;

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

  paymentTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'captured':
        return 'success';
      case 'authorized':
      case 'pending_settlement':
        return 'warning';
      case 'partially_refunded':
      case 'refunded':
        return 'info';
      case 'failed':
      case 'voided':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  orderTone(status: string): BadgeTone {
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
}
