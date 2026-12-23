/**
 * Typed read-only Promotions Management Preview adapter for ADM-009.
 *
 * Architectural & security rules:
 * - Strictly read-only preview: no coupon creation, no real cart discounts,
 *   no permission changes, and no live mutations.
 * - Fails closed inside any WordPress-hosted session until the backend
 *   promotions contract and staff capabilities are approved and
 *   `data-promotions-url` is injected.
 * - Synthetic preview data is served ONLY outside WordPress (local preview).
 * - Never exposes customer/passenger PII or browser storage secrets.
 */

export type PromotionStatus = 'active' | 'scheduled' | 'paused' | 'expired' | 'draft';

export type PromotionType =
  | 'percentage_discount'
  | 'fixed_cart'
  | 'category_bundle'
  | 'service_offer';

export type PromotionDateWindow = 'all' | 'active_now' | 'upcoming' | 'expired_window';

export interface StaffPromotion {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly promotionType: PromotionType | string;
  readonly discountLabel: string;
  readonly status: PromotionStatus | string;
  readonly channelScope: string;
  readonly minSpendCurrency: string;
  readonly minSpendAmount: number | null;
  readonly redemptionCount: number;
  readonly redemptionLimit: number | null;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly stackable: boolean;
  readonly governanceNote: string;
  readonly airportSiteId?: number | null;
}

export interface PromotionsPage {
  readonly items: readonly StaffPromotion[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface PromotionsPageQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly status: string;
  readonly channelScope: string;
  readonly dateWindow: PromotionDateWindow;
  readonly dateFrom?: string;
  readonly dateTo?: string;
}

export interface PromotionsPageResponse extends PromotionsPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export type PromotionsBoundaryResolution =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

export class PromotionsUnavailableError extends Error {
  constructor(
    message = 'Promotions API is not configured or approved for this WordPress site. Failing closed per security policy.'
  ) {
    super(message);
    this.name = 'PromotionsUnavailableError';
  }
}

export class PromotionsPermissionError extends Error {
  constructor(
    message = 'Backend authorization is required to view promotions and coupons on this airport site.'
  ) {
    super(message);
    this.name = 'PromotionsPermissionError';
  }
}

export class PromotionsNotFoundError extends Error {
  constructor(message = 'The requested promotion record was not found on this airport site.') {
    super(message);
    this.name = 'PromotionsNotFoundError';
  }
}

export class PromotionsFetchError extends Error {
  constructor(message = 'Unable to load promotions from the WordPress REST boundary.') {
    super(message);
    this.name = 'PromotionsFetchError';
  }
}

/**
 * Resolves the promotions data boundary:
 * 1. Explicit `data-promotions-url` + `data-rest-nonce` -> pending live WordPress REST mode.
 * 2. Any WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) without
 *    `data-promotions-url` -> FAIL CLOSED (never silently render synthetic rows).
 * 3. Outside WordPress (none of the attributes present) -> local synthetic preview mode.
 */
export function resolvePromotionsBoundary(config: {
  readonly sessionUrl?: string | null;
  readonly restNonce?: string | null;
  readonly promotionsUrl?: string | null;
}): PromotionsBoundaryResolution {
  const promotionsUrl = config.promotionsUrl?.trim() || '';
  const sessionUrl = config.sessionUrl?.trim() || '';
  const nonce = config.restNonce?.trim() || '';

  if (promotionsUrl && nonce) {
    return {
      mode: 'wordpress-rest',
      baseUrl: promotionsUrl.replace(/\/+$/, ''),
      nonce
    };
  }

  if (sessionUrl || nonce || promotionsUrl) {
    return {
      mode: 'fail-closed',
      reason:
        'Promotions endpoint is not configured on this WordPress-hosted session. Failing closed until backend contracts and staff permissions are approved.'
    };
  }

  return { mode: 'mock' };
}

function humanizeSlug(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatPromotionStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'active':
      return 'Active';
    case 'scheduled':
      return 'Scheduled';
    case 'paused':
      return 'Paused';
    case 'expired':
      return 'Expired';
    case 'draft':
      return 'Draft';
    default:
      return humanizeSlug(status) || status;
  }
}

export function formatPromotionTypeLabel(type: string): string {
  switch (type.toLowerCase()) {
    case 'percentage_discount':
      return 'Percentage Discount';
    case 'fixed_cart':
      return 'Fixed Cart Discount';
    case 'category_bundle':
      return 'Category Bundle';
    case 'service_offer':
      return 'Service Offer';
    default:
      return humanizeSlug(type) || type;
  }
}

export function formatPromotionDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;
  return (
    new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC'
    }).format(new Date(parsed)) + ' UTC'
  );
}

export function formatPromotionMinSpend(amount: number | null, currency: string): string {
  if (amount === null || !Number.isFinite(amount)) {
    return 'No minimum';
  }
  const safeCurrency = currency?.trim() || 'AED';
  return `${safeCurrency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatRedemptionUsage(count: number, limit: number | null): string {
  if (limit === null || !Number.isFinite(limit)) {
    return `${count.toLocaleString('en-US')} / Unlimited`;
  }
  return `${count.toLocaleString('en-US')} / ${limit.toLocaleString('en-US')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseStaffPromotion(payload: unknown): StaffPromotion {
  if (!isRecord(payload)) {
    throw new PromotionsFetchError('Invalid promotion payload.');
  }

  const startsAt = payload['startsAt'];
  const endsAt = payload['endsAt'];
  const minSpendAmount = payload['minSpendAmount'];
  const redemptionLimit = payload['redemptionLimit'];

  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['code'] === 'string' &&
    typeof payload['name'] === 'string' &&
    typeof payload['promotionType'] === 'string' &&
    typeof payload['discountLabel'] === 'string' &&
    typeof payload['status'] === 'string' &&
    typeof payload['channelScope'] === 'string' &&
    typeof payload['minSpendCurrency'] === 'string' &&
    (typeof minSpendAmount === 'number' || minSpendAmount === null || minSpendAmount === undefined) &&
    typeof payload['redemptionCount'] === 'number' &&
    Number.isInteger(payload['redemptionCount']) &&
    (typeof redemptionLimit === 'number' || redemptionLimit === null || redemptionLimit === undefined) &&
    (typeof startsAt === 'string' || startsAt === null || startsAt === undefined) &&
    (typeof endsAt === 'string' || endsAt === null || endsAt === undefined) &&
    typeof payload['stackable'] === 'boolean' &&
    typeof payload['governanceNote'] === 'string';

  if (!valid) {
    throw new PromotionsFetchError('Promotion record did not match the expected schema.');
  }

  const airportSiteId = payload['airportSiteId'];

  return {
    id: payload['id'] as number,
    code: payload['code'] as string,
    name: payload['name'] as string,
    promotionType: payload['promotionType'] as string,
    discountLabel: payload['discountLabel'] as string,
    status: payload['status'] as string,
    channelScope: payload['channelScope'] as string,
    minSpendCurrency: payload['minSpendCurrency'] as string,
    minSpendAmount: typeof minSpendAmount === 'number' ? minSpendAmount : null,
    redemptionCount: payload['redemptionCount'] as number,
    redemptionLimit: typeof redemptionLimit === 'number' ? redemptionLimit : null,
    startsAt: typeof startsAt === 'string' ? startsAt : null,
    endsAt: typeof endsAt === 'string' ? endsAt : null,
    stackable: payload['stackable'] as boolean,
    governanceNote: payload['governanceNote'] as string,
    airportSiteId: typeof airportSiteId === 'number' ? airportSiteId : null
  };
}

export function parsePromotionsPage(payload: unknown): PromotionsPage {
  if (!isRecord(payload)) {
    throw new PromotionsFetchError('Invalid promotions list response.');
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
    throw new PromotionsFetchError('Promotions pagination metadata is invalid.');
  }

  return {
    items: rawItems.map((entry) => parseStaffPromotion(entry)),
    page: Math.max(1, Math.floor(page)),
    perPage: Math.max(1, Math.floor(perPage)),
    total: Math.max(0, Math.floor(total)),
    totalPages: Math.max(1, Math.floor(totalPages))
  };
}

/**
 * Reference anchor date for deterministic synthetic date-window filtering
 * in local preview and automated E2E tests.
 */
export const SYNTHETIC_PROMOTIONS_ANCHOR_ISO = '2026-12-23T12:00:00Z';

/**
 * Clearly labeled synthetic promotions & coupons for local preview only.
 * Never applied to real carts; never contains customer PII.
 */
export const MOCK_STAFF_PROMOTIONS: readonly StaffPromotion[] = [
  {
    id: 8101,
    code: 'SYNTH-DF15',
    name: 'Winter Fragrance Duty Free Preview',
    promotionType: 'percentage_discount',
    discountLabel: '15% off (Synthetic)',
    status: 'active',
    channelScope: 'Duty Free',
    minSpendCurrency: 'AED',
    minSpendAmount: 350.0,
    redemptionCount: 142,
    redemptionLimit: 500,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: '2026-12-31T23:59:59Z',
    stackable: false,
    governanceNote: 'Synthetic campaign preview. Requires commercial approval and WooCommerce coupon policy.',
    airportSiteId: 1
  },
  {
    id: 8102,
    code: 'SYNTH-SHUTTLE25',
    name: 'Terminal Express Shuttle Credit',
    promotionType: 'service_offer',
    discountLabel: 'AED 25.00 off (Synthetic)',
    status: 'active',
    channelScope: 'Airport Shuttle',
    minSpendCurrency: 'AED',
    minSpendAmount: 120.0,
    redemptionCount: 88,
    redemptionLimit: 300,
    startsAt: '2026-12-10T00:00:00Z',
    endsAt: '2027-01-15T23:59:59Z',
    stackable: false,
    governanceNote: 'Synthetic shuttle offer. Live pricing rules remain backend-authoritative.',
    airportSiteId: 1
  },
  {
    id: 8103,
    code: 'SYNTH-TRV10',
    name: 'Travel Retail Essentials Tier',
    promotionType: 'percentage_discount',
    discountLabel: '10% off (Synthetic)',
    status: 'active',
    channelScope: 'Travel Retail',
    minSpendCurrency: 'AED',
    minSpendAmount: 200.0,
    redemptionCount: 64,
    redemptionLimit: null,
    startsAt: '2026-12-05T00:00:00Z',
    endsAt: '2027-01-05T23:59:59Z',
    stackable: true,
    governanceNote: 'Synthetic retail tier. Stacking rules pending backend validation.',
    airportSiteId: 1
  },
  {
    id: 8104,
    code: 'SYNTH-NEWYEAR50',
    name: 'New Year Terminal Basket Offer',
    promotionType: 'fixed_cart',
    discountLabel: 'AED 50.00 off (Synthetic)',
    status: 'scheduled',
    channelScope: 'Mixed Cart (Preview)',
    minSpendCurrency: 'AED',
    minSpendAmount: 500.0,
    redemptionCount: 0,
    redemptionLimit: 400,
    startsAt: '2026-12-28T00:00:00Z',
    endsAt: '2027-01-10T23:59:59Z',
    stackable: false,
    governanceNote: 'Scheduled synthetic preview. Not connected to live checkout or cart sessions.',
    airportSiteId: 1
  },
  {
    id: 8105,
    code: 'SYNTH-BUNDLE20',
    name: 'Confectionery & Gift Pack Bundle',
    promotionType: 'category_bundle',
    discountLabel: '20% bundle (Synthetic)',
    status: 'paused',
    channelScope: 'Duty Free',
    minSpendCurrency: 'AED',
    minSpendAmount: 250.0,
    redemptionCount: 31,
    redemptionLimit: 150,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: '2026-12-30T23:59:59Z',
    stackable: false,
    governanceNote: 'Paused synthetic preview pending inventory allocation confirmation.',
    airportSiteId: 1
  },
  {
    id: 8106,
    code: 'SYNTH-AUTUMN12',
    name: 'Autumn Transit Retail Preview',
    promotionType: 'percentage_discount',
    discountLabel: '12% off (Synthetic)',
    status: 'expired',
    channelScope: 'Travel Retail',
    minSpendCurrency: 'AED',
    minSpendAmount: 180.0,
    redemptionCount: 215,
    redemptionLimit: 250,
    startsAt: '2026-11-01T00:00:00Z',
    endsAt: '2026-11-30T23:59:59Z',
    stackable: false,
    governanceNote: 'Historical synthetic record for reporting layout verification.',
    airportSiteId: 1
  },
  {
    id: 8107,
    code: 'SYNTH-EARLYBIRD',
    name: 'Q1 Departure Pre-Order Concept',
    promotionType: 'fixed_cart',
    discountLabel: 'AED 40.00 off (Synthetic)',
    status: 'scheduled',
    channelScope: 'Duty Free',
    minSpendCurrency: 'AED',
    minSpendAmount: 420.0,
    redemptionCount: 0,
    redemptionLimit: 200,
    startsAt: '2027-01-02T00:00:00Z',
    endsAt: '2027-01-31T23:59:59Z',
    stackable: false,
    governanceNote: 'Upcoming synthetic preview. Activation disabled in read-only mode.',
    airportSiteId: 1
  },
  {
    id: 8108,
    code: 'SYNTH-FAMILY30',
    name: 'Group Shuttle Return Concept',
    promotionType: 'service_offer',
    discountLabel: 'AED 30.00 off (Synthetic)',
    status: 'draft',
    channelScope: 'Airport Shuttle',
    minSpendCurrency: 'AED',
    minSpendAmount: 240.0,
    redemptionCount: 0,
    redemptionLimit: 100,
    startsAt: null,
    endsAt: null,
    stackable: false,
    governanceNote: 'Unscheduled synthetic draft awaiting operations sign-off.',
    airportSiteId: 1
  },
  {
    id: 8109,
    code: 'SYNTH-WATCH100',
    name: 'Luxury Timepiece Threshold Preview',
    promotionType: 'fixed_cart',
    discountLabel: 'AED 100.00 off (Synthetic)',
    status: 'active',
    channelScope: 'Duty Free',
    minSpendCurrency: 'AED',
    minSpendAmount: 1500.0,
    redemptionCount: 19,
    redemptionLimit: 50,
    startsAt: '2026-12-12T00:00:00Z',
    endsAt: '2026-12-29T23:59:59Z',
    stackable: false,
    governanceNote: 'Synthetic high-value threshold preview. Excluded from real carts.',
    airportSiteId: 1
  },
  {
    id: 8110,
    code: 'SYNTH-TECH15',
    name: 'Travel Tech Accessories Bundle',
    promotionType: 'category_bundle',
    discountLabel: '15% bundle (Synthetic)',
    status: 'expired',
    channelScope: 'Travel Retail',
    minSpendCurrency: 'AED',
    minSpendAmount: 300.0,
    redemptionCount: 94,
    redemptionLimit: 120,
    startsAt: '2026-11-10T00:00:00Z',
    endsAt: '2026-12-10T23:59:59Z',
    stackable: false,
    governanceNote: 'Expired synthetic bundle preview.',
    airportSiteId: 1
  },
  {
    id: 8111,
    code: 'SYNTH-MIXED35',
    name: 'Retail + Shuttle Paired Credit',
    promotionType: 'fixed_cart',
    discountLabel: 'AED 35.00 off (Synthetic)',
    status: 'paused',
    channelScope: 'Mixed Cart (Preview)',
    minSpendCurrency: 'AED',
    minSpendAmount: 450.0,
    redemptionCount: 12,
    redemptionLimit: 100,
    startsAt: '2026-12-08T00:00:00Z',
    endsAt: '2027-01-08T23:59:59Z',
    stackable: false,
    governanceNote: 'Paused synthetic mixed-cart preview pending WP-005 contract approval.',
    airportSiteId: 1
  },
  {
    id: 8112,
    code: 'SYNTH-FESTIVE20',
    name: 'Terminal A Festive Showcase',
    promotionType: 'percentage_discount',
    discountLabel: '20% off (Synthetic)',
    status: 'active',
    channelScope: 'Duty Free',
    minSpendCurrency: 'AED',
    minSpendAmount: 600.0,
    redemptionCount: 77,
    redemptionLimit: 200,
    startsAt: '2026-12-15T00:00:00Z',
    endsAt: '2026-12-27T23:59:59Z',
    stackable: false,
    governanceNote: 'Synthetic seasonal showcase preview. Read-only inspection only.',
    airportSiteId: 1
  }
];

export function queryMockPromotionsPage(query: PromotionsPageQuery): PromotionsPage {
  const search = query.search.trim().toLowerCase();
  const status = query.status.trim().toLowerCase();
  const channelScope = query.channelScope.trim().toLowerCase();
  const anchorMs = Date.parse(SYNTHETIC_PROMOTIONS_ANCHOR_ISO);
  const fromMs = query.dateFrom ? Date.parse(`${query.dateFrom}T00:00:00Z`) : Number.NaN;
  const toMs = query.dateTo ? Date.parse(`${query.dateTo}T23:59:59Z`) : Number.NaN;

  const filtered = MOCK_STAFF_PROMOTIONS.filter((item) => {
    if (status && status !== 'all' && item.status.toLowerCase() !== status) {
      return false;
    }
    if (channelScope && channelScope !== 'all' && item.channelScope.toLowerCase() !== channelScope) {
      return false;
    }

    const startMs = item.startsAt ? Date.parse(item.startsAt) : Number.NaN;
    const endMs = item.endsAt ? Date.parse(item.endsAt) : Number.NaN;

    if (query.dateWindow === 'active_now') {
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || anchorMs < startMs || anchorMs > endMs) {
        return false;
      }
    } else if (query.dateWindow === 'upcoming') {
      if (!Number.isFinite(startMs) || startMs <= anchorMs) {
        return false;
      }
    } else if (query.dateWindow === 'expired_window') {
      if (!Number.isFinite(endMs) || endMs >= anchorMs) {
        return false;
      }
    }

    if (Number.isFinite(fromMs)) {
      if (!Number.isFinite(endMs) || endMs < fromMs) {
        return false;
      }
    }
    if (Number.isFinite(toMs)) {
      if (!Number.isFinite(startMs) || startMs > toMs) {
        return false;
      }
    }

    if (search.length > 0) {
      const haystack = [
        item.code,
        item.name,
        item.channelScope,
        item.discountLabel,
        item.status,
        item.promotionType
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
