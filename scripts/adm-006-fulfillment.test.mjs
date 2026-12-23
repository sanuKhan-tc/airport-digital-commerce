import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  FulfillmentFetchError,
  MOCK_FULFILLMENT_QUEUES,
  countFulfillmentUnits,
  formatFulfillmentDate,
  formatProposedFulfillmentLabel,
  formatWooOrderStatusLabel,
  parseFulfillmentPage,
  parseFulfillmentWorkItem,
  queryMockFulfillmentPage,
  resolveFulfillmentBoundary
} from '../apps/admin/src/app/core/fulfillment.adapter.ts';

test('ADM-006: fulfillment adapter fails closed in WordPress sessions when data-fulfillment-url is absent', () => {
  const localPreview = resolveFulfillmentBoundary({ sessionUrl: null, restNonce: null, fulfillmentUrl: null });
  assert.equal(localPreview.mode, 'mock');

  const wpWithoutApi = resolveFulfillmentBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-123',
    fulfillmentUrl: null
  });
  assert.equal(wpWithoutApi.mode, 'fail-closed');

  const wpWithApprovedApi = resolveFulfillmentBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-123',
    fulfillmentUrl: '/wp-json/airport-commerce/v1/staff/fulfillment/'
  });
  assert.equal(wpWithApprovedApi.mode, 'wordpress-rest');
  if (wpWithApprovedApi.mode === 'wordpress-rest') {
    assert.equal(wpWithApprovedApi.baseUrl, '/wp-json/airport-commerce/v1/staff/fulfillment');
    assert.equal(wpWithApprovedApi.nonce, 'nonce-123');
  }
});

test('ADM-006: fulfillment adapter keeps WooCommerce order status separate from proposed fulfillment state', () => {
  const sample = {
    id: 7001,
    queueRef: 'FUL-DF-7001',
    orderId: 3001,
    orderNumber: 'AUH-2026-3001',
    categoryQueue: 'duty-free',
    categoryLabel: 'Duty Free Retail',
    wooOrderStatus: 'processing',
    proposedFulfillmentState: 'ready_for_pickup',
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    createdAt: null,
    lineItems: [{ id: 1, productId: 1001, name: 'Amber Oud', sku: 'DF-001', quantity: 2 }]
  };

  const parsed = parseFulfillmentWorkItem(sample);
  assert.equal(parsed.wooOrderStatus, 'processing');
  assert.equal(parsed.proposedFulfillmentState, 'ready_for_pickup');
  assert.equal(formatWooOrderStatusLabel(parsed.wooOrderStatus), 'Processing');
  assert.equal(formatProposedFulfillmentLabel(parsed.proposedFulfillmentState), 'Ready for Pickup');
  assert.equal(formatFulfillmentDate(parsed.createdAt), '—');
  assert.equal(countFulfillmentUnits(parsed), 2);

  const page = parseFulfillmentPage({
    items: [sample],
    page: 1,
    perPage: 10,
    total: 1,
    totalPages: 1
  });
  assert.equal(page.items.length, 1);

  assert.throws(() => parseFulfillmentWorkItem({ id: 'bad' }), FulfillmentFetchError);
  assert.throws(
    () => parseFulfillmentPage({ items: [{}], page: 1, perPage: 5, total: 1, totalPages: 1 }),
    FulfillmentFetchError
  );
});

test('ADM-006: synthetic fulfillment queues filter by category, Woo status, proposed state, and search without PII', () => {
  const dutyFree = queryMockFulfillmentPage({
    page: 1,
    perPage: 10,
    search: '',
    categoryQueue: 'duty-free',
    wooOrderStatus: 'all',
    proposedFulfillmentState: 'all'
  });
  assert.ok(dutyFree.items.length >= 2);
  assert.ok(dutyFree.items.every((item) => item.categoryQueue === 'duty-free'));

  const exceptionOnly = queryMockFulfillmentPage({
    page: 1,
    perPage: 10,
    search: '',
    categoryQueue: 'all',
    wooOrderStatus: 'processing',
    proposedFulfillmentState: 'exception'
  });
  assert.equal(exceptionOnly.items.length, 1);
  assert.equal(exceptionOnly.items[0].queueRef, 'FUL-TRV-6006');

  const serialized = JSON.stringify(MOCK_FULFILLMENT_QUEUES).toLowerCase();
  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('evaly'), false);
});

test('ADM-006: fulfillment views enforce modal inert containment and zero browser storage', async () => {
  const files = [
    '../apps/admin/src/app/core/fulfillment.adapter.ts',
    '../apps/admin/src/app/core/staff-fulfillment.service.ts',
    '../apps/admin/src/app/features/fulfillment/fulfillment.page.ts',
    '../apps/admin/src/app/features/fulfillment/fulfillment-detail-drawer.component.ts'
  ];

  for (const rel of files) {
    const content = await readFile(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${rel}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${rel}`);
  }

  const pageSrc = await readFile(
    fileURLToPath(new URL('../apps/admin/src/app/features/fulfillment/fulfillment.page.ts', import.meta.url)),
    'utf8'
  );
  assert.match(pageSrc, /\[attr\.inert\]="drawerOpen\(\)\s*\?\s*''\s*:\s*null"/);
  assert.match(pageSrc, /modalState\.setPageModalOpen/);
});
