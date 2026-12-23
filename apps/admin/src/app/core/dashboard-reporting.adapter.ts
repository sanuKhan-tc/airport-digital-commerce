/**
 * Typed read-only Dashboard Reporting Foundation adapter for ADM-007.
 *
 * Governance & fail-closed rules:
 * - All KPIs, trend series, and category fulfillment figures are clearly labeled
 *   SYNTHETIC and PROPOSED until operations approves KPI definitions and Codex
 *   delivers the backend reporting contract.
 * - No live reports, CSV/PDF exports, or mutations.
 * - Fails closed inside any WordPress-hosted session (`data-session-url` or
 *   `data-rest-nonce` present) when `data-reporting-url` is absent.
 * - Synthetic preview data is served ONLY outside WordPress (local preview).
 */

import type { DashboardMetric } from './mock-data';

export type ReportingDateRange = '7d' | '14d' | '30d';

export interface ReportingTrendPoint {
  readonly periodLabel: string;
  readonly salesAed: number;
  readonly ordersCount: number;
  readonly fulfilledCount: number;
}

export interface CategoryFulfillmentReportRow {
  readonly category: string;
  readonly queuedCount: number;
  readonly activeCount: number;
  readonly handedOverCount: number;
  readonly sharePercent: number;
  readonly delta: string;
  readonly trend: 'up' | 'down';
}

export interface DashboardReportSnapshot {
  readonly dateRange: ReportingDateRange;
  readonly rangeLabel: string;
  readonly currency: string;
  readonly summaryCards: readonly DashboardMetric[];
  readonly trendSeries: readonly ReportingTrendPoint[];
  readonly categoryOverview: readonly CategoryFulfillmentReportRow[];
}

export interface DashboardReportResponse extends DashboardReportSnapshot {
  readonly source: 'mock' | 'wordpress-rest';
}

export type ReportingBoundaryResolution =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

export class ReportingUnavailableError extends Error {
  constructor(
    message = 'Dashboard reporting API is not configured or approved for this WordPress site. Failing closed per security policy.'
  ) {
    super(message);
    this.name = 'ReportingUnavailableError';
  }
}

export class ReportingPermissionError extends Error {
  constructor(
    message = 'Backend authorization is required to view dashboard reporting metrics on this airport site.'
  ) {
    super(message);
    this.name = 'ReportingPermissionError';
  }
}

export class ReportingFetchError extends Error {
  constructor(message = 'Unable to load dashboard reporting data from the WordPress REST boundary.') {
    super(message);
    this.name = 'ReportingFetchError';
  }
}

/**
 * Resolves reporting data boundary:
 * 1. Explicit `data-reporting-url` + `data-rest-nonce` -> pending live WordPress REST mode.
 * 2. WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) without
 *    `data-reporting-url` -> FAIL CLOSED (never render synthetic KPIs in WordPress).
 * 3. Outside WordPress -> local synthetic preview mode.
 */
export function resolveReportingBoundary(config: {
  readonly sessionUrl?: string | null;
  readonly restNonce?: string | null;
  readonly reportingUrl?: string | null;
}): ReportingBoundaryResolution {
  const reportingUrl = config.reportingUrl?.trim() || '';
  const sessionUrl = config.sessionUrl?.trim() || '';
  const nonce = config.restNonce?.trim() || '';

  if (reportingUrl && nonce) {
    return {
      mode: 'wordpress-rest',
      baseUrl: reportingUrl.replace(/\/+$/, ''),
      nonce
    };
  }

  if (sessionUrl || nonce || reportingUrl) {
    return {
      mode: 'fail-closed',
      reason:
        'Dashboard reporting endpoint is not configured on this WordPress-hosted session. Failing closed until KPI definitions and backend reporting contracts are approved.'
    };
  }

  return { mode: 'mock' };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidTrendPoint(value: unknown): value is ReportingTrendPoint {
  if (!isRecord(value)) return false;
  return (
    typeof value['periodLabel'] === 'string' &&
    typeof value['salesAed'] === 'number' &&
    typeof value['ordersCount'] === 'number' &&
    typeof value['fulfilledCount'] === 'number'
  );
}

function isValidCategoryRow(value: unknown): value is CategoryFulfillmentReportRow {
  if (!isRecord(value)) return false;
  return (
    typeof value['category'] === 'string' &&
    typeof value['queuedCount'] === 'number' &&
    typeof value['activeCount'] === 'number' &&
    typeof value['handedOverCount'] === 'number' &&
    typeof value['sharePercent'] === 'number' &&
    typeof value['delta'] === 'string' &&
    (value['trend'] === 'up' || value['trend'] === 'down')
  );
}

function isValidSummaryCard(value: unknown): value is DashboardMetric {
  if (!isRecord(value)) return false;
  return (
    typeof value['id'] === 'string' &&
    typeof value['title'] === 'string' &&
    typeof value['period'] === 'string' &&
    typeof value['value'] === 'string' &&
    typeof value['delta'] === 'string' &&
    (value['trend'] === 'up' || value['trend'] === 'down') &&
    typeof value['comparisonLabel'] === 'string' &&
    Array.isArray(value['sparkline']) &&
    value['sparkline'].every((n) => typeof n === 'number')
  );
}

export function parseDashboardReportSnapshot(payload: unknown): DashboardReportSnapshot {
  if (!isRecord(payload)) {
    throw new ReportingFetchError('Invalid dashboard reporting payload.');
  }

  const dateRange = payload['dateRange'];
  const valid =
    (dateRange === '7d' || dateRange === '14d' || dateRange === '30d') &&
    typeof payload['rangeLabel'] === 'string' &&
    typeof payload['currency'] === 'string' &&
    Array.isArray(payload['summaryCards']) &&
    payload['summaryCards'].every(isValidSummaryCard) &&
    Array.isArray(payload['trendSeries']) &&
    payload['trendSeries'].every(isValidTrendPoint) &&
    Array.isArray(payload['categoryOverview']) &&
    payload['categoryOverview'].every(isValidCategoryRow);

  if (!valid) {
    throw new ReportingFetchError('Dashboard reporting schema validation failed.');
  }

  return {
    dateRange: dateRange as ReportingDateRange,
    rangeLabel: payload['rangeLabel'] as string,
    currency: payload['currency'] as string,
    summaryCards: payload['summaryCards'] as DashboardMetric[],
    trendSeries: payload['trendSeries'] as ReportingTrendPoint[],
    categoryOverview: payload['categoryOverview'] as CategoryFulfillmentReportRow[]
  };
}

/**
 * Clearly labeled SYNTHETIC & PROPOSED reporting snapshots for local preview only.
 * Zero real financial data, customer PII, or approved KPI formulas.
 */
export const MOCK_REPORTING_SNAPSHOTS: Readonly<Record<ReportingDateRange, DashboardReportSnapshot>> = {
  '7d': {
    dateRange: '7d',
    rangeLabel: 'Last 7 days (Synthetic · Proposed)',
    currency: 'AED',
    summaryCards: [
      {
        id: 'gross-sales-7d',
        title: 'Gross Sales Volume (Proposed)',
        period: 'Last 7 days · Synthetic',
        value: 'AED 342.8K',
        secondaryValue: 'Net AED 289.4K',
        delta: '+8.4%',
        trend: 'up',
        comparisonLabel: 'vs previous 7 days',
        sparkline: [32, 41, 38, 52, 49, 64, 71],
        accent: 'primary'
      },
      {
        id: 'total-orders-7d',
        title: 'Airport Orders (Proposed)',
        period: 'Last 7 days · Synthetic',
        value: '1,482',
        delta: '+6.1%',
        trend: 'up',
        comparisonLabel: 'vs previous 7 days',
        sparkline: [48, 44, 53, 60, 58, 69, 76],
        accent: 'success'
      },
      {
        id: 'shuttle-orders-7d',
        title: 'Shuttle Bookings (Proposed)',
        period: 'Last 7 days · Synthetic',
        value: '394',
        delta: '+11.2%',
        trend: 'up',
        comparisonLabel: 'vs previous 7 days',
        sparkline: [22, 28, 35, 31, 44, 49, 55],
        accent: 'info'
      },
      {
        id: 'open-fulfillment-7d',
        title: 'Open Fulfillment Items (Proposed)',
        period: 'Current window · Synthetic',
        value: '27',
        delta: '-4.2%',
        trend: 'down',
        comparisonLabel: 'vs previous 7 days',
        sparkline: [42, 39, 36, 34, 31, 29, 27],
        accent: 'warning'
      }
    ],
    trendSeries: [
      { periodLabel: 'Dec 17', salesAed: 41200, ordersCount: 184, fulfilledCount: 171 },
      { periodLabel: 'Dec 18', salesAed: 46800, ordersCount: 205, fulfilledCount: 192 },
      { periodLabel: 'Dec 19', salesAed: 44100, ordersCount: 196, fulfilledCount: 185 },
      { periodLabel: 'Dec 20', salesAed: 52400, ordersCount: 224, fulfilledCount: 210 },
      { periodLabel: 'Dec 21', salesAed: 49900, ordersCount: 215, fulfilledCount: 201 },
      { periodLabel: 'Dec 22', salesAed: 53600, ordersCount: 228, fulfilledCount: 218 },
      { periodLabel: 'Dec 23', salesAed: 54800, ordersCount: 230, fulfilledCount: 221 }
    ],
    categoryOverview: [
      { category: 'Duty Free Retail', queuedCount: 8, activeCount: 14, handedOverCount: 720, sharePercent: 50, delta: '+9.2%', trend: 'up' },
      { category: 'Travel Retail', queuedCount: 5, activeCount: 9, handedOverCount: 402, sharePercent: 28, delta: '+5.4%', trend: 'up' },
      { category: 'Airport Shuttle', queuedCount: 4, activeCount: 11, handedOverCount: 309, sharePercent: 22, delta: '+11.2%', trend: 'up' }
    ]
  },
  '14d': {
    dateRange: '14d',
    rangeLabel: 'Last 14 days (Synthetic · Proposed)',
    currency: 'AED',
    summaryCards: [
      {
        id: 'gross-sales-14d',
        title: 'Gross Sales Volume (Proposed)',
        period: 'Last 14 days · Synthetic',
        value: 'AED 661.4K',
        secondaryValue: 'Net AED 558.2K',
        delta: '+7.1%',
        trend: 'up',
        comparisonLabel: 'vs previous 14 days',
        sparkline: [28, 35, 42, 46, 51, 58, 66],
        accent: 'primary'
      },
      {
        id: 'total-orders-14d',
        title: 'Airport Orders (Proposed)',
        period: 'Last 14 days · Synthetic',
        value: '2,876',
        delta: '+5.3%',
        trend: 'up',
        comparisonLabel: 'vs previous 14 days',
        sparkline: [40, 44, 49, 53, 59, 64, 71],
        accent: 'success'
      },
      {
        id: 'shuttle-orders-14d',
        title: 'Shuttle Bookings (Proposed)',
        period: 'Last 14 days · Synthetic',
        value: '748',
        delta: '+9.8%',
        trend: 'up',
        comparisonLabel: 'vs previous 14 days',
        sparkline: [20, 25, 29, 34, 41, 47, 52],
        accent: 'info'
      },
      {
        id: 'open-fulfillment-14d',
        title: 'Open Fulfillment Items (Proposed)',
        period: 'Current window · Synthetic',
        value: '34',
        delta: '-2.6%',
        trend: 'down',
        comparisonLabel: 'vs previous 14 days',
        sparkline: [45, 43, 41, 39, 37, 35, 34],
        accent: 'warning'
      }
    ],
    trendSeries: [
      { periodLabel: 'Dec 10–11', salesAed: 82400, ordersCount: 368, fulfilledCount: 350 },
      { periodLabel: 'Dec 12–13', salesAed: 88900, ordersCount: 392, fulfilledCount: 376 },
      { periodLabel: 'Dec 14–15', salesAed: 91200, ordersCount: 404, fulfilledCount: 389 },
      { periodLabel: 'Dec 16–17', salesAed: 95100, ordersCount: 418, fulfilledCount: 401 },
      { periodLabel: 'Dec 18–19', salesAed: 98400, ordersCount: 428, fulfilledCount: 412 },
      { periodLabel: 'Dec 20–21', salesAed: 101200, ordersCount: 432, fulfilledCount: 419 },
      { periodLabel: 'Dec 22–23', salesAed: 104200, ordersCount: 434, fulfilledCount: 421 }
    ],
    categoryOverview: [
      { category: 'Duty Free Retail', queuedCount: 11, activeCount: 19, handedOverCount: 1412, sharePercent: 51, delta: '+7.8%', trend: 'up' },
      { category: 'Travel Retail', queuedCount: 7, activeCount: 12, handedOverCount: 786, sharePercent: 27, delta: '+4.9%', trend: 'up' },
      { category: 'Airport Shuttle', queuedCount: 6, activeCount: 14, handedOverCount: 618, sharePercent: 22, delta: '+9.8%', trend: 'up' }
    ]
  },
  '30d': {
    dateRange: '30d',
    rangeLabel: 'Last 30 days (Synthetic · Proposed)',
    currency: 'AED',
    summaryCards: [
      {
        id: 'gross-sales-30d',
        title: 'Gross Sales Volume (Proposed)',
        period: 'Last 30 days · Synthetic',
        value: 'AED 1.38M',
        secondaryValue: 'Net AED 1.16M',
        delta: '+10.2%',
        trend: 'up',
        comparisonLabel: 'vs previous 30 days',
        sparkline: [25, 34, 41, 49, 58, 67, 78],
        accent: 'primary'
      },
      {
        id: 'total-orders-30d',
        title: 'Airport Orders (Proposed)',
        period: 'Last 30 days · Synthetic',
        value: '6,040',
        delta: '+8.9%',
        trend: 'up',
        comparisonLabel: 'vs previous 30 days',
        sparkline: [32, 39, 46, 54, 62, 70, 81],
        accent: 'success'
      },
      {
        id: 'shuttle-orders-30d',
        title: 'Shuttle Bookings (Proposed)',
        period: 'Last 30 days · Synthetic',
        value: '1,580',
        delta: '+12.4%',
        trend: 'up',
        comparisonLabel: 'vs previous 30 days',
        sparkline: [18, 24, 31, 39, 47, 56, 65],
        accent: 'info'
      },
      {
        id: 'open-fulfillment-30d',
        title: 'Open Fulfillment Items (Proposed)',
        period: 'Current window · Synthetic',
        value: '41',
        delta: '-5.8%',
        trend: 'down',
        comparisonLabel: 'vs previous 30 days',
        sparkline: [58, 54, 51, 48, 46, 43, 41],
        accent: 'warning'
      }
    ],
    trendSeries: [
      { periodLabel: 'Week 1', salesAed: 298000, ordersCount: 1320, fulfilledCount: 1285 },
      { periodLabel: 'Week 2', salesAed: 326000, ordersCount: 1445, fulfilledCount: 1412 },
      { periodLabel: 'Week 3', salesAed: 361000, ordersCount: 1590, fulfilledCount: 1554 },
      { periodLabel: 'Week 4', salesAed: 395000, ordersCount: 1685, fulfilledCount: 1648 }
    ],
    categoryOverview: [
      { category: 'Duty Free Retail', queuedCount: 14, activeCount: 24, handedOverCount: 2980, sharePercent: 49, delta: '+10.6%', trend: 'up' },
      { category: 'Travel Retail', queuedCount: 9, activeCount: 16, handedOverCount: 1690, sharePercent: 28, delta: '+7.2%', trend: 'up' },
      { category: 'Airport Shuttle', queuedCount: 7, activeCount: 18, handedOverCount: 1310, sharePercent: 23, delta: '+12.4%', trend: 'up' }
    ]
  }
};

export function getMockReportingSnapshot(range: ReportingDateRange): DashboardReportSnapshot {
  return MOCK_REPORTING_SNAPSHOTS[range];
}
