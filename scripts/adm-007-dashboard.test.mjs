import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  MOCK_REPORTING_SNAPSHOTS,
  ReportingFetchError,
  getMockReportingSnapshot,
  parseDashboardReportSnapshot,
  resolveReportingBoundary
} from '../apps/admin/src/app/core/dashboard-reporting.adapter.ts';

test('ADM-007: reporting adapter fails closed in WordPress sessions when data-reporting-url is absent', () => {
  const local = resolveReportingBoundary({ sessionUrl: null, restNonce: null, reportingUrl: null });
  assert.equal(local.mode, 'mock');

  const wpWithoutApi = resolveReportingBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-123',
    reportingUrl: null
  });
  assert.equal(wpWithoutApi.mode, 'fail-closed');

  const wpWithApprovedApi = resolveReportingBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-123',
    reportingUrl: '/wp-json/airport-commerce/v1/staff/reports/'
  });
  assert.equal(wpWithApprovedApi.mode, 'wordpress-rest');
  if (wpWithApprovedApi.mode === 'wordpress-rest') {
    assert.equal(wpWithApprovedApi.baseUrl, '/wp-json/airport-commerce/v1/staff/reports');
    assert.equal(wpWithApprovedApi.nonce, 'nonce-123');
  }
});

test('ADM-007: reporting snapshots validate schema across 7d, 14d, and 30d date ranges', () => {
  for (const range of ['7d', '14d', '30d']) {
    const snapshot = getMockReportingSnapshot(range);
    const parsed = parseDashboardReportSnapshot(snapshot);
    assert.equal(parsed.dateRange, range);
    assert.equal(parsed.summaryCards.length, 4);
    assert.ok(parsed.trendSeries.length >= 4);
    assert.ok(parsed.categoryOverview.length >= 3);
    assert.match(parsed.rangeLabel, /Synthetic/i);
    assert.match(parsed.rangeLabel, /Proposed/i);
  }

  assert.throws(() => parseDashboardReportSnapshot({ dateRange: 'bad' }), ReportingFetchError);
  assert.throws(() => parseDashboardReportSnapshot(null), ReportingFetchError);
});

test('ADM-007: reporting source excludes browser storage, CSV/PDF exports, and PII', async () => {
  const files = [
    '../apps/admin/src/app/core/dashboard-reporting.adapter.ts',
    '../apps/admin/src/app/core/staff-dashboard-reporting.service.ts',
    '../apps/admin/src/app/features/dashboard/dashboard.page.ts'
  ];

  for (const rel of files) {
    const content = await readFile(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${rel}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${rel}`);
    assert.equal(/\bdownload\s*=/.test(content), false, `Disallowed export download in ${rel}`);
  }

  const serialized = JSON.stringify(MOCK_REPORTING_SNAPSHOTS).toLowerCase();
  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('evaly'), false);
});
