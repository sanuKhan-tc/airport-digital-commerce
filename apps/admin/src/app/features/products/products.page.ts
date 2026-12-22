import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import type { BadgeTone } from '../../core/mock-data';
import {
  CatalogFetchError,
  CatalogPermissionError,
  filterCatalogProducts,
  getUniqueBrands,
  type CatalogProduct,
  type CatalogStockLevel
} from '../../core/catalog.adapter';
import { StaffCatalogService } from '../../core/staff-catalog.service';
import { paginateItems, sortItems, type SortState } from '../../core/table-utils';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  SearchFilterBarComponent,
  type FilterConfig
} from '../../shared/components/search-filter-bar/search-filter-bar.component';
import { DataTableComponent, type TableColumn } from '../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { ProductDetailDrawerComponent } from './product-detail-drawer.component';

type PreviewStateOverride = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'admin-products-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    SearchFilterBarComponent,
    DataTableComponent,
    StatusBadgeComponent,
    PaginationComponent,
    ProductDetailDrawerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .summary-strip {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .summary-tile {
      background: var(--admin-surface);
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-lg);
      padding: 1rem 1.25rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .summary-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--admin-muted);
    }
    .summary-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--admin-ink);
      line-height: 1.2;
    }
    .summary-hint {
      font-size: 0.75rem;
      color: var(--admin-muted);
    }
    .state-preview-select {
      height: 2rem;
      padding-inline: 0.625rem 1.5rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--admin-border-strong);
      background: var(--admin-surface);
      color: var(--admin-ink-secondary);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .product-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .product-title {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .product-brand {
      font-size: 0.8125rem;
      color: var(--admin-muted);
    }
    .stock-cell {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      white-space: nowrap;
    }
    .owner-cell {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .owner-name {
      font-size: 0.875rem;
      color: var(--admin-ink);
    }
    .owner-loc {
      font-size: 0.75rem;
      color: var(--admin-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    @media (max-width: 72rem) {
      .summary-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 36rem) {
      .summary-strip {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    <div class="page-stack">
      <admin-page-header
        heading="Staff Catalog Management"
        subtitle="Read-only airport catalog inventory across Duty Free, Travel Retail, and Airport Shuttle SKUs."
        [mockBadge]="sourceBadgeLabel()"
      >
        <label class="sr-only" for="catalog-state-preview">Catalog view state preview</label>
        <select
          id="catalog-state-preview"
          class="state-preview-select"
          aria-label="Catalog state preview"
          [value]="previewState()"
          (change)="onPreviewStateChange($event)"
        >
          <option value="live">State: Active Data</option>
          <option value="loading">State: Loading</option>
          <option value="empty">State: Empty</option>
          <option value="error">State: Error</option>
          <option value="forbidden">State: Permission Denied</option>
        </select>

        <button type="button" class="btn btn-secondary btn-sm" (click)="reloadCatalog()">
          Refresh Catalog
        </button>
      </admin-page-header>

      <section class="summary-strip" aria-label="Catalog inventory summary">
        <article class="summary-tile">
          <span class="summary-label">Total Catalog SKUs</span>
          <span class="summary-value">{{ catalogItems().length }}</span>
          <span class="summary-hint">Airport site #{{ airportSiteId() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">In Stock</span>
          <span class="summary-value">{{ inStockCount() }}</span>
          <span class="summary-hint">Ready for fulfillment</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Low / Out of Stock</span>
          <span class="summary-value">{{ attentionStockCount() }}</span>
          <span class="summary-hint">Requires replenishment check</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Total Variations</span>
          <span class="summary-value">{{ totalVariationsCount() }}</span>
          <span class="summary-hint">Across active & draft SKUs</span>
        </article>
      </section>

      <admin-search-filter-bar
        inputId="products-search"
        ariaLabel="Search and filter catalog products"
        searchPlaceholder="Search SKU, title, brand, owner, or variation"
        [searchQuery]="searchQuery()"
        [filters]="filterConfigs()"
        [hasActiveFilters]="hasActiveFilters()"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (resetFilters)="resetAll()"
      />

      <admin-data-table
        caption="Staff catalog products"
        [columns]="columns"
        [rows]="effectiveRows()"
        trackByField="sku"
        [sort]="sort()"
        [loading]="effectiveLoading()"
        loadingMessage="Loading airport catalog records..."
        [forbiddenMessage]="effectiveForbiddenMessage()"
        forbiddenActionLabel="Re-verify catalog access"
        [errorMessage]="effectiveErrorMessage()"
        emptyTitle="No matching catalog products"
        emptyDescription="No products match the active search query or category, brand, and stock filters."
        emptyActionLabel="Reset filters"
        [cellTemplates]="{
          title: titleTpl,
          priceAed: priceTpl,
          stockCount: stockTpl,
          variations: variationsTpl,
          operationalOwner: ownerTpl,
          id: actionTpl
        }"
        (sortChange)="sort.set($event)"
        (emptyAction)="resetAll()"
        (retry)="reloadCatalog()"
      >
        <admin-pagination
          table-footer
          [currentPage]="paginated().currentPage"
          [totalPages]="paginated().totalPages"
          [totalItems]="paginated().totalItems"
          [pageSize]="pageSize()"
          (pageChange)="currentPage.set($event)"
          (pageSizeChange)="onPageSizeChange($event)"
        />
      </admin-data-table>

      <ng-template #titleTpl let-row>
        <div class="product-cell">
          <span class="product-title">{{ row.title }}</span>
          <span class="product-brand">{{ row.brand }} · {{ row.terminal }}</span>
        </div>
      </ng-template>

      <ng-template #priceTpl let-row>
        {{ row.currency }} {{ row.priceAed }}
      </ng-template>

      <ng-template #stockTpl let-row>
        <div class="stock-cell">
          <span>{{ row.stockCount }}</span>
          <admin-status-badge [label]="row.stockStatus" [tone]="stockTone(row.stockStatus)" [showDot]="true" />
        </div>
      </ng-template>

      <ng-template #variationsTpl let-row>
        <admin-status-badge
          [label]="row.variations.length + (row.variations.length === 1 ? ' variant' : ' variants')"
          tone="neutral"
        />
      </ng-template>

      <ng-template #ownerTpl let-row>
        <div class="owner-cell">
          <span class="owner-name">{{ row.operationalOwner }}</span>
          <span class="owner-loc">{{ row.pickupLocationId }}</span>
        </div>
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect details for ' + row.sku"
          (click)="openProduct(row, $event)"
        >
          Inspect
        </button>
      </ng-template>

      <admin-product-detail-drawer
        [product]="selectedProduct()"
        [sourceLabel]="sourceBadgeLabel()"
        (closed)="closeProduct()"
      />
    </div>
  `
})
export class ProductsPageComponent implements OnInit, OnDestroy {
  private readonly catalogService = inject(StaffCatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;

  readonly catalogItems = signal<readonly CatalogProduct[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');
  readonly airportSiteId = signal('1');
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly categoryFilter = signal('all');
  readonly brandFilter = signal('all');
  readonly stockFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });
  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly selectedSku = signal<string | null>(null);

  readonly columns: readonly TableColumn<CatalogProduct>[] = [
    { key: 'sku', header: 'SKU', sortable: true, emphasize: true },
    { key: 'title', header: 'Product & Brand', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'priceAed', header: 'Price', sortable: true, align: 'end' },
    { key: 'stockCount', header: 'Stock', sortable: true },
    { key: 'variations', header: 'Variations' },
    { key: 'operationalOwner', header: 'Operational Owner', sortable: true },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Mock Data · Read-Only'
  );

  readonly inStockCount = computed(
    () => this.catalogItems().filter((item) => item.stockStatus === 'In Stock').length
  );

  readonly attentionStockCount = computed(
    () => this.catalogItems().filter((item) => item.stockStatus !== 'In Stock').length
  );

  readonly totalVariationsCount = computed(() =>
    this.catalogItems().reduce((sum, item) => sum + item.variations.length, 0)
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => {
    const brands = getUniqueBrands(this.catalogItems());
    return [
      {
        id: 'category',
        label: 'Filter by category',
        value: this.categoryFilter(),
        options: [
          { label: 'All categories', value: 'all' },
          { label: 'Duty Free', value: 'Duty Free' },
          { label: 'Travel Retail', value: 'Travel Retail' },
          { label: 'Airport Shuttle', value: 'Airport Shuttle' }
        ]
      },
      {
        id: 'brand',
        label: 'Filter by brand',
        value: this.brandFilter(),
        options: [
          { label: 'All brands', value: 'all' },
          ...brands.map((brand) => ({ label: brand, value: brand }))
        ]
      },
      {
        id: 'stock',
        label: 'Filter by stock status',
        value: this.stockFilter(),
        options: [
          { label: 'All stock levels', value: 'all' },
          { label: 'In Stock', value: 'In Stock' },
          { label: 'Low Stock', value: 'Low Stock' },
          { label: 'Out of Stock', value: 'Out of Stock' }
        ]
      }
    ];
  });

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.categoryFilter() !== 'all' ||
      this.brandFilter() !== 'all' ||
      this.stockFilter() !== 'all'
  );

  private readonly filtered = computed(() => {
    const matched = filterCatalogProducts(this.catalogItems(), {
      query: this.searchQuery(),
      category: this.categoryFilter(),
      brand: this.brandFilter(),
      stockLevel: this.stockFilter()
    });
    return sortItems(matched, this.sort());
  });

  readonly paginated = computed(() =>
    paginateItems(this.filtered(), this.currentPage(), this.pageSize())
  );

  readonly effectiveLoading = computed(() => this.previewState() === 'loading' || this.loading());

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'WordPress capability manage_airport_staff (catalog read scope) is required to view products on this airport site.';
    }
    return this.forbiddenMessage();
  });

  readonly effectiveErrorMessage = computed(() => {
    if (this.previewState() === 'error') {
      return 'Simulated catalog REST error. Retry once the protected WordPress catalog endpoint is reachable.';
    }
    return this.errorMessage();
  });

  readonly effectiveRows = computed<readonly CatalogProduct[]>(() => {
    if (this.previewState() === 'empty') {
      return [];
    }
    return this.paginated().items;
  });

  readonly selectedProduct = computed<CatalogProduct | null>(() => {
    const sku = this.selectedSku();
    if (!sku) return null;
    return this.catalogItems().find((item) => item.sku === sku) ?? null;
  });

  ngOnInit(): void {
    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const sku = params.get('sku');
      this.selectedSku.set(sku);
    });
    void this.reloadCatalog();
  }

  ngOnDestroy(): void {
    this.routeParamSub?.unsubscribe();
  }

  async reloadCatalog(): Promise<void> {
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.catalogService.loadCatalog();
      this.catalogItems.set(result.items);
      this.dataSource.set(result.source);
      this.airportSiteId.set(result.airportSiteId);
    } catch (error: unknown) {
      this.catalogItems.set([]);
      if (error instanceof CatalogPermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof CatalogFetchError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading catalog data.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(next);
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'category') this.categoryFilter.set(change.value);
    if (change.id === 'brand') this.brandFilter.set(change.value);
    if (change.id === 'stock') this.stockFilter.set(change.value);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.categoryFilter.set('all');
    this.brandFilter.set('all');
    this.stockFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
  }

  openProduct(product: CatalogProduct, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.selectedSku.set(product.sku);
    void this.router.navigate(['/products', product.sku]);
  }

  closeProduct(): void {
    this.selectedSku.set(null);
    void this.router.navigate(['/products']);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      queueMicrotask(() => trigger.focus());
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
}
