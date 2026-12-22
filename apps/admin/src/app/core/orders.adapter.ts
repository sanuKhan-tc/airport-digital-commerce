/**
 * Typed staff orders adapter prepared for Codex WP-003 OpenAPI contract.
 * Follows WP-002 REST conventions under `/wp-json/airport-commerce/v1/staff/orders`:
 *   - GET /staff/orders?page=&per_page=&search=&status=
 *   - GET /staff/orders/{order_id}
 *
 * Strictly read-only: no status mutations, refunds, or payment actions.
 * Never includes passport numbers, payment tokens, or real passenger PII.
 */

export type OrderFulfillmentStatus =
  | 'pending'
  | 'processing'
  | 'on-hold'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'failed';

export interface OrderTotals {
  readonly currency: string;
  readonly subtotal: string;
  readonly discount: string;
  readonly tax: string;
  readonly total: string;
}

export interface OrderLineItem {
  readonly id: number;
  readonly productId: number | null;
  readonly variationId: number | null;
  readonly name: string;
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: string;
  readonly lineTotal: string;
  readonly categoryName?: string | null;
  readonly operationalOwner?: string | null;
  readonly pickupLocationId?: string | null;
}

export interface StaffOrder {
  readonly id: number;
  readonly orderNumber: string;
  readonly airportSiteId: number;
  readonly createdAt: string;
  readonly status: OrderFulfillmentStatus;
  readonly statusLabel: string;
  readonly customerReference: string;
  readonly totals: OrderTotals;
  readonly itemCount: number;
  readonly lineItems: readonly OrderLineItem[];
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
}

export interface OrderPageResponse extends OrderPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export class OrderPermissionError extends Error {
  constructor(
    message = 'WordPress order read capability is required to view orders on this airport site.'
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

const VALID_ORDER_STATUSES: ReadonlySet<string> = new Set([
  'pending',
  'processing',
  'on-hold',
  'completed',
  'cancelled',
  'refunded',
  'failed'
]);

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

export function formatOrderDate(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC'
  }).format(new Date(parsed)) + ' UTC';
}

export function formatOrderStatusLabel(status: OrderFulfillmentStatus): string {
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
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidTotals(value: unknown): value is OrderTotals {
  if (!isRecord(value)) return false;
  return (
    typeof value['currency'] === 'string' &&
    typeof value['subtotal'] === 'string' &&
    typeof value['discount'] === 'string' &&
    typeof value['tax'] === 'string' &&
    typeof value['total'] === 'string'
  );
}

function isValidLineItem(value: unknown): value is OrderLineItem {
  if (!isRecord(value)) return false;
  return (
    typeof value['id'] === 'number' &&
    Number.isInteger(value['id']) &&
    (value['productId'] === null || typeof value['productId'] === 'number') &&
    (value['variationId'] === null || typeof value['variationId'] === 'number') &&
    typeof value['name'] === 'string' &&
    typeof value['sku'] === 'string' &&
    typeof value['quantity'] === 'number' &&
    typeof value['unitPrice'] === 'string' &&
    typeof value['lineTotal'] === 'string'
  );
}

export function parseStaffOrder(payload: unknown): StaffOrder {
  if (!isRecord(payload)) {
    throw new OrderFetchError('Invalid order response payload.');
  }

  const status = payload['status'];
  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['orderNumber'] === 'string' &&
    typeof payload['airportSiteId'] === 'number' &&
    Number.isInteger(payload['airportSiteId']) &&
    typeof payload['createdAt'] === 'string' &&
    typeof status === 'string' &&
    VALID_ORDER_STATUSES.has(status) &&
    typeof payload['customerReference'] === 'string' &&
    isValidTotals(payload['totals']) &&
    typeof payload['itemCount'] === 'number' &&
    Array.isArray(payload['lineItems']) &&
    payload['lineItems'].every(isValidLineItem);

  if (!valid) {
    throw new OrderFetchError('Order schema validation failed against WP-003 contract.');
  }

  const typedStatus = status as OrderFulfillmentStatus;
  const statusLabel =
    typeof payload['statusLabel'] === 'string' && payload['statusLabel'].trim().length > 0
      ? payload['statusLabel']
      : formatOrderStatusLabel(typedStatus);

  return {
    id: payload['id'] as number,
    orderNumber: payload['orderNumber'] as string,
    airportSiteId: payload['airportSiteId'] as number,
    createdAt: payload['createdAt'] as string,
    status: typedStatus,
    statusLabel,
    customerReference: payload['customerReference'] as string,
    totals: payload['totals'] as OrderTotals,
    itemCount: payload['itemCount'] as number,
    lineItems: (payload['lineItems'] as OrderLineItem[]).map((item) => ({
      ...item,
      categoryName: typeof item.categoryName === 'string' ? item.categoryName : null,
      operationalOwner: typeof item.operationalOwner === 'string' ? item.operationalOwner : null,
      pickupLocationId: typeof item.pickupLocationId === 'string' ? item.pickupLocationId : null
    })),
    fulfillmentChannel:
      typeof payload['fulfillmentChannel'] === 'string' ? payload['fulfillmentChannel'] : null,
    pickupLocationId:
      typeof payload['pickupLocationId'] === 'string' ? payload['pickupLocationId'] : null
  };
}

export function parseOrderPage(payload: unknown): OrderPage {
  if (!isRecord(payload)) {
    throw new OrderFetchError('Invalid orders page response payload.');
  }

  if (
    !Array.isArray(payload['items']) ||
    typeof payload['page'] !== 'number' ||
    typeof payload['perPage'] !== 'number' ||
    typeof payload['total'] !== 'number' ||
    typeof payload['totalPages'] !== 'number'
  ) {
    throw new OrderFetchError('Orders page schema validation failed against WP-003 contract.');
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
 * Clearly labeled synthetic mock orders aligned to retail & shuttle operations
 * and the proposed WP-003 OpenAPI schema. Zero real passenger or payment data.
 */
export const MOCK_STAFF_ORDERS: readonly StaffOrder[] = [
  {
    id: 2048,
    orderNumber: 'AUH-2026-2048',
    airportSiteId: 1,
    createdAt: '2026-12-22T12:18:00Z',
    status: 'pending',
    statusLabel: 'Pending',
    customerReference: 'Order Ref #PAX-4810',
    fulfillmentChannel: 'Terminal A Pickup',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    totals: { currency: 'AED', subtotal: '625.00', discount: '25.00', tax: '30.00', total: '630.00' },
    itemCount: 2,
    lineItems: [
      {
        id: 9001,
        productId: 1001,
        variationId: 10012,
        name: 'Signature Amber Oud Gift Set (100ml Gift Box)',
        sku: 'DF-AUH-001-100ML',
        quantity: 1,
        unitPrice: '485.00',
        lineTotal: '485.00',
        categoryName: 'Duty Free',
        operationalOwner: 'Terminal A Duty Free Ops',
        pickupLocationId: 'AUH-TA-DF-EAST-01'
      },
      {
        id: 9002,
        productId: 1004,
        variationId: 10041,
        name: 'Artisan Emirati Dates Assortment Box (500g)',
        sku: 'DF-AUH-019-500G',
        quantity: 1,
        unitPrice: '140.00',
        lineTotal: '140.00',
        categoryName: 'Duty Free',
        operationalOwner: 'Terminal A Confectionery Desk',
        pickupLocationId: 'AUH-TA-DF-CENT-03'
      }
    ]
  },
  {
    id: 2047,
    orderNumber: 'AUH-2026-2047',
    airportSiteId: 1,
    createdAt: '2026-12-22T11:54:00Z',
    status: 'processing',
    statusLabel: 'Processing',
    customerReference: 'Order Ref #PAX-4809',
    fulfillmentChannel: 'Curbside West Dispatch',
    pickupLocationId: 'AUH-CW-BAY-02',
    totals: { currency: 'AED', subtotal: '540.00', discount: '0.00', tax: '27.00', total: '567.00' },
    itemCount: 1,
    lineItems: [
      {
        id: 9003,
        productId: 1003,
        variationId: 10032,
        name: 'Express Curbside to Yas Island Transfer (Family 4-Seat)',
        sku: 'SHU-AUH-003-FAM',
        quantity: 1,
        unitPrice: '540.00',
        lineTotal: '540.00',
        categoryName: 'Airport Shuttle',
        operationalOwner: 'AUH Shuttle Dispatch Desk',
        pickupLocationId: 'AUH-CW-BAY-02'
      }
    ]
  },
  {
    id: 2046,
    orderNumber: 'AUH-2026-2046',
    airportSiteId: 1,
    createdAt: '2026-12-22T11:20:00Z',
    status: 'on-hold',
    statusLabel: 'On Hold',
    customerReference: 'Order Ref #PAX-4804',
    fulfillmentChannel: 'Transfer Zone Kiosk',
    pickupLocationId: 'AUH-TZ-TR-KIOSK-02',
    totals: { currency: 'AED', subtotal: '395.00', discount: '0.00', tax: '19.75', total: '414.75' },
    itemCount: 2,
    lineItems: [
      {
        id: 9004,
        productId: 1005,
        variationId: 10051,
        name: 'Universal Travel Power Adapter (GaN 65W · Matte Obsidian)',
        sku: 'TRV-AUH-007-BLK',
        quantity: 1,
        unitPrice: '210.00',
        lineTotal: '210.00',
        categoryName: 'Travel Retail',
        operationalOwner: 'Merchandising & Travel Retail Team',
        pickupLocationId: 'AUH-TA-TR-GATE-B12'
      },
      {
        id: 9005,
        productId: 1006,
        variationId: 10061,
        name: 'Cabin Compression Travel Organizer Set (Deep Teal)',
        sku: 'TRV-AUH-022-TEAL',
        quantity: 1,
        unitPrice: '185.00',
        lineTotal: '185.00',
        categoryName: 'Travel Retail',
        operationalOwner: 'Merchandising & Travel Retail Team',
        pickupLocationId: 'AUH-TZ-TR-KIOSK-02'
      }
    ]
  },
  {
    id: 2045,
    orderNumber: 'AUH-2026-2045',
    airportSiteId: 1,
    createdAt: '2026-12-22T10:42:00Z',
    status: 'completed',
    statusLabel: 'Completed',
    customerReference: 'Order Ref #PAX-4798',
    fulfillmentChannel: 'Terminal A Pickup',
    pickupLocationId: 'AUH-TZ-DF-SOUTH-01',
    totals: { currency: 'AED', subtotal: '350.00', discount: '0.00', tax: '17.50', total: '367.50' },
    itemCount: 2,
    lineItems: [
      {
        id: 9006,
        productId: 1009,
        variationId: 10092,
        name: 'Spiced Cardamom Arabic Coffee Tin (500g Gift Tin)',
        sku: 'DF-AUH-044-500G',
        quantity: 2,
        unitPrice: '175.00',
        lineTotal: '350.00',
        categoryName: 'Duty Free',
        operationalOwner: 'Terminal A Confectionery Desk',
        pickupLocationId: 'AUH-TZ-DF-SOUTH-01'
      }
    ]
  },
  {
    id: 2044,
    orderNumber: 'AUH-2026-2044',
    airportSiteId: 1,
    createdAt: '2026-12-22T09:58:00Z',
    status: 'processing',
    statusLabel: 'Processing',
    customerReference: 'Order Ref #PAX-4791',
    fulfillmentChannel: 'Curbside West Dispatch',
    pickupLocationId: 'AUH-CW-BAY-04',
    totals: { currency: 'AED', subtotal: '290.00', discount: '0.00', tax: '14.50', total: '304.50' },
    itemCount: 2,
    lineItems: [
      {
        id: 9007,
        productId: 1002,
        variationId: 10021,
        name: 'Terminal A to Corniche Central Shuttle Pass (Single Seat)',
        sku: 'SHU-AUH-002-STD',
        quantity: 2,
        unitPrice: '145.00',
        lineTotal: '290.00',
        categoryName: 'Airport Shuttle',
        operationalOwner: 'AUH Shuttle Dispatch Desk',
        pickupLocationId: 'AUH-CW-BAY-04'
      }
    ]
  },
  {
    id: 2043,
    orderNumber: 'AUH-2026-2043',
    airportSiteId: 1,
    createdAt: '2026-12-22T09:15:00Z',
    status: 'completed',
    statusLabel: 'Completed',
    customerReference: 'Order Ref #PAX-4787',
    fulfillmentChannel: 'Terminal A Pickup',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    totals: { currency: 'AED', subtotal: '320.00', discount: '0.00', tax: '16.00', total: '336.00' },
    itemCount: 1,
    lineItems: [
      {
        id: 9008,
        productId: 1001,
        variationId: 10011,
        name: 'Signature Amber Oud Gift Set (50ml Travel Edition)',
        sku: 'DF-AUH-001-50ML',
        quantity: 1,
        unitPrice: '320.00',
        lineTotal: '320.00',
        categoryName: 'Duty Free',
        operationalOwner: 'Terminal A Duty Free Ops',
        pickupLocationId: 'AUH-TA-DF-EAST-01'
      }
    ]
  },
  {
    id: 2042,
    orderNumber: 'AUH-2026-2042',
    airportSiteId: 1,
    createdAt: '2026-12-22T08:30:00Z',
    status: 'cancelled',
    statusLabel: 'Cancelled',
    customerReference: 'Order Ref #PAX-4782',
    fulfillmentChannel: 'Terminal A Pickup',
    pickupLocationId: 'AUH-TA-TR-GATE-B12',
    totals: { currency: 'AED', subtotal: '210.00', discount: '0.00', tax: '10.50', total: '220.50' },
    itemCount: 1,
    lineItems: [
      {
        id: 9009,
        productId: 1005,
        variationId: 10052,
        name: 'Universal Travel Power Adapter (GaN 65W · Desert Sand)',
        sku: 'TRV-AUH-007-SND',
        quantity: 1,
        unitPrice: '210.00',
        lineTotal: '210.00',
        categoryName: 'Travel Retail',
        operationalOwner: 'Merchandising & Travel Retail Team',
        pickupLocationId: 'AUH-TA-TR-GATE-B12'
      }
    ]
  },
  {
    id: 2041,
    orderNumber: 'AUH-2026-2041',
    airportSiteId: 1,
    createdAt: '2026-12-22T07:50:00Z',
    status: 'pending',
    statusLabel: 'Pending',
    customerReference: 'Order Ref #PAX-4775',
    fulfillmentChannel: 'Curbside West Dispatch',
    pickupLocationId: 'AUH-CW-BAY-04',
    totals: { currency: 'AED', subtotal: '260.00', discount: '0.00', tax: '13.00', total: '273.00' },
    itemCount: 1,
    lineItems: [
      {
        id: 9010,
        productId: 1002,
        variationId: 10022,
        name: 'Terminal A to Corniche Central Shuttle Pass (Return Flexible)',
        sku: 'SHU-AUH-002-RET',
        quantity: 1,
        unitPrice: '260.00',
        lineTotal: '260.00',
        categoryName: 'Airport Shuttle',
        operationalOwner: 'AUH Shuttle Dispatch Desk',
        pickupLocationId: 'AUH-CW-BAY-04'
      }
    ]
  }
];

export function queryMockOrderPage(query: OrderPageQuery): OrderPage {
  const safePerPage = Math.min(100, Math.max(1, Math.floor(query.perPage)));
  const search = query.search.trim().toLowerCase();
  const status = query.status.trim().toLowerCase();

  const matched = MOCK_STAFF_ORDERS.filter((order) => {
    if (status && status !== 'all' && order.status !== status) {
      return false;
    }
    if (!search) return true;

    return (
      order.orderNumber.toLowerCase().includes(search) ||
      String(order.id).includes(search) ||
      order.customerReference.toLowerCase().includes(search) ||
      order.statusLabel.toLowerCase().includes(search) ||
      (order.fulfillmentChannel?.toLowerCase().includes(search) ?? false) ||
      order.lineItems.some(
        (li) =>
          li.sku.toLowerCase().includes(search) ||
          li.name.toLowerCase().includes(search)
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
