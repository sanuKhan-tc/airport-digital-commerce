import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import type { BadgeTone } from '../../core/mock-data';
import {
  CatalogFetchError,
  CatalogNotFoundError,
  CatalogPermissionError,
  filterPageByBrandAndStock,
  formatCatalogPrice,
  formatInventoryLabel,
  type CatalogInventory,
  type CatalogProduct,
  type CatalogTerm
} from '../../core/catalog.adapter';
import { StaffCatalogService } from '../../core/staff-catalog.service';
import { ModalStateService } from '../../core/modal-state.service';
import { sortItems, type SortState } from '../../core/table-utils';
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
    <div
      class="page-stack"
      [attr.inert]="drawerOpen() ? '' : null"
      [attr.aria-hidden]="drawerOpen() ? 'true' : null"
    >
      <admin-page-header
        heading="Staff Catalog Management"
        subtitle="Read-only airport catalog inventory backed by the WP-002 paginated WooCommerce REST contract."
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
          <span class="summary-label">Total Matching Products</span>
          <span class="summary-value">{{ totalItems() }}</span>
          <span class="summary-hint">Page {{ currentPage() }} of {{ totalPages() }} · Site #{{ airportSiteId() }}</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Showing on Page</span>
          <span class="summary-value">{{ displayedRows().length }}</span>
          <span class="summary-hint">Of {{ pageItems().length }} returned for page</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">In Stock (Page)</span>
          <span class="summary-value">{{ inStockOnPageCount() }}</span>
          <span class="summary-hint">Authoritative WooCommerce status</span>
        </article>
        <article class="summary-tile">
          <span class="summary-label">Variations (Page)</span>
          <span class="summary-value">{{ variationsOnPageCount() }}</span>
          <span class="summary-hint">Across visible variable products</span>
        </article>
      </section>

      <admin-search-filter-bar
        inputId="products-search"
        ariaLabel="Search and filter catalog products"
        searchPlaceholder="Search products (server query)"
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
        trackByField="id"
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
          name: nameTpl,
          categories: categoryTpl,
          price: priceTpl,
          inventory: stockTpl,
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
          [currentPage]="currentPage()"
          [totalPages]="totalPages()"
          [totalItems]="totalItems()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[5, 10, 20, 50]"
          (pageChange)="onPageChange($event)"
          (pageSizeChange)="onPageSizeChange($event)"
        />
      </admin-data-table>

      <ng-template #nameTpl let-row>
        <div class="product-cell">
          <span class="product-title">{{ row.name }}</span>
          <span class="product-brand">{{ brandLabel(row) }} · #{{ row.id }}</span>
        </div>
      </ng-template>

      <ng-template #categoryTpl let-row>
        {{ categoryLabel(row) }}
      </ng-template>

      <ng-template #priceTpl let-row>
        {{ formatPrice(row.price) }}
      </ng-template>

      <ng-template #stockTpl let-row>
        <div class="stock-cell">
          <span>{{ row.inventory.quantity ?? '—' }}</span>
          <admin-status-badge
            [label]="inventoryLabel(row.inventory)"
            [tone]="inventoryTone(row.inventory)"
            [showDot]="true"
          />
        </div>
      </ng-template>

      <ng-template #variationsTpl let-row>
        <admin-status-badge
          [label]="row.variations.length === 0 ? 'Simple' : row.variations.length + (row.variations.length === 1 ? ' variant' : ' variants')"
          tone="neutral"
        />
      </ng-template>

      <ng-template #ownerTpl let-row>
        <div class="owner-cell">
          <span class="owner-name">{{ row.operationalOwner || 'Unassigned' }}</span>
          @if (row.pickupLocationId) {
            <span class="owner-loc">{{ row.pickupLocationId }}</span>
          }
        </div>
      </ng-template>

      <ng-template #actionTpl let-row>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          [attr.aria-label]="'Inspect details for ' + (row.sku || row.id)"
          (click)="openProduct(row, $event)"
        >
          Inspect
        </button>
      </ng-template>
    </div>

    <admin-product-detail-drawer
      [product]="selectedProduct()"
      [sourceLabel]="sourceBadgeLabel()"
      (closed)="closeProduct()"
    />
  `
})
export class ProductsPageComponent implements OnInit, OnDestroy {
  private readonly catalogService = inject(StaffCatalogService);
  private readonly modalState = inject(ModalStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private routeParamSub: Subscription | null = null;
  private lastTriggerElement: HTMLElement | null = null;
  private requestCounter = 0;

  readonly pageItems = signal<readonly CatalogProduct[]>([]);
  readonly categories = signal<readonly CatalogTerm[]>([]);
  readonly brands = signal<readonly CatalogTerm[]>([]);
  readonly dataSource = signal<'mock' | 'wordpress-rest'>('mock');
  readonly airportSiteId = signal(1);

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly forbiddenMessage = signal('');
  readonly previewState = signal<PreviewStateOverride>('live');

  readonly searchQuery = signal('');
  readonly categoryIdFilter = signal('0');
  readonly brandSlugFilter = signal('all');
  readonly stockFilter = signal('all');
  readonly sort = signal<SortState>({ column: null, direction: null });

  readonly currentPage = signal(1);
  readonly pageSize = signal(5);
  readonly totalItems = signal(0);
  readonly totalPages = signal(1);

  readonly selectedProduct = signal<CatalogProduct | null>(null);
  readonly drawerOpen = computed(() => this.selectedProduct() !== null);

  readonly formatPrice = formatCatalogPrice;
  readonly inventoryLabel = formatInventoryLabel;

  readonly columns: readonly TableColumn<CatalogProduct>[] = [
    { key: 'sku', header: 'SKU', sortable: true, emphasize: true },
    { key: 'name', header: 'Product & Brand', sortable: true },
    { key: 'categories', header: 'Category' },
    { key: 'price', header: 'Price', align: 'end' },
    { key: 'inventory', header: 'Stock' },
    { key: 'variations', header: 'Variations' },
    { key: 'operationalOwner', header: 'Operational Owner', sortable: true },
    { key: 'id', header: 'Details', align: 'end' }
  ];

  readonly sourceBadgeLabel = computed(() =>
    this.dataSource() === 'wordpress-rest'
      ? 'WP REST · Read-Only'
      : 'Mock Data · Read-Only'
  );

  readonly filterConfigs = computed<readonly FilterConfig[]>(() => [
    {
      id: 'category',
      label: 'Filter by category',
      value: this.categoryIdFilter(),
      options: [
        { label: 'All categories', value: '0' },
        ...this.categories().map((term) => ({ label: term.name, value: String(term.id) }))
      ]
    },
    {
      id: 'brand',
      label: 'Filter by brand (page)',
      value: this.brandSlugFilter(),
      options: [
        { label: 'All brands', value: 'all' },
        ...this.brands().map((term) => ({ label: term.name, value: term.slug }))
      ]
    },
    {
      id: 'stock',
      label: 'Filter by stock status (page)',
      value: this.stockFilter(),
      options: [
        { label: 'All stock levels', value: 'all' },
        { label: 'In Stock', value: 'instock' },
        { label: 'Low Stock (<= 10)', value: 'lowstock' },
        { label: 'Out of Stock', value: 'outofstock' },
        { label: 'On Backorder', value: 'onbackorder' }
      ]
    }
  ]);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.categoryIdFilter() !== '0' ||
      this.brandSlugFilter() !== 'all' ||
      this.stockFilter() !== 'all'
  );

  readonly displayedRows = computed(() => {
    const filtered = filterPageByBrandAndStock(
      this.pageItems(),
      this.brandSlugFilter(),
      this.stockFilter()
    );
    return sortItems(filtered, this.sort());
  });

  readonly inStockOnPageCount = computed(
    () => this.displayedRows().filter((item) => item.inventory.status === 'instock').length
  );

  readonly variationsOnPageCount = computed(() =>
    this.displayedRows().reduce((sum, item) => sum + item.variations.length, 0)
  );

  readonly effectiveLoading = computed(() => this.previewState() === 'loading' || this.loading());

  readonly effectiveForbiddenMessage = computed(() => {
    if (this.previewState() === 'forbidden') {
      return 'WordPress staff access and applicable product permissions are required to view products on this airport site.';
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
    return this.displayedRows();
  });

  ngOnInit(): void {
    void this.loadTaxonomies();
    void this.reloadCatalog();

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const rawId = params.get('id');
      if (!rawId) {
        this.selectedProduct.set(null);
        this.modalState.setPageModalOpen(false);
        return;
      }

      const parsedId = Number(rawId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        void this.loadProductDetail(parsedId);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeParamSub?.unsubscribe();
    this.modalState.setPageModalOpen(false);
  }

  private async loadTaxonomies(): Promise<void> {
    try {
      const [categories, brands] = await Promise.all([
        this.catalogService.loadCategories(),
        this.catalogService.loadBrands()
      ]);
      this.categories.set(categories);
      this.brands.set(brands);
    } catch {
      // Taxonomy failures are surfaced via the primary product request or fall back to empty lists.
    }
  }

  async reloadCatalog(): Promise<void> {
    const reqId = ++this.requestCounter;
    this.previewState.set('live');
    this.loading.set(true);
    this.errorMessage.set('');
    this.forbiddenMessage.set('');

    try {
      const result = await this.catalogService.loadProductsPage({
        page: this.currentPage(),
        perPage: this.pageSize(),
        search: this.searchQuery(),
        categoryId: Number(this.categoryIdFilter()) || 0
      });

      if (reqId !== this.requestCounter) return;

      this.pageItems.set(result.items);
      this.currentPage.set(result.page);
      this.pageSize.set(result.perPage);
      this.totalItems.set(result.total);
      this.totalPages.set(result.totalPages);
      this.dataSource.set(result.source);
      if (result.items.length > 0) {
        this.airportSiteId.set(result.items[0].airportSiteId);
      }
    } catch (error: unknown) {
      if (reqId !== this.requestCounter) return;
      this.pageItems.set([]);
      this.totalItems.set(0);
      this.totalPages.set(1);

      if (error instanceof CatalogPermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof CatalogFetchError || error instanceof CatalogNotFoundError) {
        this.errorMessage.set(error.message);
      } else {
        this.errorMessage.set('Unexpected error loading catalog data.');
      }
    } finally {
      if (reqId === this.requestCounter) {
        this.loading.set(false);
      }
    }
  }

  private async loadProductDetail(productId: number): Promise<void> {
    const existing = this.pageItems().find((item) => item.id === productId);
    if (existing) {
      this.selectedProduct.set(existing);
      this.modalState.setPageModalOpen(true);
      return;
    }

    try {
      const detail = await this.catalogService.loadProductById(productId);
      this.selectedProduct.set(detail);
      this.modalState.setPageModalOpen(true);
    } catch (error: unknown) {
      this.selectedProduct.set(null);
      this.modalState.setPageModalOpen(false);
      if (error instanceof CatalogPermissionError) {
        this.forbiddenMessage.set(error.message);
      } else if (error instanceof CatalogNotFoundError || error instanceof CatalogFetchError) {
        this.errorMessage.set(error.message);
      }
    }
  }

  onPreviewStateChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value as PreviewStateOverride;
    this.previewState.set(next);
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    void this.reloadCatalog();
  }

  onFilterChange(change: { id: string; value: string }): void {
    if (change.id === 'category') {
      this.categoryIdFilter.set(change.value);
      this.currentPage.set(1);
      void this.reloadCatalog();
      return;
    }
    if (change.id === 'brand') this.brandSlugFilter.set(change.value);
    if (change.id === 'stock') this.stockFilter.set(change.value);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.reloadCatalog();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
    void this.reloadCatalog();
  }

  resetAll(): void {
    this.previewState.set('live');
    this.searchQuery.set('');
    this.categoryIdFilter.set('0');
    this.brandSlugFilter.set('all');
    this.stockFilter.set('all');
    this.sort.set({ column: null, direction: null });
    this.currentPage.set(1);
    void this.reloadCatalog();
  }

  openProduct(product: CatalogProduct, event: Event): void {
    this.lastTriggerElement = event.currentTarget as HTMLElement | null;
    this.selectedProduct.set(product);
    this.modalState.setPageModalOpen(true);
    void this.router.navigate(['/products', product.id]);
  }

  closeProduct(): void {
    this.selectedProduct.set(null);
    this.modalState.setPageModalOpen(false);
    void this.router.navigate(['/products']);
    const trigger = this.lastTriggerElement;
    this.lastTriggerElement = null;
    if (trigger) {
      afterNextRender(() => trigger.focus(), { injector: this.injector });
    }
  }

  brandLabel(item: CatalogProduct): string {
    return item.brands.length > 0 ? item.brands.map((b) => b.name).join(', ') : 'Unbranded';
  }

  categoryLabel(item: CatalogProduct): string {
    return item.categories.length > 0 ? item.categories.map((c) => c.name).join(', ') : 'Uncategorized';
  }

  inventoryTone(inventory: CatalogInventory): BadgeTone {
    if (inventory.status === 'outofstock') return 'danger';
    if (inventory.status === 'onbackorder') return 'info';
    if (inventory.managed && inventory.quantity !== null && inventory.quantity <= 10) return 'warning';
    return 'success';
  }
}
