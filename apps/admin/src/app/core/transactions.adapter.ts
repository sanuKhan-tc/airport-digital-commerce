/**
 * Typed read-only Transactions Reporting Preview adapter for ADM-008.
 *
 * Architectural & security rules:
 * - Keeps payment status (`paymentStatus`) strictly separate from WooCommerce
 *   order status (`orderStatus`).
 * - Never exposes payment credentials, raw PANs, CVVs, auth tokens, or real
 *   customer/passenger PII.
 * - Read-only reporting preview only: no refunds, captures, voids, or mutations.
 * - Fails closed inside any WordPress-hosted session until reporting permissions
 *   and payment provider contracts are approved and `data-transactions-url` is injected.
 * - Synthetic preview data is served ONLY outside WordPress (local preview).
 */

export type PaymentStatus =
  | 'authorized'
  | 'captured'
  | 'pending_settlement'
  | 'failed'
  | 'voided'
  | 'partially_refunded'
  | 'refunded';

export type ReconciliationState = 'matched' | 'pending_batch' | 'review_required';

export type TransactionDatePreset = 'all' | '7d' | '14d' | '30d';

export interface StaffTransaction {
  readonly id: number;
  readonly transactionRef: string;
  readonly orderId: number;
  readonly orderNumber: string;
  /** Payment provider settlement state (kept strictly separate from WooCommerce orderStatus). */
  readonly paymentStatus: PaymentStatus | string;
  /** WooCommerce order lifecycle status slug. */
  readonly orderStatus: string;
  readonly reconciliationState: ReconciliationState | string;
  readonly currency: string;
  readonly grossAmount: number;
  readonly netAmount: number;
  /** Non-sensitive payment method class (never PAN, CVV, or token). */
  readonly paymentMethodLabel: string;
  readonly providerLabel: string;
  readonly channelScope: string;
  readonly createdAt: string | null;
  readonly settledAt: string | null;
  readonly airportSiteId?: number | null;
}

export interface TransactionsPage {
  readonly items: readonly StaffTransaction[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface TransactionsPageQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly paymentStatus: string;
  readonly orderStatus: string;
  readonly datePreset: TransactionDatePreset;
  readonly dateFrom?: string;
  readonly dateTo?: string;
}

export interface TransactionsPageResponse extends TransactionsPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export type TransactionsBoundaryResolution =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

export class TransactionsUnavailableError extends Error {
  constructor(
    message = 'Transactions reporting API is not configured or approved for this WordPress site. Failing closed per security policy.'
  ) {
    super(message);
    this.name = 'TransactionsUnavailableError';
  }
}

export class TransactionsPermissionError extends Error {
  constructor(
    message = 'Backend authorization is required to view transactions reporting on this airport site.'
  ) {
    super(message);
    this.name = 'TransactionsPermissionError';
  }
}

export class TransactionsNotFoundError extends Error {
  constructor(message = 'The requested transaction record was not found on this airport site.') {
    super(message);
    this.name = 'TransactionsNotFoundError';
  }
}

export class TransactionsFetchError extends Error {
  constructor(message = 'Unable to load transactions reporting records from the WordPress REST boundary.') {
    super(message);
    this.name = 'TransactionsFetchError';
  }
}

/**
 * Resolves the transactions reporting boundary:
 * 1. Explicit `data-transactions-url` + `data-rest-nonce` -> pending live WordPress REST mode.
 * 2. Any WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) without
 *    `data-transactions-url` -> FAIL CLOSED (never silently render synthetic rows).
 * 3. Outside WordPress (none of the attributes present) -> local synthetic preview mode.
 */
export function resolveTransactionsBoundary(config: {
  readonly sessionUrl?: string | null;
  readonly restNonce?: string | null;
  readonly transactionsUrl?: string | null;
}): TransactionsBoundaryResolution {
  const transactionsUrl = config.transactionsUrl?.trim() || '';
  const sessionUrl = config.sessionUrl?.trim() || '';
  const nonce = config.restNonce?.trim() || '';

  if (transactionsUrl && nonce) {
    return {
      mode: 'wordpress-rest',
      baseUrl: transactionsUrl.replace(/\/+$/, ''),
      nonce
    };
  }

  if (sessionUrl || nonce || transactionsUrl) {
    return {
      mode: 'fail-closed',
      reason:
        'Transactions reporting endpoint is not configured on this WordPress-hosted session. Failing closed until reporting permissions and payment provider contracts are approved.'
    };
  }

  return { mode: 'mock' };
}

function humanizeSlug(slug: string): string {
  return slug
    .replace(/^wc-/, '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatPaymentStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'authorized':
      return 'Authorized';
    case 'captured':
      return 'Captured';
    case 'pending_settlement':
      return 'Pending Settlement';
    case 'failed':
      return 'Failed';
    case 'voided':
      return 'Voided';
    case 'partially_refunded':
      return 'Partially Refunded';
    case 'refunded':
      return 'Refunded';
    default:
      return humanizeSlug(status) || status;
  }
}

export function formatTransactionOrderStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'Pending';
    case 'processing':
      return 'Processing';
    case 'on-hold':
      return 'On Hold';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'refunded':
      return 'Refunded';
    default:
      return humanizeSlug(status) || status;
  }
}

export function formatReconciliationLabel(state: string): string {
  switch (state.toLowerCase()) {
    case 'matched':
      return 'Matched';
    case 'pending_batch':
      return 'Pending Batch';
    case 'review_required':
      return 'Review Required';
    default:
      return humanizeSlug(state) || state;
  }
}

export function formatTransactionMoney(amount: number, currency: string): string {
  const safeCurrency = currency?.trim() || 'AED';
  return `${safeCurrency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatTransactionDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;
  return (
    new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC'
    }).format(new Date(parsed)) + ' UTC'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseStaffTransaction(payload: unknown): StaffTransaction {
  if (!isRecord(payload)) {
    throw new TransactionsFetchError('Invalid transaction payload.');
  }

  const createdAt = payload['createdAt'];
  const settledAt = payload['settledAt'];
  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['transactionRef'] === 'string' &&
    typeof payload['orderId'] === 'number' &&
    Number.isInteger(payload['orderId']) &&
    typeof payload['orderNumber'] === 'string' &&
    typeof payload['paymentStatus'] === 'string' &&
    typeof payload['orderStatus'] === 'string' &&
    typeof payload['reconciliationState'] === 'string' &&
    typeof payload['currency'] === 'string' &&
    typeof payload['grossAmount'] === 'number' &&
    Number.isFinite(payload['grossAmount']) &&
    typeof payload['netAmount'] === 'number' &&
    Number.isFinite(payload['netAmount']) &&
    typeof payload['paymentMethodLabel'] === 'string' &&
    typeof payload['providerLabel'] === 'string' &&
    typeof payload['channelScope'] === 'string' &&
    (typeof createdAt === 'string' || createdAt === null || createdAt === undefined) &&
    (typeof settledAt === 'string' || settledAt === null || settledAt === undefined);

  if (!valid) {
    throw new TransactionsFetchError('Transaction record did not match the expected reporting schema.');
  }

  const airportSiteId = payload['airportSiteId'];

  return {
    id: payload['id'] as number,
    transactionRef: payload['transactionRef'] as string,
    orderId: payload['orderId'] as number,
    orderNumber: payload['orderNumber'] as string,
    paymentStatus: payload['paymentStatus'] as string,
    orderStatus: payload['orderStatus'] as string,
    reconciliationState: payload['reconciliationState'] as string,
    currency: payload['currency'] as string,
    grossAmount: payload['grossAmount'] as number,
    netAmount: payload['netAmount'] as number,
    paymentMethodLabel: payload['paymentMethodLabel'] as string,
    providerLabel: payload['providerLabel'] as string,
    channelScope: payload['channelScope'] as string,
    createdAt: typeof createdAt === 'string' ? createdAt : null,
    settledAt: typeof settledAt === 'string' ? settledAt : null,
    airportSiteId: typeof airportSiteId === 'number' ? airportSiteId : null
  };
}

export function parseTransactionsPage(payload: unknown): TransactionsPage {
  if (!isRecord(payload)) {
    throw new TransactionsFetchError('Invalid transactions list response.');
  }

  const rawItems = payload['items'];
  const page = payload['page'];
  const perPage = payload['perPage'];
  const total = payload['total'];
  const totalPages = payload['totalPages'];

  if (
    !Array.isArray(rawItems) ||
    typeof page !== 'number' ||
    typeof perPage !== 'number' ||
    typeof total !== 'number' ||
    typeof totalPages !== 'number'
  ) {
    throw new TransactionsFetchError('Transactions pagination metadata is invalid.');
  }

  return {
    items: rawItems.map((entry) => parseStaffTransaction(entry)),
    page: Math.max(1, Math.floor(page)),
    perPage: Math.max(1, Math.floor(perPage)),
    total: Math.max(0, Math.floor(total)),
    totalPages: Math.max(1, Math.floor(totalPages))
  };
}

/**
 * Reference anchor date for deterministic synthetic date-range filtering
 * in local preview and automated E2E tests.
 */
export const SYNTHETIC_TRANSACTIONS_ANCHOR_ISO = '2026-12-23T12:00:00Z';

/**
 * Clearly labeled synthetic transactions for local preview only.
 * Never contains real card numbers, payment credentials, or passenger PII.
 * Payment status is intentionally decoupled from WooCommerce order status.
 */
export const MOCK_STAFF_TRANSACTIONS: readonly StaffTransaction[] = [
  {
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
    settledAt: '2026-12-23T08:18:00Z',
    airportSiteId: 1
  },
  {
    id: 9402,
    transactionRef: 'TXN-AUH-2026-9402',
    orderId: 4102,
    orderNumber: 'AUH-2026-4102',
    paymentStatus: 'authorized',
    orderStatus: 'on-hold',
    reconciliationState: 'pending_batch',
    currency: 'AED',
    grossAmount: 315.0,
    netAmount: 308.7,
    paymentMethodLabel: 'Digital Wallet (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Airport Shuttle',
    createdAt: '2026-12-22T17:40:00Z',
    settledAt: null,
    airportSiteId: 1
  },
  {
    id: 9403,
    transactionRef: 'TXN-AUH-2026-9403',
    orderId: 4103,
    orderNumber: 'AUH-2026-4103',
    paymentStatus: 'captured',
    orderStatus: 'completed',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 1280.5,
    netAmount: 1254.89,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Duty Free',
    createdAt: '2026-12-21T14:22:00Z',
    settledAt: '2026-12-21T14:25:00Z',
    airportSiteId: 1
  },
  {
    id: 9404,
    transactionRef: 'TXN-AUH-2026-9404',
    orderId: 4104,
    orderNumber: 'AUH-2026-4104',
    paymentStatus: 'pending_settlement',
    orderStatus: 'processing',
    reconciliationState: 'pending_batch',
    currency: 'AED',
    grossAmount: 495.0,
    netAmount: 485.1,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Travel Retail',
    createdAt: '2026-12-20T09:50:00Z',
    settledAt: null,
    airportSiteId: 1
  },
  {
    id: 9405,
    transactionRef: 'TXN-AUH-2026-9405',
    orderId: 4105,
    orderNumber: 'AUH-2026-4105',
    paymentStatus: 'failed',
    orderStatus: 'cancelled',
    reconciliationState: 'review_required',
    currency: 'AED',
    grossAmount: 220.0,
    netAmount: 0.0,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Travel Retail',
    createdAt: '2026-12-19T19:05:00Z',
    settledAt: null,
    airportSiteId: 1
  },
  {
    id: 9406,
    transactionRef: 'TXN-AUH-2026-9406',
    orderId: 4106,
    orderNumber: 'AUH-2026-4106',
    paymentStatus: 'partially_refunded',
    orderStatus: 'completed',
    reconciliationState: 'review_required',
    currency: 'AED',
    grossAmount: 860.0,
    netAmount: 540.0,
    paymentMethodLabel: 'Digital Wallet (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Mixed Retail & Shuttle',
    createdAt: '2026-12-18T11:30:00Z',
    settledAt: '2026-12-18T11:35:00Z',
    airportSiteId: 1
  },
  {
    id: 9407,
    transactionRef: 'TXN-AUH-2026-9407',
    orderId: 4107,
    orderNumber: 'AUH-2026-4107',
    paymentStatus: 'captured',
    orderStatus: 'completed',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 410.0,
    netAmount: 401.8,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Airport Shuttle',
    createdAt: '2026-12-15T06:45:00Z',
    settledAt: '2026-12-15T06:49:00Z',
    airportSiteId: 1
  },
  {
    id: 9408,
    transactionRef: 'TXN-AUH-2026-9408',
    orderId: 4108,
    orderNumber: 'AUH-2026-4108',
    paymentStatus: 'voided',
    orderStatus: 'cancelled',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 190.0,
    netAmount: 0.0,
    paymentMethodLabel: 'Digital Wallet (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Duty Free',
    createdAt: '2026-12-13T16:12:00Z',
    settledAt: null,
    airportSiteId: 1
  },
  {
    id: 9409,
    transactionRef: 'TXN-AUH-2026-9409',
    orderId: 4109,
    orderNumber: 'AUH-2026-4109',
    paymentStatus: 'captured',
    orderStatus: 'processing',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 975.0,
    netAmount: 955.5,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Duty Free',
    createdAt: '2026-12-11T10:08:00Z',
    settledAt: '2026-12-11T10:12:00Z',
    airportSiteId: 1
  },
  {
    id: 9410,
    transactionRef: 'TXN-AUH-2026-9410',
    orderId: 4110,
    orderNumber: 'AUH-2026-4110',
    paymentStatus: 'refunded',
    orderStatus: 'refunded',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 350.0,
    netAmount: 0.0,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Travel Retail',
    createdAt: '2026-12-06T13:20:00Z',
    settledAt: '2026-12-06T13:24:00Z',
    airportSiteId: 1
  },
  {
    id: 9411,
    transactionRef: 'TXN-AUH-2026-9411',
    orderId: 4111,
    orderNumber: 'AUH-2026-4111',
    paymentStatus: 'captured',
    orderStatus: 'completed',
    reconciliationState: 'matched',
    currency: 'AED',
    grossAmount: 525.0,
    netAmount: 514.5,
    paymentMethodLabel: 'Digital Wallet (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Mixed Retail & Shuttle',
    createdAt: '2026-12-02T20:10:00Z',
    settledAt: '2026-12-02T20:15:00Z',
    airportSiteId: 1
  },
  {
    id: 9412,
    transactionRef: 'TXN-AUH-2026-9412',
    orderId: 4112,
    orderNumber: 'AUH-2026-4112',
    paymentStatus: 'pending_settlement',
    orderStatus: 'on-hold',
    reconciliationState: 'review_required',
    currency: 'AED',
    grossAmount: 710.0,
    netAmount: 695.8,
    paymentMethodLabel: 'Card Network (Synthetic)',
    providerLabel: 'Pending Provider Contract',
    channelScope: 'Duty Free',
    createdAt: '2026-11-28T07:55:00Z',
    settledAt: null,
    airportSiteId: 1
  }
];

function getPresetCutoffMs(preset: TransactionDatePreset): number | null {
  if (preset === 'all') return null;
  const anchorMs = Date.parse(SYNTHETIC_TRANSACTIONS_ANCHOR_ISO);
  const days = preset === '7d' ? 7 : preset === '14d' ? 14 : 30;
  return anchorMs - days * 24 * 60 * 60 * 1000;
}

export function queryMockTransactionsPage(query: TransactionsPageQuery): TransactionsPage {
  const search = query.search.trim().toLowerCase();
  const paymentStatus = query.paymentStatus.trim().toLowerCase();
  const orderStatus = query.orderStatus.trim().toLowerCase();
  const cutoffMs = getPresetCutoffMs(query.datePreset);
  const fromMs = query.dateFrom ? Date.parse(`${query.dateFrom}T00:00:00Z`) : Number.NaN;
  const toMs = query.dateTo ? Date.parse(`${query.dateTo}T23:59:59Z`) : Number.NaN;

  const filtered = MOCK_STAFF_TRANSACTIONS.filter((item) => {
    if (paymentStatus && paymentStatus !== 'all' && item.paymentStatus.toLowerCase() !== paymentStatus) {
      return false;
    }
    if (orderStatus && orderStatus !== 'all' && item.orderStatus.toLowerCase() !== orderStatus) {
      return false;
    }

    const createdMs = item.createdAt ? Date.parse(item.createdAt) : Number.NaN;
    if (cutoffMs !== null && (!Number.isFinite(createdMs) || createdMs < cutoffMs)) {
      return false;
    }
    if (Number.isFinite(fromMs) && (!Number.isFinite(createdMs) || createdMs < fromMs)) {
      return false;
    }
    if (Number.isFinite(toMs) && (!Number.isFinite(createdMs) || createdMs > toMs)) {
      return false;
    }

    if (search.length > 0) {
      const haystack = [
        item.transactionRef,
        item.orderNumber,
        item.channelScope,
        item.paymentMethodLabel,
        item.paymentStatus,
        item.orderStatus
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }

    return true;
  });

  const perPage = Math.max(1, Math.floor(query.perPage));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Math.floor(query.page)), totalPages);
  const start = (page - 1) * perPage;

  return {
    items: filtered.slice(start, start + perPage),
    page,
    perPage,
    total,
    totalPages
  };
}
