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
import type { CatalogProduct, CatalogStockLevel } from '../../core/catalog.adapter';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'admin-product-detail-drawer',
  standalone: true,
  imports: [IconComponent, StatusBadgeComponent],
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
      width: min(34rem, 100vw);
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
    .sku-eyebrow {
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
    .drawer-brand {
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
    .summary-text {
      margin: 0;
      font-size: 0.9rem;
      color: var(--admin-ink-secondary);
      line-height: 1.5;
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
    .variations-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-md);
      overflow: hidden;
      font-size: 0.875rem;
    }
    .variations-table th,
    .variations-table td {
      padding: 0.625rem 0.75rem;
      text-align: start;
      border-block-end: 1px solid var(--admin-border);
    }
    .variations-table th {
      background: var(--admin-surface-subtle);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      color: var(--admin-muted);
    }
    .variations-table tr:last-child td {
      border-block-end: 0;
    }
    .variations-table .num {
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
    @media (max-width: 32rem) {
      .meta-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    @if (product(); as item) {
      <div class="drawer-backdrop" aria-hidden="true" (click)="closed.emit()"></div>

      <aside
        #drawerPanel
        class="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            <p class="sku-eyebrow">{{ item.sku }} · {{ item.category }}</p>
            <h2 id="product-drawer-title" class="drawer-title">{{ item.title }}</h2>
            <p class="drawer-brand">{{ item.brand }} · {{ item.terminal }}</p>
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            aria-label="Close product details"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          <div class="badge-row">
            <admin-status-badge [label]="item.stockStatus" [tone]="stockTone(item.stockStatus)" [showDot]="true" />
            <admin-status-badge [label]="item.catalogStatus" [tone]="lifecycleTone(item.catalogStatus)" />
            <admin-status-badge [label]="sourceLabel()" tone="info" />
          </div>

          <p class="summary-text">{{ item.summary }}</p>

          <section aria-label="Catalog summary attributes">
            <h3 class="section-title">Pricing & Inventory</h3>
            <div class="meta-grid">
              <div class="meta-card">
                <span class="meta-label">Base Price</span>
                <span class="meta-value">{{ item.currency }} {{ item.priceAed }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Available Stock</span>
                <span class="meta-value">{{ item.stockCount }} units</span>
              </div>
            </div>
          </section>

          <section aria-label="Operational ownership and WordPress metadata">
            <h3 class="section-title">Operational Ownership (WP-001 / WP-002)</h3>
            <div class="meta-grid">
              <div class="meta-card">
                <span class="meta-label">Operational Owner</span>
                <span class="meta-value">{{ item.operationalOwner }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Pickup Location Ref</span>
                <span class="meta-value">{{ item.pickupLocationId }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Airport Child Site ID</span>
                <span class="meta-value">Site #{{ item.airportSiteId }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Last Synced</span>
                <span class="meta-value">{{ item.updatedLabel }}</span>
              </div>
            </div>
          </section>

          <section aria-label="Product variations">
            <h3 class="section-title">Variations ({{ item.variations.length }})</h3>
            <table class="variations-table">
              <thead>
                <tr>
                  <th scope="col">Variation SKU</th>
                  <th scope="col">Option</th>
                  <th scope="col" class="num">Price</th>
                  <th scope="col" class="num">Stock</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                @for (variant of item.variations; track variant.variationSku) {
                  <tr>
                    <td><strong>{{ variant.variationSku }}</strong></td>
                    <td>{{ variant.label }}</td>
                    <td class="num">{{ item.currency }} {{ variant.priceAed }}</td>
                    <td class="num">{{ variant.stockCount }}</td>
                    <td>
                      <admin-status-badge [label]="variant.stockStatus" [tone]="stockTone(variant.stockStatus)" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </section>

          <div class="readonly-banner" role="note">
            <admin-icon name="shield" [size]="18" />
            <span>
              <strong>Read-only inspection:</strong> Product edits and inventory mutations are disabled until Codex WP-002 write contracts and staff role capabilities are approved.
            </span>
          </div>
        </div>
      </aside>
    }
  `
})
export class ProductDetailDrawerComponent {
  readonly product = input<CatalogProduct | null>(null);
  readonly sourceLabel = input<string>('Mock Data');

  readonly closed = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  constructor() {
    effect(() => {
      if (this.product()) {
        queueMicrotask(() => this.closeBtn()?.nativeElement.focus());
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.product()) {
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

  stockTone(status: CatalogStockLevel): BadgeTone {
    switch (status) {
      case 'In Stock':
        return 'success';
      case 'Low Stock':
        return 'warning';
      case 'Out of Stock':
        return 'danger';
    }
  }

  lifecycleTone(status: CatalogProduct['catalogStatus']): BadgeTone {
    switch (status) {
      case 'Active':
        return 'success';
      case 'Draft':
        return 'info';
      case 'Paused':
        return 'neutral';
    }
  }
}
