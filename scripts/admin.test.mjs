import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterItems, paginateItems, sortItems } from '../apps/admin/src/app/core/table-utils.ts';
import { STAFF_NAV_SECTIONS } from '../apps/admin/src/app/core/navigation.config.ts';
import {
  MOCK_CATEGORY_FULFILLMENT,
  MOCK_DASHBOARD_METRICS,
  MOCK_ORDERS,
  MOCK_PRODUCTS,
  MOCK_SHUTTLE_ROUTES,
  MOCK_SHUTTLE_SCHEDULES,
  MOCK_SHUTTLE_VEHICLES,
  MOCK_STAFF_USERS
} from '../apps/admin/src/app/core/mock-data.ts';
import {
  CatalogFetchError,
  MOCK_CATALOG_BRANDS,
  MOCK_CATALOG_CATEGORIES,
  MOCK_CATALOG_PRODUCTS,
  filterPageByBrandAndStock,
  formatCatalogPrice,
  formatInventoryLabel,
  parseCatalogProduct,
  parseCatalogProductPage,
  parseCatalogTerms,
  queryMockCatalogPage,
  resolveCatalogApiBase
} from '../apps/admin/src/app/core/catalog.adapter.ts';
import {
  MOCK_STAFF_ORDERS,
  OrderFetchError,
  countOrderUnits,
  formatFulfillmentStatusLabel,
  formatOrderDate,
  formatOrderMoney,
  formatOrderStatusLabel,
  parseOrderPage,
  parseStaffOrder,
  queryMockOrderPage,
  resolveOrdersApiBase
} from '../apps/admin/src/app/core/orders.adapter.ts';

test('table-utils filters by search query and predicates', () => {
  const result = filterItems(
    MOCK_ORDERS,
    '1048',
    ['orderNumber', 'travelerRef'],
    [(order) => order.fulfillmentStatus === 'Pending']
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].orderNumber, 'AUH-2026-1048');
});

test('table-utils sorts numeric and string fields without mutating input', () => {
  const originalFirst = MOCK_ORDERS[0].orderNumber;
  const ascending = sortItems(MOCK_ORDERS, { column: 'totalAed', direction: 'asc' });
  const descending = sortItems(MOCK_ORDERS, { column: 'totalAed', direction: 'desc' });

  assert.equal(MOCK_ORDERS[0].orderNumber, originalFirst);
  assert.ok(ascending[0].totalAed <= ascending[ascending.length - 1].totalAed);
  assert.ok(descending[0].totalAed >= descending[descending.length - 1].totalAed);
});

test('table-utils clamps pagination bounds safely', () => {
  const page = paginateItems(MOCK_ORDERS, 99, 5);
  assert.equal(page.totalItems, MOCK_ORDERS.length);
  assert.equal(page.totalPages, Math.ceil(MOCK_ORDERS.length / 5));
  assert.equal(page.currentPage, page.totalPages);
  assert.ok(page.items.length > 0 && page.items.length <= 5);

  const empty = paginateItems([], 3, 10);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.currentPage, 1);
  assert.deepEqual(empty.items, []);
});

test('staff navigation exposes all required ADM-001 routes without duplicates', () => {
  const routes = STAFF_NAV_SECTIONS.flatMap((section) => section.items.map((item) => item.route));
  const uniqueRoutes = new Set(routes);
  assert.equal(routes.length, uniqueRoutes.size);

  const required = [
    '/',
    '/management/user',
    '/products',
    '/shuttle/routes',
    '/shuttle/schedules',
    '/shuttle/vehicles',
    '/orders'
  ];
  for (const route of required) {
    assert.ok(uniqueRoutes.has(route), `Missing required route ${route}`);
  }
});

test('mock datasets are populated and exclude sensitive customer fields', () => {
  assert.ok(MOCK_DASHBOARD_METRICS.length >= 4);
  assert.ok(MOCK_ORDERS.length >= 10);
  assert.ok(MOCK_PRODUCTS.length >= 5);
  assert.ok(MOCK_SHUTTLE_ROUTES.length >= 4);
  assert.ok(MOCK_SHUTTLE_SCHEDULES.length >= 4);
  assert.ok(MOCK_SHUTTLE_VEHICLES.length >= 4);
  assert.ok(MOCK_STAFF_USERS.length >= 4);

  const serialized = JSON.stringify({
    MOCK_CATEGORY_FULFILLMENT,
    MOCK_ORDERS,
    MOCK_PRODUCTS,
    MOCK_SHUTTLE_ROUTES,
    MOCK_SHUTTLE_SCHEDULES,
    MOCK_SHUTTLE_VEHICLES,
    MOCK_STAFF_USERS
  }).toLowerCase();

  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('evaly'), false);
  assert.equal(serialized.includes('lounge'), false);
  assert.equal(serialized.includes('mixed cart'), false);
});

test('mobile RTL sidebar CSS explicitly overrides closed transform when open', async () => {
  const sidebarPath = fileURLToPath(
    new URL('../apps/admin/src/app/shared/components/sidebar/sidebar.component.ts', import.meta.url)
  );
  const content = await readFile(sidebarPath, 'utf8');

  assert.match(content, /:host-context\(\[dir='rtl'\]\)\s+\.sidebar:not\(\.mobile-open\)/);
  assert.match(content, /:host-context\(\[dir='rtl'\]\)\s+\.sidebar\.mobile-open/);
  assert.equal(/:host-context\(\[dir='rtl'\]\)\s+\.sidebar\s*\{/.test(content), false);
});

test('mobile sidebar enforces inert when closed and manages focus and Escape dismissal', async () => {
  const sidebarPath = fileURLToPath(
    new URL('../apps/admin/src/app/shared/components/sidebar/sidebar.component.ts', import.meta.url)
  );
  const topNavPath = fileURLToPath(
    new URL('../apps/admin/src/app/shared/components/top-nav/top-nav.component.ts', import.meta.url)
  );
  const appPath = fileURLToPath(
    new URL('../apps/admin/src/app/app.component.ts', import.meta.url)
  );

  const [sidebar, topNav, app] = await Promise.all([
    readFile(sidebarPath, 'utf8'),
    readFile(topNavPath, 'utf8'),
    readFile(appPath, 'utf8')
  ]);

  assert.match(sidebar, /\[attr\.inert\]="drawerInert\(\)\s*\?\s*''\s*:\s*null"/);
  assert.match(sidebar, /\[attr\.aria-hidden\]="drawerInert\(\)\s*\?\s*'true'\s*:\s*null"/);
  assert.match(sidebar, /mobileCloseBtn\(\)\?\.nativeElement\.focus\(\)/);
  assert.match(sidebar, /\(keydown\.tab\)="onTabKey\(\$event\)"/);
  assert.match(topNav, /focusMobileMenuButton\(\)/);
  assert.match(app, /\[attr\.inert\]="backgroundInert\(\)\s*\?\s*''\s*:\s*null"/);
  assert.match(app, /@HostListener\('document:keydown\.escape'\)/);
  assert.match(app, /focusMobileMenuButton\(\)/);
});

test('direction toggle is explicitly labeled as an RTL layout preview', async () => {
  const topNavPath = fileURLToPath(
    new URL('../apps/admin/src/app/shared/components/top-nav/top-nav.component.ts', import.meta.url)
  );
  const content = await readFile(topNavPath, 'utf8');

  assert.match(content, /RTL Preview/);
  assert.match(content, /\[attr\.aria-pressed\]="direction\(\)\s*===\s*'rtl'"/);
  assert.equal(content.includes('AR · RTL'), false);
});

test('catalog adapter derives WP-002 catalog base URL from data-session-url without data-catalog-url', () => {
  assert.equal(
    resolveCatalogApiBase('https://auh.example.test/wp-json/airport-commerce/v1/staff/me'),
    'https://auh.example.test/wp-json/airport-commerce/v1/staff/catalog'
  );
  assert.equal(
    resolveCatalogApiBase('/wp-json/airport-commerce/v1/staff/me/'),
    '/wp-json/airport-commerce/v1/staff/catalog'
  );
  assert.equal(
    resolveCatalogApiBase('/wp-json/airport-commerce/v1/staff/me', '/custom/catalog/'),
    '/custom/catalog'
  );
  assert.equal(resolveCatalogApiBase(null, null), null);
});

test('catalog adapter validates exact WP-002 OpenAPI ProductPage, Product, and Term schemas', () => {
  const wp002Product = {
    id: 42,
    type: 'variable',
    name: 'Duty Free Oud',
    sku: 'AUH-OUD-42',
    airportSiteId: 2,
    categories: [{ id: 10, name: 'Duty Free', slug: 'duty-free' }],
    brands: [{ id: 101, name: 'Al Diwan', slug: 'al-diwan' }],
    price: { currency: 'AED', current: '299.00', regular: '320.00', sale: '299.00' },
    inventory: { status: 'instock', quantity: 7, managed: true, backorders: 'no', purchasable: true },
    variations: [
      {
        id: 421,
        attributes: { size: '50ml' },
        sku: 'AUH-OUD-42-50',
        price: { currency: 'AED', current: '299.00', regular: '320.00', sale: '299.00' },
        inventory: { status: 'instock', quantity: 7, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  };

  const parsedProduct = parseCatalogProduct(wp002Product);
  assert.equal(parsedProduct.id, 42);
  assert.equal(parsedProduct.operationalOwner, null);
  assert.equal(formatCatalogPrice(parsedProduct.price), 'AED 299.00');
  assert.equal(formatInventoryLabel(parsedProduct.inventory), 'Low Stock');

  const parsedPage = parseCatalogProductPage({
    items: [wp002Product],
    page: 2,
    perPage: 20,
    total: 45,
    totalPages: 3
  });
  assert.equal(parsedPage.page, 2);
  assert.equal(parsedPage.total, 45);
  assert.equal(parsedPage.totalPages, 3);
  assert.equal(parsedPage.items.length, 1);

  assert.equal(parseCatalogTerms(MOCK_CATALOG_CATEGORIES).length, MOCK_CATALOG_CATEGORIES.length);
  assert.equal(parseCatalogTerms(MOCK_CATALOG_BRANDS).length, MOCK_CATALOG_BRANDS.length);

  assert.throws(() => parseCatalogProductPage({ items: [{ id: 'not-a-number' }], page: 1, perPage: 20, total: 1, totalPages: 1 }), CatalogFetchError);
  assert.throws(() => parseCatalogProduct(null), CatalogFetchError);
  assert.throws(() => parseCatalogTerms({}), CatalogFetchError);
});

test('catalog pagination and brand/stock page filters operate cleanly on WP-002 model', () => {
  const page1 = queryMockCatalogPage({ page: 1, perPage: 5, search: '', categoryId: 0 });
  const page2 = queryMockCatalogPage({ page: 2, perPage: 5, search: '', categoryId: 0 });
  assert.equal(page1.items.length, 5);
  assert.equal(page2.items.length, 5);
  assert.equal(page1.total, MOCK_CATALOG_PRODUCTS.length);
  assert.equal(page1.totalPages, 2);
  assert.notEqual(page1.items[0].id, page2.items[0].id);

  const shuttleOnly = queryMockCatalogPage({ page: 1, perPage: 20, search: '', categoryId: 30 });
  assert.ok(shuttleOnly.items.length >= 2);
  assert.ok(shuttleOnly.items.every((p) => p.categories.some((c) => c.id === 30)));

  const outOfStockMobility = filterPageByBrandAndStock(shuttleOnly.items, 'auh-ground-mobility', 'outofstock');
  assert.equal(outOfStockMobility.length, 1);
  assert.equal(outOfStockMobility[0].id, 1010);
});

test('admin styles consume approved Zayed V2 design tokens', async () => {
  const stylesPath = fileURLToPath(new URL('../apps/admin/src/styles.css', import.meta.url));
  const styles = await readFile(stylesPath, 'utf8');
  assert.match(styles, /var\(--color-brand-700/);
  assert.match(styles, /var\(--color-action-700/);
  assert.match(styles, /var\(--color-surface-muted/);
});

test('orders adapter derives WP-003 orders base URL from data-session-url', () => {
  assert.equal(
    resolveOrdersApiBase('https://auh.example.test/wp-json/airport-commerce/v1/staff/me'),
    'https://auh.example.test/wp-json/airport-commerce/v1/staff/orders'
  );
  assert.equal(
    resolveOrdersApiBase('/wp-json/airport-commerce/v1/staff/me/'),
    '/wp-json/airport-commerce/v1/staff/orders'
  );
  assert.equal(
    resolveOrdersApiBase('/wp-json/airport-commerce/v1/staff/me', '/custom/orders/'),
    '/custom/orders'
  );
  assert.equal(resolveOrdersApiBase(null, null), null);
});

test('orders adapter validates exact WP-003 orders-v1.yaml fixtures including nullables and extension statuses', () => {
  const minimalWp003Order = {
    id: 501,
    number: '501',
    createdAt: null,
    status: 'awaiting-pickup',
    fulfillmentStatus: null,
    currency: 'AED',
    total: '199.50',
    lineItems: [
      { id: 11, productId: 42, name: 'Duty Free Oud', quantity: 2, total: '199.50' }
    ]
  };

  const parsedOrder = parseStaffOrder(minimalWp003Order);
  assert.equal(parsedOrder.id, 501);
  assert.equal(parsedOrder.number, '501');
  assert.equal(parsedOrder.createdAt, null);
  assert.equal(parsedOrder.fulfillmentStatus, null);
  assert.equal(formatOrderDate(parsedOrder.createdAt), '—');
  assert.equal(formatOrderStatusLabel(parsedOrder.status), 'Awaiting Pickup');
  assert.equal(formatFulfillmentStatusLabel(parsedOrder.fulfillmentStatus), 'Not tracked');
  assert.equal(formatOrderMoney(parsedOrder.currency, parsedOrder.total), 'AED 199.50');
  assert.equal(countOrderUnits(parsedOrder), 2);

  const parsedPage = parseOrderPage({
    items: [minimalWp003Order],
    page: 1,
    perPage: 20,
    total: 12,
    totalPages: 1
  });
  assert.equal(parsedPage.items.length, 1);
  assert.equal(parsedPage.total, 12);

  assert.throws(() => parseStaffOrder({ id: 'bad' }), OrderFetchError);
  assert.throws(() => parseOrderPage({ items: [{}], page: 1, perPage: 5, total: 1, totalPages: 1 }), OrderFetchError);
});

test('orders mock query filters by status, fulfillment_status, and search and excludes sensitive PII', () => {
  const pendingPage = queryMockOrderPage({ page: 1, perPage: 5, search: '', status: 'pending', fulfillmentStatus: 'all' });
  assert.ok(pendingPage.items.length >= 1);
  assert.ok(pendingPage.items.every((o) => o.status === 'pending'));

  const partialFulfillment = queryMockOrderPage({
    page: 1,
    perPage: 5,
    search: '',
    status: 'all',
    fulfillmentStatus: 'partially_fulfilled'
  });
  assert.equal(partialFulfillment.items.length, 1);
  assert.equal(partialFulfillment.items[0].id, 2047);

  const byItemName = queryMockOrderPage({ page: 1, perPage: 5, search: 'Yas Island', status: 'all', fulfillmentStatus: 'all' });
  assert.equal(byItemName.items.length, 1);
  assert.equal(byItemName.items[0].id, 2047);

  const serialized = JSON.stringify(MOCK_STAFF_ORDERS).toLowerCase();
  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('evaly'), false);
});

test('admin source code never uses localStorage or sessionStorage', async () => {
  const adminSrc = fileURLToPath(new URL('../apps/admin/src', import.meta.url));
  const files = [];

  async function walk(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (/\.(ts|html|css)$/.test(entry.name)) {
        files.push(fullPath);
      }
    }
  }

  await walk(adminSrc);
  assert.ok(files.length > 0);

  for (const file of files) {
    const content = await readFile(file, 'utf8');
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${file}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${file}`);
  }
});
