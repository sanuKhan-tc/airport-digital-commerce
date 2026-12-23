import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  MOCK_STAFF_PROMOTIONS,
  PromotionsFetchError,
  formatPromotionDate,
  formatPromotionMinSpend,
  formatPromotionStatusLabel,
  formatPromotionTypeLabel,
  formatRedemptionUsage,
  parsePromotionsPage,
  parseStaffPromotion,
  queryMockPromotionsPage,
  resolvePromotionsBoundary
} from '../apps/admin/src/app/core/promotions.adapter.ts';

test('ADM-009: promotions adapter fails closed in WordPress sessions when data-promotions-url is absent', () => {
  const localPreview = resolvePromotionsBoundary({
    sessionUrl: null,
    restNonce: null,
    promotionsUrl: null
  });
  assert.equal(localPreview.mode, 'mock');

  const wpWithoutApi = resolvePromotionsBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-adm-009',
    promotionsUrl: null
  });
  assert.equal(wpWithoutApi.mode, 'fail-closed');

  const wpWithApprovedApi = resolvePromotionsBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-adm-009',
    promotionsUrl: '/wp-json/airport-commerce/v1/staff/promotions/'
  });
  assert.equal(wpWithApprovedApi.mode, 'wordpress-rest');
  if (wpWithApprovedApi.mode === 'wordpress-rest') {
    assert.equal(wpWithApprovedApi.baseUrl, '/wp-json/airport-commerce/v1/staff/promotions');
    assert.equal(wpWithApprovedApi.nonce, 'nonce-adm-009');
  }
});

test('ADM-009: promotions adapter validates schema and formats fields cleanly', () => {
  const sample = {
    id: 8101,
    code: 'SYNTH-DF15',
    name: 'Winter Fragrance Duty Free Preview',
    promotionType: 'percentage_discount',
    discountLabel: '15% off (Synthetic)',
    status: 'active',
    channelScope: 'Duty Free',
    minSpendCurrency: 'AED',
    minSpendAmount: 350,
    redemptionCount: 142,
    redemptionLimit: 500,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: null,
    stackable: false,
    governanceNote: 'Synthetic campaign preview.'
  };

  const parsed = parseStaffPromotion(sample);
  assert.equal(parsed.code, 'SYNTH-DF15');
  assert.equal(parsed.status, 'active');
  assert.equal(formatPromotionStatusLabel(parsed.status), 'Active');
  assert.equal(formatPromotionTypeLabel(parsed.promotionType), 'Percentage Discount');
  assert.equal(formatPromotionMinSpend(parsed.minSpendAmount, parsed.minSpendCurrency), 'AED 350.00');
  assert.equal(formatPromotionMinSpend(null, 'AED'), 'No minimum');
  assert.equal(formatRedemptionUsage(142, 500), '142 / 500');
  assert.equal(formatRedemptionUsage(64, null), '64 / Unlimited');
  assert.equal(formatPromotionDate(parsed.endsAt), '—');

  const page = parsePromotionsPage({
    items: [sample],
    page: 1,
    perPage: 6,
    total: 1,
    totalPages: 1
  });
  assert.equal(page.items.length, 1);

  assert.throws(() => parseStaffPromotion({ id: 'bad' }), PromotionsFetchError);
  assert.throws(
    () => parsePromotionsPage({ items: [{}], page: 1, perPage: 6, total: 1, totalPages: 1 }),
    PromotionsFetchError
  );
});

test('ADM-009: synthetic promotions support search, status, date windows, custom dates, and pagination without PII', () => {
  const allPage1 = queryMockPromotionsPage({
    page: 1,
    perPage: 6,
    search: '',
    status: 'all',
    channelScope: 'all',
    dateWindow: 'all'
  });
  assert.equal(allPage1.total, 12);
  assert.equal(allPage1.totalPages, 2);
  assert.equal(allPage1.items.length, 6);

  const scheduledOnly = queryMockPromotionsPage({
    page: 1,
    perPage: 12,
    search: '',
    status: 'scheduled',
    channelScope: 'all',
    dateWindow: 'upcoming'
  });
  assert.equal(scheduledOnly.items.length, 2);
  assert.ok(scheduledOnly.items.every((item) => item.status === 'scheduled'));

  const customOverlap = queryMockPromotionsPage({
    page: 1,
    perPage: 12,
    search: 'SHUTTLE25',
    status: 'all',
    channelScope: 'all',
    dateWindow: 'all',
    dateFrom: '2026-12-15',
    dateTo: '2026-12-25'
  });
  assert.equal(customOverlap.items.length, 1);
  assert.equal(customOverlap.items[0].code, 'SYNTH-SHUTTLE25');

  const serialized = JSON.stringify(MOCK_STAFF_PROMOTIONS).toLowerCase();
  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('evaly'), false);
});

test('ADM-009: promotions views enforce modal inert containment, read-only boundary, and zero browser storage', async () => {
  const files = [
    '../apps/admin/src/app/core/promotions.adapter.ts',
    '../apps/admin/src/app/core/staff-promotions.service.ts',
    '../apps/admin/src/app/features/promotions/promotions.page.ts',
    '../apps/admin/src/app/features/promotions/promotion-detail-drawer.component.ts'
  ];

  for (const rel of files) {
    const content = await readFile(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${rel}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${rel}`);
    assert.equal(/\bPOST\b|\bPUT\b|\bPATCH\b|\bDELETE\b/.test(content), false, `Disallowed mutation verb in ${rel}`);
  }

  const pageSrc = await readFile(
    fileURLToPath(new URL('../apps/admin/src/app/features/promotions/promotions.page.ts', import.meta.url)),
    'utf8'
  );
  assert.match(pageSrc, /\[attr\.inert\]="drawerOpen\(\)\s*\?\s*''\s*:\s*null"/);
  assert.match(pageSrc, /modalState\.setPageModalOpen/);
});
