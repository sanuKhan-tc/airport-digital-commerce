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
