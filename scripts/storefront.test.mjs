import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHomepageContent } from '../apps/storefront/src/lib/adapters/homepage-adapter.ts';
import {
  getAllProductSlugs,
  getCatalogProducts,
  getProductBySlug,
  queryCatalog,
} from '../apps/storefront/src/lib/adapters/catalog-adapter.ts';
import {
  createPublicCatalogAdapter,
  MockPublicCatalogAdapter,
  PendingGraphQLCatalogAdapter,
  resolveCatalogAdapterMode,
  withCatalogTimeout,
} from '../apps/storefront/src/lib/adapters/public-catalog.ts';
import { primaryNavigation, footerLegalLinks } from '../apps/storefront/src/data/navigation.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontPublic = join(repoRoot, 'apps', 'storefront', 'public');
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src');

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

test('homepage adapter returns bilingual mock content with local /assets paths and wired catalog links', async () => {
  for (const locale of ['en', 'ar']) {
    const content = await getHomepageContent(locale);
    assert.equal(content.locale, locale);
    assert.equal(content.isMockData, true);
    assert.ok(content.campaigns.length >= 3);
    assert.ok(content.categories.length >= 4);
    assert.ok(content.featuredProducts.length >= 6);
    assert.ok(content.shuttleServices.length >= 3);
    assert.ok(content.brands.length >= 6);

    for (const product of content.featuredProducts) {
      assert.ok(
        product.href.startsWith('/shopping/product/'),
        `Homepage product should link to PDP, got ${product.href}`,
      );
    }

    for (const cat of content.categories) {
      assert.ok(
        cat.href.startsWith('/shopping?category='),
        `Homepage category should link to /shopping?category=, got ${cat.href}`,
      );
    }

    const assetUrls = [
      ...content.campaigns.map((c) => c.image),
      ...content.categories.map((c) => c.image),
      ...content.featuredProducts.map((p) => p.image),
      ...content.brands.map((b) => b.logo),
      content.featurePromo.image,
    ];

    for (const url of assetUrls) {
      assert.ok(url.startsWith('/assets/'), `Expected local /assets/ URL, got ${url}`);
      assert.equal(url.includes('figma.com'), false, `Temporary Figma URL forbidden: ${url}`);
      const diskPath = join(storefrontPublic, url.replace(/^\//, ''));
      assert.equal(existsSync(diskPath), true, `Missing asset on disk: ${diskPath}`);
    }
  }
});

test('catalog adapter supports category/brand filters, search, sorting, pagination, stock states, and PDP lookup', () => {
  const slugs = getAllProductSlugs();
  assert.ok(slugs.length >= 8);

  for (const locale of ['en', 'ar']) {
    const all = getCatalogProducts(locale);
    const stockStates = new Set(all.map((p) => p.stockStatus));
    assert.ok(stockStates.has('in_stock'));
    assert.ok(stockStates.has('low_stock'));
    assert.ok(stockStates.has('out_of_stock'));

    const page1 = queryCatalog(locale, { page: 1, pageSize: 6 });
    const page2 = queryCatalog(locale, { page: 2, pageSize: 6 });
    assert.equal(page1.items.length, 6);
    assert.equal(page1.totalPages, 2);
    assert.equal(page2.items.length, all.length - 6);

    const fragrance = queryCatalog(locale, { category: 'fragrance' });
    assert.ok(fragrance.totalItems >= 3);
    assert.ok(fragrance.items.every((p) => p.category === 'fragrance'));

    const alcohol = queryCatalog(locale, { category: 'alcohol' });
    assert.ok(alcohol.totalItems >= 3);
    assert.ok(alcohol.items.every((p) => p.category === 'alcohol' && p.ageRestricted));

    const byBrand = queryCatalog(locale, { brand: 'chivas' });
    assert.equal(byBrand.totalItems, 1);
    assert.equal(byBrand.items[0].slug, 'chivas-regal-12');

    const bySku = queryCatalog(locale, { q: 'MB-SO-125' });
    assert.equal(bySku.totalItems, 1);
    assert.equal(bySku.items[0].slug, 'montblanc-star-oud');

    const priceAsc = queryCatalog(locale, { sort: 'price-asc', pageSize: 20 });
    for (let i = 1; i < priceAsc.items.length; i += 1) {
      assert.ok(priceAsc.items[i].price >= priceAsc.items[i - 1].price);
    }

    const empty = queryCatalog(locale, { q: 'nonexistent-query-xyz' });
    assert.equal(empty.totalItems, 0);
    assert.equal(empty.items.length, 0);

    const pdp = getProductBySlug(locale, 'montblanc-star-oud');
    assert.ok(pdp);
    assert.ok(pdp.gallery.length >= 2);
    assert.ok(pdp.specs.length >= 4);
    for (const img of pdp.gallery) {
      const diskPath = join(storefrontPublic, img.replace(/^\//, ''));
      assert.equal(existsSync(diskPath), true, `Missing gallery asset: ${diskPath}`);
    }

    assert.equal(getProductBySlug(locale, 'does-not-exist'), null);
  }
});

test('navigation uses root-relative fragment links so nested pages resolve cleanly', () => {
  const allItems = [
    ...primaryNavigation.flatMap((category) => [
      { label: category.label, href: category.href, available: category.available },
      ...category.items,
    ]),
    ...footerLegalLinks,
  ];
  for (const item of allItems) {
    if (item.available) {
      assert.equal(
        item.href.startsWith('#'),
        false,
        `Available nav item "${item.label}" must use root-relative /#... instead of bare fragment ${item.href}`,
      );
      assert.ok(
        item.href === '/' ||
          item.href.startsWith('/#') ||
          item.href === '/shopping' ||
          item.href.startsWith('/shopping?'),
        `Available nav item "${item.label}" points to unimplemented route: ${item.href}`,
      );
    }
  }
});

test('storefront source preserves Pages Router, no hardcoded production canonical, RTL sync, and focus traps', () => {
  const files = walkFiles(storefrontSrc);
  assert.ok(files.length > 0);
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    assert.equal(content.includes('next/navigation'), false, `App Router hook found in ${file}`);
    assert.equal(content.includes('localStorage'), false, `localStorage found in ${file}`);
    assert.equal(content.includes('sessionStorage'), false, `sessionStorage found in ${file}`);
    assert.equal(content.includes('figma.com/api/mcp/asset'), false, `Temp Figma URL found in ${file}`);
    assert.equal(
      content.includes('zayedinternationalairport.ae'),
      false,
      `Hardcoded production origin found in ${file}`,
    );
  }

  const appSource = readFileSync(join(storefrontSrc, 'pages', '_app.tsx'), 'utf8');
  assert.ok(appSource.includes('document.documentElement.dir'), '_app.tsx must sync document.documentElement.dir');
  assert.ok(appSource.includes('document.documentElement.lang'), '_app.tsx must sync document.documentElement.lang');

  const searchSource = readFileSync(
    join(storefrontSrc, 'components', 'layout', 'Search', 'SiteSearchOverlay.tsx'),
    'utf8',
  );
  const mobileSource = readFileSync(
    join(storefrontSrc, 'components', 'layout', 'Header', 'MobileMenu.tsx'),
    'utf8',
  );
  assert.ok(searchSource.includes('useFocusTrap'), 'SiteSearchOverlay must use useFocusTrap');
  assert.ok(mobileSource.includes('useFocusTrap'), 'MobileMenu must use useFocusTrap');

  // FE-003 guard: do not invent GraphQL product queries while possibleTypes.json is empty
  const adapterSource = readFileSync(
    join(storefrontSrc, 'lib', 'adapters', 'public-catalog.ts'),
    'utf8',
  );
  assert.equal(adapterSource.includes('gql`'), false, 'Do not invent GraphQL queries before schema verification');

  // FE-003 guard: /shopping must delegate search, filter, sort, and pagination to the adapter via getServerSideProps
  const shoppingSource = readFileSync(
    join(storefrontSrc, 'pages', 'shopping', 'index.tsx'),
    'utf8',
  );
  assert.ok(shoppingSource.includes('getServerSideProps'), '/shopping must use getServerSideProps for adapter-level queries');
  assert.equal(shoppingSource.includes('pageSize: 24'), false, '/shopping must not fetch a fixed 24-item slice for local pagination');
});

test('FE-003 PublicCatalogAdapter mock mode returns authoritative price and availability snapshots', async () => {
  const adapter = createPublicCatalogAdapter('mock');
  assert.equal(adapter.mode, 'mock');
  assert.equal(resolveCatalogAdapterMode(undefined), 'mock');
  assert.equal(resolveCatalogAdapterMode('live'), 'live');
  assert.equal(resolveCatalogAdapterMode('unknown'), 'mock');

  for (const locale of ['en', 'ar']) {
    const listRes = await adapter.listProducts(locale, { page: 1, pageSize: 6 });
    assert.equal(listRes.ok, true);
    assert.equal(listRes.source, 'mock');
    assert.equal(listRes.isMockData, true);
    assert.equal(listRes.data.items.length, 6);

    for (const item of listRes.data.items) {
      assert.equal(item.priceSnapshot.currency, 'AED');
      assert.ok(item.priceSnapshot.current > 0);
      assert.ok(item.priceSnapshot.regular >= item.priceSnapshot.current);
      if (item.priceSnapshot.sale != null) {
        assert.equal(item.priceSnapshot.sale, item.priceSnapshot.current);
      }
      assert.equal(item.availability.purchasable, item.availability.status !== 'out_of_stock');
    }

    const pdpRes = await adapter.getProductBySlug(locale, 'montblanc-star-oud');
    assert.equal(pdpRes.ok, true);
    assert.ok(pdpRes.data);
    assert.equal(pdpRes.data.slug, 'montblanc-star-oud');

    const missingRes = await adapter.getProductBySlug(locale, 'does-not-exist');
    assert.equal(missingRes.ok, true);
    assert.equal(missingRes.data, null);

    const catsRes = await adapter.listCategories(locale);
    assert.equal(catsRes.ok, true);
    assert.equal(catsRes.data.length, 2);

    const brandsRes = await adapter.listBrands(locale);
    assert.equal(brandsRes.ok, true);
    assert.ok(brandsRes.data.length >= 6);
  }
});

test('FE-003 PublicCatalogAdapter live mode fails closed and timeout/error states return typed results', async () => {
  const liveAdapter = createPublicCatalogAdapter('live');
  assert.ok(liveAdapter instanceof PendingGraphQLCatalogAdapter);
  const liveList = await liveAdapter.listProducts('en');
  assert.equal(liveList.ok, false);
  assert.equal(liveList.source, 'live');
  assert.equal(liveList.isMockData, false);
  assert.equal(liveList.error.code, 'SCHEMA_NOT_VERIFIED');
  assert.equal(liveList.error.retryable, false);

  const slowAdapter = new MockPublicCatalogAdapter({ simulatedDelayMs: 80 });
  const timeoutRes = await slowAdapter.listProducts('en', {}, { timeoutMs: 15 });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.error.code, 'TIMEOUT');
  assert.equal(timeoutRes.error.retryable, true);

  const failingAdapter = new MockPublicCatalogAdapter({ simulateError: 'UNAVAILABLE' });
  const unavailableRes = await failingAdapter.getProductBySlug('en', 'montblanc-star-oud');
  assert.equal(unavailableRes.ok, false);
  assert.equal(unavailableRes.error.code, 'UNAVAILABLE');
  assert.equal(unavailableRes.error.retryable, true);

  await assert.rejects(
    () => withCatalogTimeout(() => new Promise((r) => setTimeout(r, 60)), 10),
    (err) => err && err.code === 'TIMEOUT',
  );

  // Verify abort listener is cleaned up in finally after successful completion
  let added = 0;
  let removed = 0;
  const fakeSignal = {
    aborted: false,
    addEventListener(type, fn) {
      if (type === 'abort' && typeof fn === 'function') added += 1;
    },
    removeEventListener(type, fn) {
      if (type === 'abort' && typeof fn === 'function') removed += 1;
    },
  };
  const okValue = await withCatalogTimeout(async () => 'ok', 1000, fakeSignal);
  assert.equal(okValue, 'ok');
  assert.equal(added, 1);
  assert.equal(removed, 1);
});
