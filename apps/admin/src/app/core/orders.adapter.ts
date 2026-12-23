/**
 * Typed staff orders adapter aligned to Codex WP-003 (`docs/contracts/orders-v1.yaml`).
 * Endpoints under `/wp-json/airport-commerce/v1/staff/orders`:
 *   - GET /staff/orders?page=&per_page=&search=&status=&fulfillment_status=
 *   - GET /staff/orders/{order_id}
 *
 * Strictly read-only: no status mutations, refunds, or payment actions.
 * Omits customer identity, contact/address data, payment metadata, and order notes.
 */

export interface OrderLineItem {
  readonly id: number;
  readonly productId: number;
  readonly name: string;
  readonly quantity: number;
  readonly total: string;
  /** Optional metadata if supplied by future contract extensions. */
  readonly sku?: string | null;
  readonly categoryName?: string | null;
  readonly operationalOwner?: string | null;
}

export interface StaffOrder {
  readonly id: number;
  readonly number: string;
  readonly createdAt: string | null;
  readonly status: string;
  readonly fulfillmentStatus: string | null;
  readonly currency: string;
  readonly total: string;
  readonly lineItems: readonly OrderLineItem[];
  /** Optional fields if supplied by future contract extensions. */
  readonly airportSiteId?: number | null;
  readonly fulfillmentChannel?: string | null;
  readonly pickupLocationId?: string | null;
}

export interface OrderPage {
  readonly items: readonly StaffOrder[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface OrderPageQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly status: string;
  readonly fulfillmentStatus: string;
}

export interface OrderPageResponse extends OrderPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export class OrderPermissionError extends Error {
  constructor(
    message = 'WordPress manage_airport_staff and edit_shop_orders capabilities are required to view orders on this airport site.'
  ) {
    super(message);
    this.name = 'OrderPermissionError';
  }
}

export class OrderNotFoundError extends Error {
  constructor(message = 'The requested order was not found on this airport site.') {
    super(message);
    this.name = 'OrderNotFoundError';
  }
}

export class OrderFetchError extends Error {
  constructor(message = 'Unable to load order records from the WordPress REST boundary.') {
    super(message);
    this.name = 'OrderFetchError';
  }
}

/**
 * Derives `/wp-json/airport-commerce/v1/staff/orders` from WordPress-injected
 * `data-session-url` (`/wp-json/airport-commerce/v1/staff/me`), or uses an explicit
 * `data-orders-url` attribute if provided. Returns null outside WordPress.
 */
export function resolveOrdersApiBase(
  sessionUrl: string | null | undefined,
  explicitOrdersUrl?: string | null
): string | null {
  const explicit = explicitOrdersUrl?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  const session = sessionUrl?.trim();
  if (!session) {
    return null;
  }

  const cleaned = session.replace(/\/+$/, '');
  if (/\/staff\/me$/i.test(cleaned)) {
    return cleaned.replace(/\/staff\/me$/i, '/staff/orders');
  }
  if (/\/me$/i.test(cleaned)) {
    return cleaned.replace(/\/me$/i, '/orders');
  }

  return `${cleaned}/orders`;
}

export function formatOrderMoney(currency: string, amount: string): string {
  const trimmed = amount.trim();
  if (!trimmed) return `${currency} —`;
  return `${currency} ${trimmed}`;
}

export function formatOrderDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) {
    return isoDate;
  }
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

function humanizeSlug(slug: string): string {
  return slug
    .replace(/^wc-/, '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatOrderStatusLabel(status: string): string {
  switch (status) {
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
    case 'failed':
      return 'Failed';
    default:
      return humanizeSlug(status) || status;
  }
}

export function formatFulfillmentStatusLabel(fulfillmentStatus: string | null): string {
  if (!fulfillmentStatus) return 'Not tracked';
  switch (fulfillmentStatus) {
    case 'fulfilled':
      return 'Fulfilled';
    case 'partially_fulfilled':
      return 'Partially Fulfilled';
    case 'unfulfilled':
      return 'Unfulfilled';
    case 'no_fulfillments':
      return 'No Fulfillments';
    default:
      return humanizeSlug(fulfillmentStatus) || fulfillmentStatus;
  }
}

export function countOrderUnits(order: StaffOrder): number {
  return order.lineItems.reduce((sum, item) => sum + item.quantity, 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidLineItem(value: unknown): value is OrderLineItem {
  if (!isRecord(value)) return false;
  return (
    typeof value['id'] === 'number' &&
    Number.isInteger(value['id']) &&
    typeof value['productId'] === 'number' &&
    Number.isInteger(value['productId']) &&
    typeof value['name'] === 'string' &&
    typeof value['quantity'] === 'number' &&
    Number.isInteger(value['quantity']) &&
    typeof value['total'] === 'string'
  );
}

/**
 * Runtime validator strictly aligned to `docs/contracts/orders-v1.yaml` `Order` schema.
 * Keeps optional fields optional and accepts any registered WooCommerce status or
 * fulfillmentStatus string (or null fulfillmentStatus / null createdAt).
 */
export function parseStaffOrder(payload: unknown): StaffOrder {
  if (!isRecord(payload)) {
    throw new OrderFetchError('Invalid order response payload.');
  }

  const createdAt = payload['createdAt'];
  const fulfillmentStatus = payload['fulfillmentStatus'];

  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['number'] === 'string' &&
    (createdAt === null || typeof createdAt === 'string') &&
    typeof payload['status'] === 'string' &&
    (fulfillmentStatus === null || typeof fulfillmentStatus === 'string') &&
    typeof payload['currency'] === 'string' &&
    typeof payload['total'] === 'string' &&
    Array.isArray(payload['lineItems']) &&
    payload['lineItems'].every(isValidLineItem);

  if (!valid) {
    throw new OrderFetchError('Order schema validation failed against WP-003 orders-v1.yaml contract.');
  }

  return {
    id: payload['id'] as number,
    number: payload['number'] as string,
    createdAt: createdAt as string | null,
    status: payload['status'] as string,
    fulfillmentStatus: fulfillmentStatus as string | null,
    currency: payload['currency'] as string,
    total: payload['total'] as string,
    lineItems: (payload['lineItems'] as OrderLineItem[]).map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      total: item.total,
      sku: typeof item.sku === 'string' ? item.sku : null,
      categoryName: typeof item.categoryName === 'string' ? item.categoryName : null,
      operationalOwner: typeof item.operationalOwner === 'string' ? item.operationalOwner : null
    })),
    airportSiteId: typeof payload['airportSiteId'] === 'number' ? payload['airportSiteId'] : null,
    fulfillmentChannel:
      typeof payload['fulfillmentChannel'] === 'string' ? payload['fulfillmentChannel'] : null,
    pickupLocationId:
      typeof payload['pickupLocationId'] === 'string' ? payload['pickupLocationId'] : null
  };
}

/**
 * Runtime validator strictly aligned to `docs/contracts/orders-v1.yaml` `OrderPage` schema.
 */
export function parseOrderPage(payload: unknown): OrderPage {
  if (!isRecord(payload)) {
    throw new OrderFetchError('Invalid orders page response payload.');
  }

  if (
    !Array.isArray(payload['items']) ||
    typeof payload['page'] !== 'number' ||
    !Number.isInteger(payload['page']) ||
    typeof payload['perPage'] !== 'number' ||
    !Number.isInteger(payload['perPage']) ||
    typeof payload['total'] !== 'number' ||
    !Number.isInteger(payload['total']) ||
    typeof payload['totalPages'] !== 'number' ||
    !Number.isInteger(payload['totalPages'])
  ) {
    throw new OrderFetchError('Orders page schema validation failed against WP-003 orders-v1.yaml contract.');
  }

  return {
    items: payload['items'].map((item) => parseStaffOrder(item)),
    page: payload['page'],
    perPage: payload['perPage'],
    total: payload['total'],
    totalPages: Math.max(1, payload['totalPages'])
  };
}

/**
 * Clearly labeled synthetic mock orders conforming 100% to `docs/contracts/orders-v1.yaml`.
 * Contains zero customer identity, contact/address, payment, or passport data.
 */
export const MOCK_STAFF_ORDERS: readonly StaffOrder[] = [
  {
    id: 2048,
    number: 'AUH-2026-2048',
    createdAt: '2026-12-22T12:18:00Z',
    status: 'pending',
    fulfillmentStatus: 'unfulfilled',
    currency: 'AED',
    total: '625.00',
    lineItems: [
      { id: 9001, productId: 1001, name: 'Signature Amber Oud Gift Set (100ml)', quantity: 1, total: '485.00' },
      { id: 9002, productId: 1004, name: 'Artisan Emirati Dates Assortment Box (500g)', quantity: 1, total: '140.00' }
    ]
  },
  {
    id: 2047,
    number: 'AUH-2026-2047',
    createdAt: '2026-12-22T11:54:00Z',
    status: 'processing',
    fulfillmentStatus: 'partially_fulfilled',
    currency: 'AED',
    total: '540.00',
    lineItems: [
      { id: 9003, productId: 1003, name: 'Express Curbside to Yas Island Transfer (Family 4-Seat)', quantity: 1, total: '540.00' }
    ]
  },
  {
    id: 2046,
    number: 'AUH-2026-2046',
    createdAt: '2026-12-22T11:20:00Z',
    status: 'on-hold',
    fulfillmentStatus: 'unfulfilled',
    currency: 'AED',
    total: '395.00',
    lineItems: [
      { id: 9004, productId: 1005, name: 'Universal Travel Power Adapter (GaN 65W)', quantity: 1, total: '210.00' },
      { id: 9005, productId: 1006, name: 'Cabin Compression Travel Organizer Set', quantity: 1, total: '185.00' }
    ]
  },
  {
    id: 2045,
    number: 'AUH-2026-2045',
    createdAt: '2026-12-22T10:42:00Z',
    status: 'completed',
    fulfillmentStatus: 'fulfilled',
    currency: 'AED',
    total: '350.00',
    lineItems: [
      { id: 9006, productId: 1009, name: 'Spiced Cardamom Arabic Coffee Tin (500g)', quantity: 2, total: '350.00' }
    ]
  },
  {
    id: 2044,
    number: 'AUH-2026-2044',
    createdAt: '2026-12-22T09:58:00Z',
    status: 'processing',
    fulfillmentStatus: 'unfulfilled',
    currency: 'AED',
    total: '290.00',
    lineItems: [
      { id: 9007, productId: 1002, name: 'Terminal A to Corniche Central Shuttle Pass', quantity: 2, total: '290.00' }
    ]
  },
  {
    id: 2043,
    number: 'AUH-2026-2043',
    createdAt: '2026-12-22T09:15:00Z',
    status: 'completed',
    fulfillmentStatus: 'fulfilled',
    currency: 'AED',
    total: '320.00',
    lineItems: [
      { id: 9008, productId: 1001, name: 'Signature Amber Oud Gift Set (50ml)', quantity: 1, total: '320.00' }
    ]
  },
  {
    id: 2042,
    number: 'AUH-2026-2042',
    createdAt: '2026-12-22T08:30:00Z',
    status: 'cancelled',
    fulfillmentStatus: 'no_fulfillments',
    currency: 'AED',
    total: '210.00',
    lineItems: [
      { id: 9009, productId: 1005, name: 'Universal Travel Power Adapter (GaN 65W)', quantity: 1, total: '210.00' }
    ]
  },
  {
    id: 2041,
    number: 'AUH-2026-2041',
    createdAt: '2026-12-22T07:50:00Z',
    status: 'pending',
    fulfillmentStatus: null,
    currency: 'AED',
    total: '260.00',
    lineItems: [
      { id: 9010, productId: 1002, name: 'Terminal A to Corniche Central Shuttle Pass (Return)', quantity: 1, total: '260.00' }
    ]
  }
];

export function queryMockOrderPage(query: OrderPageQuery): OrderPage {
  const safePerPage = Math.min(100, Math.max(1, Math.floor(query.perPage)));
  const search = query.search.trim().toLowerCase();
  const status = query.status.trim().toLowerCase();
  const fulfillment = query.fulfillmentStatus.trim().toLowerCase();

  const matched = MOCK_STAFF_ORDERS.filter((order) => {
    if (status && status !== 'all' && order.status.toLowerCase() !== status) {
      return false;
    }
    if (fulfillment && fulfillment !== 'all' && (order.fulfillmentStatus?.toLowerCase() ?? '') !== fulfillment) {
      return false;
    }
    if (!search) return true;

    return (
      order.number.toLowerCase().includes(search) ||
      String(order.id).includes(search) ||
      order.status.toLowerCase().includes(search) ||
      (order.fulfillmentStatus?.toLowerCase().includes(search) ?? false) ||
      order.lineItems.some((li) => li.name.toLowerCase().includes(search))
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
