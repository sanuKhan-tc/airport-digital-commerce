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
  formatCatalogPrice,
  formatInventoryLabel,
  formatVariationAttributes,
  type CatalogInventory,
  type CatalogProduct
} from '../../core/catalog.adapter';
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
      width: min(36rem, 100vw);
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
    .empty-variations {
      margin: 0;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-bg);
      color: var(--admin-muted);
      font-size: 0.875rem;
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
            <p class="sku-eyebrow">#{{ item.id }} · {{ item.sku || 'No SKU' }} · {{ item.type }}</p>
            <h2 id="product-drawer-title" class="drawer-title">{{ item.name }}</h2>
            <p class="drawer-brand">{{ brandSummary(item) }} · {{ categorySummary(item) }}</p>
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
            <admin-status-badge
              [label]="inventoryLabel(item.inventory)"
              [tone]="inventoryTone(item.inventory)"
              [showDot]="true"
            />
            <admin-status-badge
              [label]="item.inventory.purchasable ? 'Purchasable' : 'Not Purchasable'"
              [tone]="item.inventory.purchasable ? 'info' : 'neutral'"
            />
            <admin-status-badge [label]="sourceLabel()" tone="neutral" />
          </div>

          <section aria-label="Pricing and inventory">
            <h3 class="section-title">Pricing & Inventory (WooCommerce)</h3>
            <div class="meta-grid">
              <div class="meta-card">
                <span class="meta-label">Current Price</span>
                <span class="meta-value">{{ formatPrice(item.price) }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Regular / Sale</span>
                <span class="meta-value">
                  {{ item.price.currency }} {{ item.price.regular || '—' }}
                  @if (item.price.sale) {
                    <span> (Sale: {{ item.price.currency }} {{ item.price.sale }})</span>
                  }
                </span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Stock Quantity</span>
                <span class="meta-value">
                  @if (item.inventory.managed && item.inventory.quantity !== null) {
                    {{ item.inventory.quantity }} units
                  } @else {
                    Unmanaged ({{ item.inventory.status }})
                  }
                </span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Backorders</span>
                <span class="meta-value">{{ item.inventory.backorders }}</span>
              </div>
            </div>
          </section>

          <section aria-label="Operational ownership and airport site metadata">
            <h3 class="section-title">Airport Site & Optional Metadata</h3>
            <div class="meta-grid">
              <div class="meta-card">
                <span class="meta-label">Airport Child Site ID</span>
                <span class="meta-value">Site #{{ item.airportSiteId }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Operational Owner</span>
                <span class="meta-value">{{ item.operationalOwner || 'Not provided by endpoint' }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Pickup Location Ref</span>
                <span class="meta-value">{{ item.pickupLocationId || 'Not provided by endpoint' }}</span>
              </div>
              <div class="meta-card">
                <span class="meta-label">Product Type</span>
                <span class="meta-value">{{ item.type }}</span>
              </div>
            </div>
          </section>

          <section aria-label="Product variations">
            <h3 class="section-title">Variations ({{ item.variations.length }})</h3>
            @if (item.variations.length > 0) {
              <table class="variations-table">
                <thead>
                  <tr>
                    <th scope="col">SKU</th>
                    <th scope="col">Attributes</th>
                    <th scope="col" class="num">Price</th>
                    <th scope="col" class="num">Qty</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (variant of item.variations; track variant.id) {
                    <tr>
                      <td><strong>{{ variant.sku || '#' + variant.id }}</strong></td>
                      <td>{{ formatAttrs(variant.attributes) }}</td>
                      <td class="num">{{ formatPrice(variant.price) }}</td>
                      <td class="num">{{ variant.inventory.quantity ?? '—' }}</td>
                      <td>
                        <admin-status-badge
                          [label]="inventoryLabel(variant.inventory)"
                          [tone]="inventoryTone(variant.inventory)"
                        />
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            } @else {
              <p class="empty-variations">Simple product without variations.</p>
            }
          </section>

          <div class="readonly-banner" role="note">
            <admin-icon name="shield" [size]="18" />
            <span>
              <strong>Read-only inspection:</strong> Product edits and inventory mutations remain disabled until write contracts and staff capabilities are approved.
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

  readonly formatPrice = formatCatalogPrice;
  readonly inventoryLabel = formatInventoryLabel;
  readonly formatAttrs = formatVariationAttributes;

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

  brandSummary(item: CatalogProduct): string {
    return item.brands.length > 0 ? item.brands.map((b) => b.name).join(', ') : 'Unbranded';
  }

  categorySummary(item: CatalogProduct): string {
    return item.categories.length > 0 ? item.categories.map((c) => c.name).join(', ') : 'Uncategorized';
  }

  inventoryTone(inventory: CatalogInventory): BadgeTone {
    if (inventory.status === 'outofstock') return 'danger';
    if (inventory.status === 'onbackorder') return 'info';
    if (inventory.managed && inventory.quantity !== null && inventory.quantity <= 10) return 'warning';
    return 'success';
  }
}
