/**
 * Typed read-only Category Fulfillment Preview adapter for ADM-006.
 *
 * Architectural & security rules:
 * - Keeps WooCommerce order status (`wooOrderStatus`) strictly separate from
 *   proposed airport category fulfillment states (`proposedFulfillmentState`).
 * - No status mutations, refunds, or payment actions.
 * - Does not invent approved role permissions or backend endpoints.
 * - Fails closed inside any WordPress-hosted session until an approved backend
 *   contract injects `data-fulfillment-url`.
 * - Synthetic preview data is served ONLY outside WordPress (local preview).
 */

export type FulfillmentQueueCategory =
  | 'duty-free'
  | 'travel-retail'
  | 'airport-shuttle';

export type ProposedFulfillmentState =
  | 'queued'
  | 'picking'
  | 'ready_for_pickup'
  | 'dispatched'
  | 'handed_over'
  | 'exception';

export interface FulfillmentLineItem {
  readonly id: number;
  readonly productId: number;
  readonly name: string;
  readonly sku: string;
  readonly quantity: number;
}

export interface FulfillmentWorkItem {
  readonly id: number;
  readonly queueRef: string;
  readonly orderId: number;
  readonly orderNumber: string;
  readonly categoryQueue: FulfillmentQueueCategory;
  readonly categoryLabel: string;
  /** Authoritative WooCommerce order status slug (kept separate from fulfillment). */
  readonly wooOrderStatus: string;
  /** Proposed airport category fulfillment state (unapproved preview). */
  readonly proposedFulfillmentState: string;
  /** Optional native WooCommerce Fulfillments API status (null when unavailable). */
  readonly nativeWooFulfillmentStatus?: string | null;
  readonly operationalOwner: string;
  readonly pickupLocationId: string;
  readonly createdAt: string | null;
  readonly lineItems: readonly FulfillmentLineItem[];
  readonly airportSiteId?: number | null;
}

export interface FulfillmentPage {
  readonly items: readonly FulfillmentWorkItem[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface FulfillmentPageQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly categoryQueue: string;
  readonly wooOrderStatus: string;
  readonly proposedFulfillmentState: string;
}

export interface FulfillmentPageResponse extends FulfillmentPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export type FulfillmentBoundaryResolution =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

export class FulfillmentUnavailableError extends Error {
  constructor(
    message = 'Category fulfillment API is not configured or approved for this WordPress site. Failing closed per security policy.'
  ) {
    super(message);
    this.name = 'FulfillmentUnavailableError';
  }
}

export class FulfillmentPermissionError extends Error {
  constructor(
    message = 'Backend authorization is required to view category fulfillment queues on this airport site.'
  ) {
    super(message);
    this.name = 'FulfillmentPermissionError';
  }
}

export class FulfillmentNotFoundError extends Error {
  constructor(message = 'The requested fulfillment work item was not found on this airport site.') {
    super(message);
    this.name = 'FulfillmentNotFoundError';
  }
}

export class FulfillmentFetchError extends Error {
  constructor(message = 'Unable to load category fulfillment records from the WordPress REST boundary.') {
    super(message);
    this.name = 'FulfillmentFetchError';
  }
}

/**
 * Resolves the fulfillment data boundary:
 * 1. Explicit `data-fulfillment-url` + `data-rest-nonce` -> pending live WordPress REST mode.
 * 2. WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) without
 *    `data-fulfillment-url` -> FAIL CLOSED (never silently render mocks or invent endpoints).
 * 3. Outside WordPress (none of the attributes present) -> local synthetic preview mode.
 */
export function resolveFulfillmentBoundary(config: {
  readonly sessionUrl?: string | null;
  readonly restNonce?: string | null;
  readonly fulfillmentUrl?: string | null;
}): FulfillmentBoundaryResolution {
  const fulfillmentUrl = config.fulfillmentUrl?.trim() || '';
  const sessionUrl = config.sessionUrl?.trim() || '';
  const nonce = config.restNonce?.trim() || '';

  if (fulfillmentUrl && nonce) {
    return {
      mode: 'wordpress-rest',
      baseUrl: fulfillmentUrl.replace(/\/+$/, ''),
      nonce
    };
  }

  if (sessionUrl || nonce || fulfillmentUrl) {
    return {
      mode: 'fail-closed',
      reason:
        'Category fulfillment endpoint is not configured on this WordPress-hosted session. Failing closed until operations and backend contracts are approved.'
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

export function formatWooOrderStatusLabel(status: string): string {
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
    default:
      return humanizeSlug(status) || status;
  }
}

export function formatProposedFulfillmentLabel(state: string): string {
  switch (state.toLowerCase()) {
    case 'queued':
      return 'Queued';
    case 'picking':
      return 'Picking';
    case 'ready_for_pickup':
      return 'Ready for Pickup';
    case 'dispatched':
      return 'Dispatched';
    case 'handed_over':
      return 'Handed Over';
    case 'exception':
      return 'Exception';
    default:
      return humanizeSlug(state) || state;
  }
}

export function formatFulfillmentDate(isoDate: string | null | undefined): string {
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

export function countFulfillmentUnits(item: FulfillmentWorkItem): number {
  return item.lineItems.reduce((sum, li) => sum + li.quantity, 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidLineItem(value: unknown): value is FulfillmentLineItem {
  if (!isRecord(value)) return false;
  return (
    typeof value['id'] === 'number' &&
    Number.isInteger(value['id']) &&
    typeof value['productId'] === 'number' &&
    Number.isInteger(value['productId']) &&
    typeof value['name'] === 'string' &&
    typeof value['sku'] === 'string' &&
    typeof value['quantity'] === 'number' &&
    Number.isInteger(value['quantity'])
  );
}

export function parseFulfillmentWorkItem(payload: unknown): FulfillmentWorkItem {
  if (!isRecord(payload)) {
    throw new FulfillmentFetchError('Invalid fulfillment work item payload.');
  }

  const createdAt = payload['createdAt'];
  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['queueRef'] === 'string' &&
    typeof payload['orderId'] === 'number' &&
    Number.isInteger(payload['orderId']) &&
    typeof payload['orderNumber'] === 'string' &&
    typeof payload['categoryQueue'] === 'string' &&
    typeof payload['categoryLabel'] === 'string' &&
    typeof payload['wooOrderStatus'] === 'string' &&
    typeof payload['proposedFulfillmentState'] === 'string' &&
    typeof payload['operationalOwner'] === 'string' &&
    typeof payload['pickupLocationId'] === 'string' &&
    (createdAt === null || typeof createdAt === 'string') &&
    Array.isArray(payload['lineItems']) &&
    payload['lineItems'].every(isValidLineItem);

  if (!valid) {
    throw new FulfillmentFetchError('Fulfillment work item schema validation failed.');
  }

  return {
    id: payload['id'] as number,
    queueRef: payload['queueRef'] as string,
    orderId: payload['orderId'] as number,
    orderNumber: payload['orderNumber'] as string,
    categoryQueue: payload['categoryQueue'] as FulfillmentQueueCategory,
    categoryLabel: payload['categoryLabel'] as string,
    wooOrderStatus: payload['wooOrderStatus'] as string,
    proposedFulfillmentState: payload['proposedFulfillmentState'] as string,
    nativeWooFulfillmentStatus:
      typeof payload['nativeWooFulfillmentStatus'] === 'string'
        ? payload['nativeWooFulfillmentStatus']
        : null,
    operationalOwner: payload['operationalOwner'] as string,
    pickupLocationId: payload['pickupLocationId'] as string,
    createdAt: createdAt as string | null,
    lineItems: payload['lineItems'] as FulfillmentLineItem[],
    airportSiteId: typeof payload['airportSiteId'] === 'number' ? payload['airportSiteId'] : null
  };
}

export function parseFulfillmentPage(payload: unknown): FulfillmentPage {
  if (!isRecord(payload)) {
    throw new FulfillmentFetchError('Invalid fulfillment page payload.');
  }

  if (
    !Array.isArray(payload['items']) ||
    typeof payload['page'] !== 'number' ||
    typeof payload['perPage'] !== 'number' ||
    typeof payload['total'] !== 'number' ||
    typeof payload['totalPages'] !== 'number'
  ) {
    throw new FulfillmentFetchError('Fulfillment page schema validation failed.');
  }

  return {
    items: payload['items'].map((item) => parseFulfillmentWorkItem(item)),
    page: payload['page'],
    perPage: payload['perPage'],
    total: payload['total'],
    totalPages: Math.max(1, payload['totalPages'])
  };
}

/**
 * Clearly labeled synthetic category fulfillment work queues for local preview only.
 * Zero real passenger, customer, payment, or passport data.
 */
export const MOCK_FULFILLMENT_QUEUES: readonly FulfillmentWorkItem[] = [
  {
    id: 6001,
    queueRef: 'FUL-DF-6001',
    orderId: 2048,
    orderNumber: 'AUH-2026-2048',
    categoryQueue: 'duty-free',
    categoryLabel: 'Duty Free Retail',
    wooOrderStatus: 'processing',
    proposedFulfillmentState: 'picking',
    nativeWooFulfillmentStatus: 'unfulfilled',
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    createdAt: '2026-12-23T06:12:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 1, productId: 1001, name: 'Signature Amber Oud Gift Set (100ml)', sku: 'DF-AUH-001-100ML', quantity: 1 },
      { id: 2, productId: 1004, name: 'Artisan Emirati Dates Assortment Box (500g)', sku: 'DF-AUH-019-500G', quantity: 1 }
    ]
  },
  {
    id: 6002,
    queueRef: 'FUL-SHU-6002',
    orderId: 2047,
    orderNumber: 'AUH-2026-2047',
    categoryQueue: 'airport-shuttle',
    categoryLabel: 'Airport Shuttle',
    wooOrderStatus: 'processing',
    proposedFulfillmentState: 'dispatched',
    nativeWooFulfillmentStatus: 'partially_fulfilled',
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-02',
    createdAt: '2026-12-23T05:50:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 3, productId: 1003, name: 'Express Curbside to Yas Island Transfer (Family 4-Seat)', sku: 'SHU-AUH-003-FAM', quantity: 1 }
    ]
  },
  {
    id: 6003,
    queueRef: 'FUL-TRV-6003',
    orderId: 2046,
    orderNumber: 'AUH-2026-2046',
    categoryQueue: 'travel-retail',
    categoryLabel: 'Travel Retail',
    wooOrderStatus: 'on-hold',
    proposedFulfillmentState: 'queued',
    nativeWooFulfillmentStatus: 'unfulfilled',
    operationalOwner: 'Merchandising & Travel Retail Team',
    pickupLocationId: 'AUH-TZ-TR-KIOSK-02',
    createdAt: '2026-12-23T05:25:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 4, productId: 1005, name: 'Universal Travel Power Adapter (GaN 65W)', sku: 'TRV-AUH-007-BLK', quantity: 1 },
      { id: 5, productId: 1006, name: 'Cabin Compression Travel Organizer Set', sku: 'TRV-AUH-022-TEAL', quantity: 1 }
    ]
  },
  {
    id: 6004,
    queueRef: 'FUL-DF-6004',
    orderId: 2045,
    orderNumber: 'AUH-2026-2045',
    categoryQueue: 'duty-free',
    categoryLabel: 'Duty Free Retail',
    wooOrderStatus: 'completed',
    proposedFulfillmentState: 'handed_over',
    nativeWooFulfillmentStatus: 'fulfilled',
    operationalOwner: 'Terminal A Confectionery Desk',
    pickupLocationId: 'AUH-TZ-DF-SOUTH-01',
    createdAt: '2026-12-23T04:40:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 6, productId: 1009, name: 'Spiced Cardamom Arabic Coffee Tin (500g)', sku: 'DF-AUH-044-500G', quantity: 2 }
    ]
  },
  {
    id: 6005,
    queueRef: 'FUL-SHU-6005',
    orderId: 2044,
    orderNumber: 'AUH-2026-2044',
    categoryQueue: 'airport-shuttle',
    categoryLabel: 'Airport Shuttle',
    wooOrderStatus: 'processing',
    proposedFulfillmentState: 'ready_for_pickup',
    nativeWooFulfillmentStatus: 'unfulfilled',
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-04',
    createdAt: '2026-12-23T04:15:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 7, productId: 1002, name: 'Terminal A to Corniche Central Shuttle Pass', sku: 'SHU-AUH-002-STD', quantity: 2 }
    ]
  },
  {
    id: 6006,
    queueRef: 'FUL-TRV-6006',
    orderId: 2042,
    orderNumber: 'AUH-2026-2042',
    categoryQueue: 'travel-retail',
    categoryLabel: 'Travel Retail',
    wooOrderStatus: 'processing',
    proposedFulfillmentState: 'exception',
    nativeWooFulfillmentStatus: null,
    operationalOwner: 'Merchandising & Travel Retail Team',
    pickupLocationId: 'AUH-TA-TR-GATE-B12',
    createdAt: '2026-12-23T03:30:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 8, productId: 1005, name: 'Universal Travel Power Adapter (GaN 65W · Sand)', sku: 'TRV-AUH-007-SND', quantity: 1 }
    ]
  },
  {
    id: 6007,
    queueRef: 'FUL-DF-6007',
    orderId: 2043,
    orderNumber: 'AUH-2026-2043',
    categoryQueue: 'duty-free',
    categoryLabel: 'Duty Free Retail',
    wooOrderStatus: 'completed',
    proposedFulfillmentState: 'ready_for_pickup',
    nativeWooFulfillmentStatus: 'fulfilled',
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    createdAt: '2026-12-23T02:55:00Z',
    airportSiteId: 1,
    lineItems: [
      { id: 9, productId: 1001, name: 'Signature Amber Oud Gift Set (50ml)', sku: 'DF-AUH-001-50ML', quantity: 1 }
    ]
  }
];

export function queryMockFulfillmentPage(query: FulfillmentPageQuery): FulfillmentPage {
  const safePerPage = Math.min(100, Math.max(1, Math.floor(query.perPage)));
  const search = query.search.trim().toLowerCase();
  const categoryQueue = query.categoryQueue.trim().toLowerCase();
  const wooOrderStatus = query.wooOrderStatus.trim().toLowerCase();
  const proposedState = query.proposedFulfillmentState.trim().toLowerCase();

  const matched = MOCK_FULFILLMENT_QUEUES.filter((item) => {
    if (categoryQueue && categoryQueue !== 'all' && item.categoryQueue !== categoryQueue) {
      return false;
    }
    if (wooOrderStatus && wooOrderStatus !== 'all' && item.wooOrderStatus.toLowerCase() !== wooOrderStatus) {
      return false;
    }
    if (proposedState && proposedState !== 'all' && item.proposedFulfillmentState.toLowerCase() !== proposedState) {
      return false;
    }
    if (!search) return true;

    return (
      item.queueRef.toLowerCase().includes(search) ||
      item.orderNumber.toLowerCase().includes(search) ||
      String(item.id).includes(search) ||
      item.categoryLabel.toLowerCase().includes(search) ||
      item.operationalOwner.toLowerCase().includes(search) ||
      item.pickupLocationId.toLowerCase().includes(search) ||
      item.lineItems.some(
        (li) => li.name.toLowerCase().includes(search) || li.sku.toLowerCase().includes(search)
      )
    );
  });

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / safePerPage));
  const safePage = Math.min(Math.max(1, Math.floor(query.page)), totalPages);
  const start = (safePage - 1) * safePerPage;

  return {
    items: matched.slice(start, start + safePerPage),
    page: safePage,
    perPage: safePerPage,
    total,
    totalPages
  };
}
