/**
 * Typed staff catalog adapter aligned to Codex WP-002 (`docs/contracts/catalog-v1.yaml`).
 * Endpoints under `/wp-json/airport-commerce/v1/staff/catalog`:
 *   - GET /products?page=&per_page=&search=&category_id=
 *   - GET /products/{product_id}
 *   - GET /categories
 *   - GET /brands
 */

export type InventoryStatus = 'instock' | 'outofstock' | 'onbackorder';
export type BackorderMode = 'no' | 'notify' | 'yes';

export interface CatalogTerm {
  readonly id: number;
  readonly name: string;
  readonly slug: string;
}

export interface CatalogPrice {
  readonly currency: string;
  readonly current: string;
  readonly regular: string;
  readonly sale: string;
}

export interface CatalogInventory {
  readonly status: InventoryStatus;
  readonly quantity: number | null;
  readonly managed: boolean;
  readonly backorders: BackorderMode;
  readonly purchasable: boolean;
}

export interface CatalogVariation {
  readonly id: number;
  readonly attributes: Readonly<Record<string, string>>;
  readonly sku: string;
  readonly price: CatalogPrice;
  readonly inventory: CatalogInventory;
}

export interface CatalogProduct {
  readonly id: number;
  readonly type: string;
  readonly name: string;
  readonly sku: string;
  readonly airportSiteId: number;
  readonly categories: readonly CatalogTerm[];
  readonly brands: readonly CatalogTerm[];
  readonly price: CatalogPrice;
  readonly inventory: CatalogInventory;
  readonly variations: readonly CatalogVariation[];
  /** Optional WP-001 operational metadata (may be omitted by WP-002 v1). */
  readonly operationalOwner?: string | null;
  readonly pickupLocationId?: string | null;
}

export interface CatalogProductPage {
  readonly items: readonly CatalogProduct[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface CatalogPageQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly categoryId: number;
}

export interface CatalogPageResponse extends CatalogProductPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export class CatalogPermissionError extends Error {
  constructor(
    message = 'WordPress manage_airport_staff and applicable product permissions are required to read the staff catalog on this airport site.'
  ) {
    super(message);
    this.name = 'CatalogPermissionError';
  }
}

export class CatalogNotFoundError extends Error {
  constructor(message = 'The requested catalog product was not found on this airport site.') {
    super(message);
    this.name = 'CatalogNotFoundError';
  }
}

export class CatalogFetchError extends Error {
  constructor(message = 'Unable to load catalog records from the WordPress REST boundary.') {
    super(message);
    this.name = 'CatalogFetchError';
  }
}

/**
 * Derives `/wp-json/airport-commerce/v1/staff/catalog` from the WordPress-injected
 * `data-session-url` (`/wp-json/airport-commerce/v1/staff/me`), or uses an explicit
 * `data-catalog-url` attribute if present. Returns null when running outside WordPress.
 */
export function resolveCatalogApiBase(
  sessionUrl: string | null | undefined,
  explicitCatalogUrl?: string | null
): string | null {
  const explicit = explicitCatalogUrl?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  const session = sessionUrl?.trim();
  if (!session) {
    return null;
  }

  const cleaned = session.replace(/\/+$/, '');
  if (/\/staff\/me$/i.test(cleaned)) {
    return cleaned.replace(/\/staff\/me$/i, '/staff/catalog');
  }
  if (/\/me$/i.test(cleaned)) {
    return cleaned.replace(/\/me$/i, '/catalog');
  }

  return `${cleaned}/catalog`;
}

export function formatCatalogPrice(price: CatalogPrice): string {
  const amount = price.current.trim() || price.regular.trim();
  if (!amount) return `${price.currency} —`;
  return `${price.currency} ${amount}`;
}

export function formatInventoryLabel(inventory: CatalogInventory): string {
  switch (inventory.status) {
    case 'instock':
      return inventory.managed && inventory.quantity !== null && inventory.quantity <= 10
        ? 'Low Stock'
        : 'In Stock';
    case 'outofstock':
      return 'Out of Stock';
    case 'onbackorder':
      return 'On Backorder';
  }
}

export function formatVariationAttributes(attributes: Readonly<Record<string, string>>): string {
  const entries = Object.entries(attributes).filter(([, v]) => v.trim().length > 0);
  if (entries.length === 0) return 'Default';
  return entries.map(([k, v]) => `${k}: ${v}`).join(' · ');
}

export function filterPageByBrandAndStock(
  items: readonly CatalogProduct[],
  brandSlug: string,
  stockFilter: string
): CatalogProduct[] {
  return items.filter((item) => {
    if (brandSlug !== 'all' && !item.brands.some((b) => b.slug === brandSlug)) {
      return false;
    }
    if (stockFilter !== 'all') {
      if (stockFilter === 'lowstock') {
        const isLow =
          item.inventory.status === 'instock' &&
          item.inventory.managed &&
          item.inventory.quantity !== null &&
          item.inventory.quantity <= 10;
        if (!isLow) return false;
      } else if (item.inventory.status !== stockFilter) {
        return false;
      }
    }
    return true;
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidTerm(value: unknown): value is CatalogTerm {
  if (!isRecord(value)) return false;
  return (
    typeof value['id'] === 'number' &&
    Number.isInteger(value['id']) &&
    typeof value['name'] === 'string' &&
    typeof value['slug'] === 'string'
  );
}

function isValidPrice(value: unknown): value is CatalogPrice {
  if (!isRecord(value)) return false;
  return (
    typeof value['currency'] === 'string' &&
    typeof value['current'] === 'string' &&
    typeof value['regular'] === 'string' &&
    typeof value['sale'] === 'string'
  );
}

function isValidInventory(value: unknown): value is CatalogInventory {
  if (!isRecord(value)) return false;
  const status = value['status'];
  const quantity = value['quantity'];
  const backorders = value['backorders'];
  return (
    (status === 'instock' || status === 'outofstock' || status === 'onbackorder') &&
    (quantity === null || (typeof quantity === 'number' && Number.isFinite(quantity))) &&
    typeof value['managed'] === 'boolean' &&
    (backorders === 'no' || backorders === 'notify' || backorders === 'yes') &&
    typeof value['purchasable'] === 'boolean'
  );
}

function isValidVariation(value: unknown): value is CatalogVariation {
  if (!isRecord(value)) return false;
  if (!isRecord(value['attributes'])) return false;
  const allStringAttrs = Object.values(value['attributes']).every((v) => typeof v === 'string');
  return (
    typeof value['id'] === 'number' &&
    Number.isInteger(value['id']) &&
    allStringAttrs &&
    typeof value['sku'] === 'string' &&
    isValidPrice(value['price']) &&
    isValidInventory(value['inventory'])
  );
}

export function parseCatalogProduct(payload: unknown): CatalogProduct {
  if (!isRecord(payload)) {
    throw new CatalogFetchError('Invalid catalog product response payload.');
  }

  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['type'] === 'string' &&
    typeof payload['name'] === 'string' &&
    typeof payload['sku'] === 'string' &&
    typeof payload['airportSiteId'] === 'number' &&
    Number.isInteger(payload['airportSiteId']) &&
    Array.isArray(payload['categories']) &&
    payload['categories'].every(isValidTerm) &&
    Array.isArray(payload['brands']) &&
    payload['brands'].every(isValidTerm) &&
    isValidPrice(payload['price']) &&
    isValidInventory(payload['inventory']) &&
    Array.isArray(payload['variations']) &&
    payload['variations'].every(isValidVariation);

  if (!valid) {
    throw new CatalogFetchError('Catalog product schema validation failed against WP-002 contract.');
  }

  const operationalOwner =
    typeof payload['operationalOwner'] === 'string' ? payload['operationalOwner'] : null;
  const pickupLocationId =
    typeof payload['pickupLocationId'] === 'string' ? payload['pickupLocationId'] : null;

  return {
    id: payload['id'] as number,
    type: payload['type'] as string,
    name: payload['name'] as string,
    sku: payload['sku'] as string,
    airportSiteId: payload['airportSiteId'] as number,
    categories: payload['categories'] as CatalogTerm[],
    brands: payload['brands'] as CatalogTerm[],
    price: payload['price'] as CatalogPrice,
    inventory: payload['inventory'] as CatalogInventory,
    variations: payload['variations'] as CatalogVariation[],
    operationalOwner,
    pickupLocationId
  };
}

export function parseCatalogProductPage(payload: unknown): CatalogProductPage {
  if (!isRecord(payload)) {
    throw new CatalogFetchError('Invalid catalog page payload.');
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
    throw new CatalogFetchError('Catalog page schema validation failed against WP-002 contract.');
  }

  return {
    items: payload['items'].map((item) => parseCatalogProduct(item)),
    page: payload['page'],
    perPage: payload['perPage'],
    total: payload['total'],
    totalPages: Math.max(1, payload['totalPages'])
  };
}

export function parseCatalogTerms(payload: unknown): CatalogTerm[] {
  if (!Array.isArray(payload) || !payload.every(isValidTerm)) {
    throw new CatalogFetchError('Catalog terms schema validation failed against WP-002 contract.');
  }
  return payload;
}

/**
 * Clearly labeled synthetic mock terms & products conforming 100% to the
 * WP-002 OpenAPI schema (`docs/contracts/catalog-v1.yaml`).
 * Used ONLY in local preview when WordPress session attributes are absent.
 */
export const MOCK_CATALOG_CATEGORIES: readonly CatalogTerm[] = [
  { id: 10, name: 'Duty Free', slug: 'duty-free' },
  { id: 20, name: 'Travel Retail', slug: 'travel-retail' },
  { id: 30, name: 'Airport Shuttle', slug: 'airport-shuttle' }
];

export const MOCK_CATALOG_BRANDS: readonly CatalogTerm[] = [
  { id: 101, name: 'Al Diwan Perfumery', slug: 'al-diwan-perfumery' },
  { id: 102, name: 'AUH Ground Mobility', slug: 'auh-ground-mobility' },
  { id: 103, name: 'Oasis Artisan Co.', slug: 'oasis-artisan-co' },
  { id: 104, name: 'AeroTech Travel', slug: 'aerotech-travel' },
  { id: 105, name: 'Dune Botanicals', slug: 'dune-botanicals' }
];

export const MOCK_CATALOG_PRODUCTS: readonly CatalogProduct[] = [
  {
    id: 1001,
    type: 'variable',
    name: 'Signature Amber Oud Gift Set',
    sku: 'DF-AUH-001',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[0]],
    brands: [MOCK_CATALOG_BRANDS[0]],
    price: { currency: 'AED', current: '485.00', regular: '520.00', sale: '485.00' },
    inventory: { status: 'instock', quantity: 42, managed: true, backorders: 'no', purchasable: true },
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    variations: [
      {
        id: 10011,
        attributes: { size: '50ml Travel Edition' },
        sku: 'DF-AUH-001-50ML',
        price: { currency: 'AED', current: '320.00', regular: '320.00', sale: '' },
        inventory: { status: 'instock', quantity: 24, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10012,
        attributes: { size: '100ml Gift Box' },
        sku: 'DF-AUH-001-100ML',
        price: { currency: 'AED', current: '485.00', regular: '520.00', sale: '485.00' },
        inventory: { status: 'instock', quantity: 18, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1002,
    type: 'variable',
    name: 'Terminal A to Corniche Central Shuttle Pass',
    sku: 'SHU-AUH-002',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[2]],
    brands: [MOCK_CATALOG_BRANDS[1]],
    price: { currency: 'AED', current: '145.00', regular: '145.00', sale: '' },
    inventory: { status: 'instock', quantity: 90, managed: true, backorders: 'no', purchasable: true },
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-04',
    variations: [
      {
        id: 10021,
        attributes: { ticket: 'Standard Single Seat' },
        sku: 'SHU-AUH-002-STD',
        price: { currency: 'AED', current: '145.00', regular: '145.00', sale: '' },
        inventory: { status: 'instock', quantity: 72, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10022,
        attributes: { ticket: 'Return Flexible Pass' },
        sku: 'SHU-AUH-002-RET',
        price: { currency: 'AED', current: '260.00', regular: '260.00', sale: '' },
        inventory: { status: 'instock', quantity: 18, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1003,
    type: 'variable',
    name: 'Express Curbside to Yas Island Transfer',
    sku: 'SHU-AUH-003',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[2]],
    brands: [MOCK_CATALOG_BRANDS[1]],
    price: { currency: 'AED', current: '165.00', regular: '165.00', sale: '' },
    inventory: { status: 'instock', quantity: 36, managed: true, backorders: 'no', purchasable: true },
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-02',
    variations: [
      {
        id: 10031,
        attributes: { bundle: 'Single Passenger' },
        sku: 'SHU-AUH-003-SOLO',
        price: { currency: 'AED', current: '165.00', regular: '165.00', sale: '' },
        inventory: { status: 'instock', quantity: 28, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10032,
        attributes: { bundle: 'Family 4-Seat Bundle' },
        sku: 'SHU-AUH-003-FAM',
        price: { currency: 'AED', current: '540.00', regular: '580.00', sale: '540.00' },
        inventory: { status: 'instock', quantity: 8, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1004,
    type: 'variable',
    name: 'Artisan Emirati Dates Assortment Box',
    sku: 'DF-AUH-019',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[0]],
    brands: [MOCK_CATALOG_BRANDS[2]],
    price: { currency: 'AED', current: '140.00', regular: '140.00', sale: '' },
    inventory: { status: 'instock', quantity: 8, managed: true, backorders: 'no', purchasable: true },
    operationalOwner: 'Terminal A Confectionery Desk',
    pickupLocationId: 'AUH-TA-DF-CENT-03',
    variations: [
      {
        id: 10041,
        attributes: { weight: '500g Heritage Tin' },
        sku: 'DF-AUH-019-500G',
        price: { currency: 'AED', current: '140.00', regular: '140.00', sale: '' },
        inventory: { status: 'instock', quantity: 6, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10042,
        attributes: { weight: '1kg Reserve Box' },
        sku: 'DF-AUH-019-1KG',
        price: { currency: 'AED', current: '245.00', regular: '245.00', sale: '' },
        inventory: { status: 'instock', quantity: 2, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1005,
    type: 'variable',
    name: 'Universal Travel Power Adapter (GaN 65W)',
    sku: 'TRV-AUH-007',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[1]],
    brands: [MOCK_CATALOG_BRANDS[3]],
    price: { currency: 'AED', current: '210.00', regular: '210.00', sale: '' },
    inventory: { status: 'instock', quantity: 64, managed: true, backorders: 'no', purchasable: true },
    operationalOwner: 'Merchandising & Travel Retail Team',
    pickupLocationId: 'AUH-TA-TR-GATE-B12',
    variations: [
      {
        id: 10051,
        attributes: { finish: 'Matte Obsidian' },
        sku: 'TRV-AUH-007-BLK',
        price: { currency: 'AED', current: '210.00', regular: '210.00', sale: '' },
        inventory: { status: 'instock', quantity: 40, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10052,
        attributes: { finish: 'Desert Sand' },
        sku: 'TRV-AUH-007-SND',
        price: { currency: 'AED', current: '210.00', regular: '210.00', sale: '' },
        inventory: { status: 'instock', quantity: 24, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1006,
    type: 'variable',
    name: 'Cabin Compression Travel Organizer Set',
    sku: 'TRV-AUH-022',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[1]],
    brands: [MOCK_CATALOG_BRANDS[3]],
    price: { currency: 'AED', current: '185.00', regular: '185.00', sale: '' },
    inventory: { status: 'instock', quantity: 5, managed: true, backorders: 'notify', purchasable: true },
    operationalOwner: 'Merchandising & Travel Retail Team',
    pickupLocationId: 'AUH-TZ-TR-KIOSK-02',
    variations: [
      {
        id: 10061,
        attributes: { color: 'Deep Teal' },
        sku: 'TRV-AUH-022-TEAL',
        price: { currency: 'AED', current: '185.00', regular: '185.00', sale: '' },
        inventory: { status: 'instock', quantity: 5, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10062,
        attributes: { color: 'Slate Grey' },
        sku: 'TRV-AUH-022-SLAT',
        price: { currency: 'AED', current: '185.00', regular: '185.00', sale: '' },
        inventory: { status: 'outofstock', quantity: 0, managed: true, backorders: 'no', purchasable: false }
      }
    ]
  },
  {
    id: 1007,
    type: 'simple',
    name: 'Desert Botanicals Travel Skincare Trio',
    sku: 'DF-AUH-031',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[0]],
    brands: [MOCK_CATALOG_BRANDS[4]],
    price: { currency: 'AED', current: '310.00', regular: '310.00', sale: '' },
    inventory: { status: 'outofstock', quantity: 0, managed: true, backorders: 'no', purchasable: false },
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-WEST-02',
    variations: []
  },
  {
    id: 1008,
    type: 'variable',
    name: 'Noise-Canceling Cabin Headphones (Draft)',
    sku: 'TRV-AUH-012',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[1]],
    brands: [MOCK_CATALOG_BRANDS[3]],
    price: { currency: 'AED', current: '1190.00', regular: '1190.00', sale: '' },
    inventory: { status: 'onbackorder', quantity: null, managed: false, backorders: 'notify', purchasable: true },
    operationalOwner: null,
    pickupLocationId: null,
    variations: [
      {
        id: 10081,
        attributes: { edition: 'Over-Ear ANC Pro' },
        sku: 'TRV-AUH-012-PRO',
        price: { currency: 'AED', current: '1190.00', regular: '1190.00', sale: '' },
        inventory: { status: 'instock', quantity: 12, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1009,
    type: 'variable',
    name: 'Spiced Cardamom Arabic Coffee Tin',
    sku: 'DF-AUH-044',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[0]],
    brands: [MOCK_CATALOG_BRANDS[2]],
    price: { currency: 'AED', current: '95.00', regular: '95.00', sale: '' },
    inventory: { status: 'instock', quantity: 54, managed: true, backorders: 'no', purchasable: true },
    operationalOwner: 'Terminal A Confectionery Desk',
    pickupLocationId: 'AUH-TZ-DF-SOUTH-01',
    variations: [
      {
        id: 10091,
        attributes: { size: '250g Ground' },
        sku: 'DF-AUH-044-250G',
        price: { currency: 'AED', current: '95.00', regular: '95.00', sale: '' },
        inventory: { status: 'instock', quantity: 34, managed: true, backorders: 'no', purchasable: true }
      },
      {
        id: 10092,
        attributes: { size: '500g Gift Tin' },
        sku: 'DF-AUH-044-500G',
        price: { currency: 'AED', current: '175.00', regular: '175.00', sale: '' },
        inventory: { status: 'instock', quantity: 20, managed: true, backorders: 'no', purchasable: true }
      }
    ]
  },
  {
    id: 1010,
    type: 'simple',
    name: 'Saadiyat Cultural District Shuttle Ticket',
    sku: 'SHU-AUH-005',
    airportSiteId: 1,
    categories: [MOCK_CATALOG_CATEGORIES[2]],
    brands: [MOCK_CATALOG_BRANDS[1]],
    price: { currency: 'AED', current: '130.00', regular: '130.00', sale: '' },
    inventory: { status: 'outofstock', quantity: 0, managed: true, backorders: 'no', purchasable: false },
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-05',
    variations: []
  }
];

export function queryMockCatalogPage(query: CatalogPageQuery): CatalogProductPage {
  const safePerPage = Math.min(100, Math.max(1, Math.floor(query.perPage)));
  const search = query.search.trim().toLowerCase();

  const matched = MOCK_CATALOG_PRODUCTS.filter((product) => {
    if (query.categoryId > 0 && !product.categories.some((c) => c.id === query.categoryId)) {
      return false;
    }
    if (!search) return true;
    return (
      product.sku.toLowerCase().includes(search) ||
      product.name.toLowerCase().includes(search) ||
      String(product.id).includes(search) ||
      product.brands.some((b) => b.name.toLowerCase().includes(search)) ||
      (product.operationalOwner?.toLowerCase().includes(search) ?? false) ||
      product.variations.some((v) => v.sku.toLowerCase().includes(search))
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
