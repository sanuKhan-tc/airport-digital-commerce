import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createPublicCatalogAdapter } from '../apps/storefront/src/lib/adapters/public-catalog.ts';
import { LivePublicCatalogAdapter } from '../apps/storefront/src/lib/adapters/live-catalog-adapter.ts';
import {
  isVerifiedCatalogSchemaEvidence,
  mapStockStatusFromWoo,
  mapVerifiedCatalogPage,
  mapVerifiedCatalogRecordToProduct,
  parseAuthoritativePriceAmount,
  sanitizeCatalogImageUrl,
  validateCatalogBrands,
  validateCatalogCategories,
} from '../apps/storefront/src/lib/adapters/live-catalog-mapper.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontRoot = join(repoRoot, 'apps', 'storefront');

/**
 * SYNTHETIC SCHEMA FIXTURES (NOT LIVE WORDPRESS / WPGRAPHQL EVIDENCE).
 * Used exclusively to verify FE-014 adapter mapping, airport isolation,
 * timeout/cancellation handling, and fail-closed schema gates before OPS-005.
 */
const SYNTHETIC_OPS_005_SCHEMA_FIXTURE = {
  possibleTypes: {
    Product: ['SimpleProduct', 'VariableProduct'],
    ProductVariation: ['SimpleProductVariation'],
  },
  verifiedByOps005: true,
  wpGraphqlVersion: '0.0.0-synthetic-fixture',
  wooGraphqlVersion: '0.0.0-synthetic-fixture',
};

function createSyntheticProductRecord(overrides = {}) {
  return {
    id: 'syn-prod-101',
    slug: 'synthetic-amber-oud-100ml',
    sku: 'SYN-OUD-100',
    airportSiteId: 2,
    name: 'Synthetic Amber Oud 100ml',
    brand: 'Synthetic Maison',
    brandSlug: 'synthetic-maison',
    category: 'fragrance',
    categoryLabel: 'Fragrance',
    currency: 'AED',
    currentPrice: '420.00',
    regularPrice: '480.00',
    salePrice: '420.00',
    wooStockStatus: 'instock',
    stockQuantity: 12,
    manageStock: true,
    purchasable: true,
    image: '/assets/products/montblanc.png',
    gallery: ['/assets/products/montblanc.png', 'https://cdn.example.test/products/oud-2.png'],
    description: 'Synthetic fixture fragrance record for FE-014 adapter testing.',
    highlights: ['100ml Eau de Parfum', 'Terminal A Duty Free'],
    specs: [{ label: 'Volume', value: '100 ml' }],
    collectionNote: 'Terminal A Departures pickup',
    badge: 'Exclusive',
    featured: true,
    ...overrides,
  };
}

function createSyntheticTransport(overrides = {}) {
  const baseRecord = createSyntheticProductRecord();
  const secondRecord = createSyntheticProductRecord({
    id: 'syn-prod-102',
    slug: 'synthetic-oud-mini-50ml',
    sku: 'SYN-OUD-50',
    name: 'Synthetic Oud Mini 50ml',
    currentPrice: '210.00',
    regularPrice: '210.00',
    salePrice: null,
    stockQuantity: 3,
  });

  return {
    async fetchProductsPage(locale, airportSiteId, query = {}) {
      const all = [baseRecord, secondRecord];
      const filtered = all.filter((item) => {
        if (query.category && query.category !== 'all' && item.category !== query.category) {
          return false;
        }
        if (query.brand && item.brandSlug !== query.brand) return false;
        if (query.search && !item.name.toLowerCase().includes(query.search.toLowerCase())) {
          return false;
        }
        return true;
      });
      const pageSize = query.pageSize ?? 12;
      const page = query.page ?? 1;
      const start = (page - 1) * pageSize;
      const items = filtered.slice(start, start + pageSize);

      return {
        airportSiteId,
        locale,
        items,
        totalItems: filtered.length,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
        availableBrands: [{ id: 'brand-syn-maison', slug: 'synthetic-maison', name: 'Synthetic Maison', count: 2 }],
        categories: [
          {
            id: 'fragrance',
            label: locale === 'ar' ? 'العطور' : 'Fragrance',
            description: 'Synthetic fragrance category',
            image: '/assets/products/montblanc.png',
            count: 2,
          },
        ],
      };
    },
    async fetchProductBySlug(_locale, _airportSiteId, slug) {
      if (slug === baseRecord.slug) return baseRecord;
      if (slug === secondRecord.slug) return secondRecord;
      return null;
    },
    async fetchCategories(locale) {
      return [
        {
          id: 'fragrance',
          label: locale === 'ar' ? 'العطور' : 'Fragrance',
          description: 'Synthetic fragrance category',
          image: '/assets/products/montblanc.png',
          count: 2,
        },
      ];
    },
    async fetchBrands() {
      return [{ id: 'brand-syn-maison', slug: 'synthetic-maison', name: 'Synthetic Maison', count: 2 }];
    },
    async fetchRelatedProducts() {
      return [secondRecord];
    },
    async fetchProductSlugs() {
      return [baseRecord.slug, secondRecord.slug];
    },
    ...overrides,
  };
}

test('FE-014: default live adapter fails closed with SCHEMA_NOT_VERIFIED when OPS-005 schema is absent', async () => {
  const adapter = createPublicCatalogAdapter('live');
  assert.equal(adapter.mode, 'live');

  const pageRes = await adapter.listProducts('en');
  assert.equal(pageRes.ok, false);
  assert.equal(pageRes.source, 'live');
  assert.equal(pageRes.isMockData, false);
  assert.equal(pageRes.error.code, 'SCHEMA_NOT_VERIFIED');
  assert.equal(pageRes.error.retryable, false);

  const detailRes = await adapter.getProductBySlug('en', 'montblanc-star-oud');
  assert.equal(detailRes.ok, false);
  assert.equal(detailRes.error.code, 'SCHEMA_NOT_VERIFIED');

  const catRes = await adapter.listCategories('ar');
  assert.equal(catRes.ok, false);
  assert.equal(catRes.error.code, 'SCHEMA_NOT_VERIFIED');
});

test('FE-014: schema evidence gate rejects empty possibleTypes or unverified flag', () => {
  const possibleTypes = JSON.parse(
    readFileSync(join(storefrontRoot, 'possibleTypes.json'), 'utf8'),
  );
  assert.deepEqual(possibleTypes, {}, 'possibleTypes.json must remain empty until OPS-005');
  assert.equal(isVerifiedCatalogSchemaEvidence({ possibleTypes, verifiedByOps005: false }), false);
  assert.equal(isVerifiedCatalogSchemaEvidence({ possibleTypes, verifiedByOps005: true }), false);
  assert.equal(
    isVerifiedCatalogSchemaEvidence({
      possibleTypes: { Product: ['SimpleProduct'] },
      verifiedByOps005: false,
    }),
    false,
  );
  assert.equal(isVerifiedCatalogSchemaEvidence(SYNTHETIC_OPS_005_SCHEMA_FIXTURE), true);
});

test('FE-014: LivePublicCatalogAdapter maps synthetic verified fixture responses for EN/AR listing, detail, 404 null, brands and related items', async () => {
  const adapter = new LivePublicCatalogAdapter({
    airportSiteId: 2,
    schemaEvidence: SYNTHETIC_OPS_005_SCHEMA_FIXTURE,
    transport: createSyntheticTransport(),
  });

  const enPage = await adapter.listProducts('en', { category: 'fragrance', search: 'Amber', page: 1, pageSize: 1 });
  assert.equal(enPage.ok, true);
  assert.equal(enPage.isMockData, false);
  assert.equal(enPage.data.totalItems, 1);
  assert.equal(enPage.data.items.length, 1);
  assert.equal(enPage.data.items[0].priceSnapshot.currency, 'AED');
  assert.equal(enPage.data.items[0].priceSnapshot.current, 420);
  assert.equal(enPage.data.items[0].priceSnapshot.regular, 480);
  assert.equal(enPage.data.items[0].priceSnapshot.sale, 420);
  assert.equal(enPage.data.items[0].availability.status, 'in_stock');
  assert.equal(enPage.data.items[0].availability.purchasable, true);

  const arPage = await adapter.listProducts('ar');
  assert.equal(arPage.ok, true);
  assert.equal(arPage.data.locale, 'ar');
  assert.equal(arPage.data.categories[0].label, 'العطور');

  const detail = await adapter.getProductBySlug('en', 'synthetic-amber-oud-100ml');
  assert.equal(detail.ok, true);
  assert.equal(detail.data?.slug, 'synthetic-amber-oud-100ml');
  assert.equal(detail.data?.href, '/shopping/product/synthetic-amber-oud-100ml');

  // Unknown slug returns { ok: true, data: null } so Next.js PDP returns HTTP 404
  const unknown = await adapter.getProductBySlug('en', 'does-not-exist');
  assert.equal(unknown.ok, true);
  assert.equal(unknown.data, null);

  const related = await adapter.getRelatedProducts('en', detail.data, 3);
  assert.equal(related.ok, true);
  assert.equal(related.data.length, 1);
  assert.equal(related.data[0].availability.status, 'low_stock');

  const slugs = await adapter.listProductSlugs();
  assert.equal(slugs.ok, true);
  assert.deepEqual(slugs.data, ['synthetic-amber-oud-100ml', 'synthetic-oud-mini-50ml']);
});

test('FE-014: airport-specific isolation rejects cross-airport catalog pages, products, and related items', async () => {
  const crossAirportRecord = createSyntheticProductRecord({ airportSiteId: 99 });
  const adapter = new LivePublicCatalogAdapter({
    airportSiteId: 2,
    schemaEvidence: SYNTHETIC_OPS_005_SCHEMA_FIXTURE,
    transport: createSyntheticTransport({
      async fetchProductsPage(locale) {
        return {
          airportSiteId: 2,
          locale,
          items: [crossAirportRecord],
          totalItems: 1,
          page: 1,
          pageSize: 12,
          totalPages: 1,
          availableBrands: [],
          categories: [],
        };
      },
      async fetchProductBySlug() {
        return crossAirportRecord;
      },
      async fetchRelatedProducts() {
        return [crossAirportRecord];
      },
    }),
  });

  const pageRes = await adapter.listProducts('en');
  assert.equal(pageRes.ok, false);
  assert.equal(pageRes.error.code, 'INVALID_RESPONSE');

  const detailRes = await adapter.getProductBySlug('en', 'synthetic-amber-oud-100ml');
  assert.equal(detailRes.ok, false);
  assert.equal(detailRes.error.code, 'INVALID_RESPONSE');

  const validProduct = mapVerifiedCatalogRecordToProduct(createSyntheticProductRecord(), 2);
  assert.ok(validProduct);
  const relRes = await adapter.getRelatedProducts('en', validProduct, 3);
  assert.equal(relRes.ok, false);
  assert.equal(relRes.error.code, 'INVALID_RESPONSE');
});

test('FE-014: mapper enforces safe image URLs, authoritative currency/price, and Woo stock mapping', () => {
  assert.equal(parseAuthoritativePriceAmount('123.456'), 123.46);
  assert.equal(parseAuthoritativePriceAmount(-10), null);
  assert.equal(parseAuthoritativePriceAmount('NaN'), null);

  assert.equal(mapStockStatusFromWoo('outofstock', 10, true), 'out_of_stock');
  assert.equal(mapStockStatusFromWoo('onbackorder', 10, true), 'low_stock');
  assert.equal(mapStockStatusFromWoo('instock', 0, true), 'out_of_stock');
  assert.equal(mapStockStatusFromWoo('instock', 4, true), 'low_stock');
  assert.equal(mapStockStatusFromWoo('instock', 20, true), 'in_stock');

  assert.equal(sanitizeCatalogImageUrl('/assets/products/a.png'), '/assets/products/a.png');
  assert.equal(sanitizeCatalogImageUrl('https://cdn.example.test/a.png'), 'https://cdn.example.test/a.png');
  assert.equal(sanitizeCatalogImageUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeCatalogImageUrl('https://www.figma.com/file/temp.png'), null);
  assert.equal(sanitizeCatalogImageUrl('http://insecure.example.test/a.png'), null);

  const badCurrency = mapVerifiedCatalogRecordToProduct(
    createSyntheticProductRecord({ currency: 'aed' }),
    2,
  );
  assert.equal(badCurrency, null);

  const badImage = mapVerifiedCatalogRecordToProduct(
    createSyntheticProductRecord({ image: 'https://www.figma.com/temp-asset.png' }),
    2,
  );
  assert.equal(badImage, null);

  const mismatchedPage = mapVerifiedCatalogPage(
    {
      airportSiteId: 5,
      locale: 'en',
      items: [],
      totalItems: 0,
      page: 1,
      pageSize: 12,
      totalPages: 1,
      availableBrands: [],
      categories: [],
    },
    2,
  );
  assert.equal(mismatchedPage, null);
});

test('FE-014: timeout and AbortSignal cancellation classify errors safely and abort transport signal', async () => {
  let transportSignalAborted = false;
  const stallingTransport = createSyntheticTransport({
    fetchProductsPage(_locale, _airportSiteId, _query, signal) {
      return new Promise((_resolve, reject) => {
        signal?.addEventListener(
          'abort',
          () => {
            transportSignalAborted = true;
            reject(new Error('aborted'));
          },
          { once: true },
        );
      });
    },
  });

  const adapter = new LivePublicCatalogAdapter({
    airportSiteId: 2,
    schemaEvidence: SYNTHETIC_OPS_005_SCHEMA_FIXTURE,
    transport: stallingTransport,
  });

  const timedOut = await adapter.listProducts('en', {}, { timeoutMs: 25 });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.error.code, 'TIMEOUT');
  assert.equal(timedOut.error.retryable, true);
  assert.equal(transportSignalAborted, true, 'Timeout must abort inner transport AbortController');

  transportSignalAborted = false;
  const external = new AbortController();
  const promise = adapter.listProducts('en', {}, { timeoutMs: 5000, signal: external.signal });
  setTimeout(() => external.abort(), 15);
  const cancelled = await promise;
  assert.equal(cancelled.ok, false);
  assert.equal(cancelled.error.code, 'UNAVAILABLE');
  assert.equal(transportSignalAborted, true, 'External abort must propagate to inner transport');
});

test('FE-014: P2 regression — rejects unsupported stock statuses, invalid inventory, malformed prices, and invalid pagination/taxonomy metadata', async () => {
  // 1. Unsupported WooCommerce stock statuses must NOT fall through to in_stock
  assert.equal(mapStockStatusFromWoo('discontinued', 10, true), null);
  assert.equal(mapStockStatusFromWoo('', 10, true), null);
  assert.equal(mapStockStatusFromWoo('IN_STOCK', 10, true), null);
  assert.equal(mapStockStatusFromWoo(null, 10, true), null);
  assert.equal(mapStockStatusFromWoo(undefined, 10, true), null);

  // 2. Invalid inventory values must be rejected
  assert.equal(mapStockStatusFromWoo('instock', -1, true), null);
  assert.equal(mapStockStatusFromWoo('instock', 2.5, true), null);
  assert.equal(mapStockStatusFromWoo('instock', Number.NaN, true), null);
  assert.equal(mapStockStatusFromWoo('instock', '5', true), null);
  assert.equal(mapStockStatusFromWoo('instock', 5, 'yes'), null);

  assert.equal(
    mapVerifiedCatalogRecordToProduct(
      createSyntheticProductRecord({ wooStockStatus: 'unknown_status' }),
      2,
    ),
    null,
  );
  assert.equal(
    mapVerifiedCatalogRecordToProduct(
      createSyntheticProductRecord({ stockQuantity: -3 }),
      2,
    ),
    null,
  );
  assert.equal(
    mapVerifiedCatalogRecordToProduct(
      createSyntheticProductRecord({ stockQuantity: 1.25 }),
      2,
    ),
    null,
  );

  // 3. Whitespace-only and malformed decimal price strings must NOT become 0
  assert.equal(parseAuthoritativePriceAmount(''), null);
  assert.equal(parseAuthoritativePriceAmount('   '), null);
  assert.equal(parseAuthoritativePriceAmount('\t\n'), null);
  assert.equal(parseAuthoritativePriceAmount('-10.00'), null);
  assert.equal(parseAuthoritativePriceAmount('12.34abc'), null);
  assert.equal(parseAuthoritativePriceAmount('1e5'), null);
  assert.equal(parseAuthoritativePriceAmount('0x10'), null);
  assert.equal(parseAuthoritativePriceAmount('.50'), null);
  assert.equal(parseAuthoritativePriceAmount('50.'), null);
  assert.equal(parseAuthoritativePriceAmount(true), null);
  assert.equal(parseAuthoritativePriceAmount('0'), 0);
  assert.equal(parseAuthoritativePriceAmount(' 420.50 '), 420.5);

  assert.equal(
    mapVerifiedCatalogRecordToProduct(
      createSyntheticProductRecord({ currentPrice: '   ' }),
      2,
    ),
    null,
  );
  assert.equal(
    mapVerifiedCatalogRecordToProduct(
      createSyntheticProductRecord({ salePrice: '   ' }),
      2,
    ),
    null,
  );

  // 4. Invalid pagination metadata must fail closed
  const validPage = {
    airportSiteId: 2,
    locale: 'en',
    items: [createSyntheticProductRecord()],
    totalItems: 1,
    page: 1,
    pageSize: 12,
    totalPages: 1,
    availableBrands: [{ id: 'brand-syn-maison', slug: 'synthetic-maison', name: 'Synthetic Maison', count: 1 }],
    categories: [
      {
        id: 'fragrance',
        label: 'Fragrance',
        description: 'Synthetic fragrance category',
        image: '/assets/products/montblanc.png',
        count: 1,
      },
    ],
  };
  assert.ok(mapVerifiedCatalogPage(validPage, 2));
  assert.equal(mapVerifiedCatalogPage({ ...validPage, page: 0 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, pageSize: 0 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, totalItems: -1 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, totalPages: 0 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, page: 2, totalPages: 1 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, totalItems: 25, pageSize: 12, totalPages: 1 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, totalItems: 0 }, 2), null);
  assert.equal(mapVerifiedCatalogPage({ ...validPage, locale: 'fr' }, 2), null);

  // 5. Invalid taxonomy metadata must fail closed in page mapping and adapter calls
  assert.equal(validateCatalogBrands('not-an-array'), null);
  assert.equal(validateCatalogBrands([{ id: '   ', slug: 'brand', name: 'Brand', count: 1 }]), null);
  assert.equal(validateCatalogBrands([{ id: 'b1', slug: '  ', name: 'Brand', count: 1 }]), null);
  assert.equal(validateCatalogBrands([{ id: 'b1', slug: 'brand', name: 'Brand', count: -1 }]), null);
  assert.equal(validateCatalogBrands([{ id: 'b1', slug: 'brand', name: 'Brand', count: 1.5 }]), null);

  assert.equal(validateCatalogCategories('not-an-array'), null);
  assert.equal(
    validateCatalogCategories([
      { id: 'unknown-cat', label: 'Other', description: '', image: '/assets/products/montblanc.png', count: 1 },
    ]),
    null,
  );
  assert.equal(
    validateCatalogCategories([
      { id: 'fragrance', label: 'Fragrance', description: '', image: 'javascript:alert(1)', count: 1 },
    ]),
    null,
  );
  assert.equal(
    validateCatalogCategories([
      { id: 'fragrance', label: 'Fragrance', description: '', image: '/assets/products/montblanc.png', count: -2 },
    ]),
    null,
  );

  assert.equal(
    mapVerifiedCatalogPage({ ...validPage, availableBrands: [{ slug: '', name: 'Bad', count: 1 }] }, 2),
    null,
  );
  assert.equal(
    mapVerifiedCatalogPage({ ...validPage, categories: 'invalid' }, 2),
    null,
  );

  const malformedTaxonomyAdapter = new LivePublicCatalogAdapter({
    airportSiteId: 2,
    schemaEvidence: SYNTHETIC_OPS_005_SCHEMA_FIXTURE,
    transport: createSyntheticTransport({
      async fetchCategories() {
        return [{ id: 'invalid', label: 'Bad', description: '', image: '/assets/products/montblanc.png', count: 1 }];
      },
      async fetchBrands() {
        return [{ slug: 'brand', name: '   ', count: 1 }];
      },
    }),
  });

  const badCats = await malformedTaxonomyAdapter.listCategories('en');
  assert.equal(badCats.ok, false);
  assert.equal(badCats.error.code, 'INVALID_RESPONSE');

  const badBrands = await malformedTaxonomyAdapter.listBrands('en');
  assert.equal(badBrands.ok, false);
  assert.equal(badBrands.error.code, 'INVALID_RESPONSE');
});

test('FE-014: architectural guardrails — zero invented GraphQL queries, no App Router or browser storage', () => {
  const files = [
    join(storefrontRoot, 'src', 'lib', 'adapters', 'live-catalog-mapper.ts'),
    join(storefrontRoot, 'src', 'lib', 'adapters', 'live-catalog-adapter.ts'),
  ];

  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    assert.ok(!content.includes('gql`'), `${file} must not invent GraphQL queries before OPS-005`);
    assert.ok(!content.includes('next/navigation'), `${file} must preserve Pages Router`);
    assert.ok(!/\blocalStorage\b/.test(content), `${file} must not use browser storage`);
    assert.ok(!/\bsessionStorage\b/.test(content), `${file} must not use browser storage`);
  }
});
