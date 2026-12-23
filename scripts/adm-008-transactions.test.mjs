import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  MOCK_STAFF_TRANSACTIONS,
  TransactionsFetchError,
  formatPaymentStatusLabel,
  formatReconciliationLabel,
  formatTransactionDate,
  formatTransactionMoney,
  formatTransactionOrderStatusLabel,
  parseStaffTransaction,
  parseTransactionsPage,
  queryMockTransactionsPage,
  resolveTransactionsBoundary
} from '../apps/admin/src/app/core/transactions.adapter.ts';

test('ADM-008: transactions adapter fails closed in WordPress sessions when data-transactions-url is absent', () => {
  const localPreview = resolveTransactionsBoundary({
    sessionUrl: null,
    restNonce: null,
    transactionsUrl: null
  });
  assert.equal(localPreview.mode, 'mock');

  const wpWithoutApi = resolveTransactionsBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-adm-008',
    transactionsUrl: null
  });
  assert.equal(wpWithoutApi.mode, 'fail-closed');

  const wpWithApprovedApi = resolveTransactionsBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-adm-008',
    transactionsUrl: '/wp-json/airport-commerce/v1/staff/transactions/'
  });
  assert.equal(wpWithApprovedApi.mode, 'wordpress-rest');
  if (wpWithApprovedApi.mode === 'wordpress-rest') {
    assert.equal(wpWithApprovedApi.baseUrl, '/wp-json/airport-commerce/v1/staff/transactions');
    assert.equal(wpWithApprovedApi.nonce, 'nonce-adm-008');
  }
});

test('ADM-008: transactions adapter keeps payment status separate from order status and validates payloads', () => {
  const sample = {
    id: 9401,
    transactionRef: 'TXN-AUH-2026-9401',
    orderId: 4101,
    orderNumber: 'AUH-2026-4101',
    paymentStatus: 'captured',
    orderStatus: 'processing',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 640.0,
    netAmount: 626.4,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Duty Free',
    createdAt: '2026-12-23T08:15:00Z',
    settledAt: null
  };

  const parsed = parseStaffTransaction(sample);
  assert.equal(parsed.paymentStatus, 'captured');
  assert.equal(parsed.orderStatus, 'processing');
  assert.notEqual(parsed.paymentStatus, parsed.orderStatus);
  assert.equal(formatPaymentStatusLabel(parsed.paymentStatus), 'Captured');
  assert.equal(formatTransactionOrderStatusLabel(parsed.orderStatus), 'Processing');
  assert.equal(formatReconciliationLabel(parsed.reconciliationState), 'Matched');
  assert.equal(formatTransactionMoney(parsed.grossAmount, parsed.currency), 'AED 640.00');
  assert.equal(formatTransactionDate(parsed.settledAt), '—');

  const page = parseTransactionsPage({
    items: [sample],
    page: 1,
    perPage: 6,
    total: 1,
    totalPages: 1
  });
  assert.equal(page.items.length, 1);

  assert.throws(() => parseStaffTransaction({ id: 'bad' }), TransactionsFetchError);
  assert.throws(
    () => parseTransactionsPage({ items: [{}], page: 1, perPage: 6, total: 1, totalPages: 1 }),
    TransactionsFetchError
  );
});

test('ADM-008: synthetic transactions support search, date, status filters, pagination, and zero credentials/PII', () => {
  const allPage1 = queryMockTransactionsPage({
    page: 1,
    perPage: 6,
    search: '',
    paymentStatus: 'all',
    orderStatus: 'all',
    datePreset: 'all'
  });
  assert.equal(allPage1.total, 12);
  assert.equal(allPage1.totalPages, 2);
  assert.equal(allPage1.items.length, 6);

  const last7Days = queryMockTransactionsPage({
    page: 1,
    perPage: 12,
    search: '',
    paymentStatus: 'all',
    orderStatus: 'all',
    datePreset: '7d'
  });
  assert.ok(last7Days.total > 0 && last7Days.total < allPage1.total);

  const failedOnly = queryMockTransactionsPage({
    page: 1,
    perPage: 12,
    search: '',
    paymentStatus: 'failed',
    orderStatus: 'cancelled',
    datePreset: 'all'
  });
  assert.equal(failedOnly.items.length, 1);
  assert.equal(failedOnly.items[0].transactionRef, 'TXN-AUH-2026-9405');

  const customDate = queryMockTransactionsPage({
    page: 1,
    perPage: 12,
    search: '9402',
    paymentStatus: 'all',
    orderStatus: 'all',
    datePreset: 'all',
    dateFrom: '2026-12-22',
    dateTo: '2026-12-22'
  });
  assert.equal(customDate.items.length, 1);
  assert.equal(customDate.items[0].transactionRef, 'TXN-AUH-2026-9402');

  const serialized = JSON.stringify(MOCK_STAFF_TRANSACTIONS).toLowerCase();
  assert.equal(serialized.includes('cvv'), false);
  assert.equal(serialized.includes('cardnumber'), false);
  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('evaly'), false);
});

test('ADM-008: transactions views enforce modal inert containment, read-only boundary, and zero browser storage', async () => {
  const files = [
    '../apps/admin/src/app/core/transactions.adapter.ts',
    '../apps/admin/src/app/core/staff-transactions.service.ts',
    '../apps/admin/src/app/features/transactions/transactions.page.ts',
    '../apps/admin/src/app/features/transactions/transaction-detail-drawer.component.ts'
  ];

  for (const rel of files) {
    const content = await readFile(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${rel}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${rel}`);
    assert.equal(/\bPOST\b|\bPUT\b|\bPATCH\b|\bDELETE\b/.test(content), false, `Disallowed mutation verb in ${rel}`);
  }

  const pageSrc = await readFile(
    fileURLToPath(new URL('../apps/admin/src/app/features/transactions/transactions.page.ts', import.meta.url)),
    'utf8'
  );
  assert.match(pageSrc, /\[attr\.inert\]="drawerOpen\(\)\s*\?\s*''\s*:\s*null"/);
  assert.match(pageSrc, /modalState\.setPageModalOpen/);
});
