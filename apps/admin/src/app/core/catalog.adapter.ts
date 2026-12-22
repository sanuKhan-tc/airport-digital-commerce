export type CatalogCategory = 'Duty Free' | 'Travel Retail' | 'Airport Shuttle';
export type CatalogStockLevel = 'In Stock' | 'Low Stock' | 'Out of Stock';
export type CatalogLifecycleStatus = 'Active' | 'Draft' | 'Paused';

export interface CatalogVariation {
  readonly variationSku: string;
  readonly label: string;
  readonly priceAed: number;
  readonly stockCount: number;
  readonly stockStatus: CatalogStockLevel;
}

export interface CatalogProduct {
  readonly id: string;
  readonly sku: string;
  readonly title: string;
  readonly brand: string;
  readonly category: CatalogCategory;
  readonly terminal: 'Terminal A' | 'Transfer Zone' | 'Curbside West' | 'All Terminals';
  readonly priceAed: number;
  readonly currency: 'AED';
  readonly stockCount: number;
  readonly stockStatus: CatalogStockLevel;
  readonly catalogStatus: CatalogLifecycleStatus;
  readonly operationalOwner: string;
  readonly pickupLocationId: string;
  readonly airportSiteId: string;
  readonly updatedLabel: string;
  readonly summary: string;
  readonly variations: readonly CatalogVariation[];
}

export interface CatalogFilterCriteria {
  readonly query: string;
  readonly category: string;
  readonly brand: string;
  readonly stockLevel: string;
}

export interface CatalogListResponse {
  readonly items: readonly CatalogProduct[];
  readonly source: 'mock' | 'wordpress-rest';
  readonly airportSiteId: string;
}

export class CatalogPermissionError extends Error {
  constructor(message = 'You do not have permission to view the staff catalog on this airport site.') {
    super(message);
    this.name = 'CatalogPermissionError';
  }
}

export class CatalogFetchError extends Error {
  constructor(message = 'Unable to load catalog records from the WordPress REST boundary.') {
    super(message);
    this.name = 'CatalogFetchError';
  }
}

export function deriveStockStatus(stockCount: number): CatalogStockLevel {
  if (stockCount <= 0) return 'Out of Stock';
  if (stockCount <= 10) return 'Low Stock';
  return 'In Stock';
}

export function getUniqueBrands(items: readonly CatalogProduct[]): string[] {
  return Array.from(new Set(items.map((item) => item.brand))).sort((a, b) => a.localeCompare(b));
}

export function filterCatalogProducts(
  items: readonly CatalogProduct[],
  criteria: CatalogFilterCriteria
): CatalogProduct[] {
  const normalizedQuery = criteria.query.trim().toLowerCase();

  return items.filter((item) => {
    if (criteria.category !== 'all' && item.category !== criteria.category) {
      return false;
    }
    if (criteria.brand !== 'all' && item.brand !== criteria.brand) {
      return false;
    }
    if (criteria.stockLevel !== 'all' && item.stockStatus !== criteria.stockLevel) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const matchesPrimary =
      item.sku.toLowerCase().includes(normalizedQuery) ||
      item.title.toLowerCase().includes(normalizedQuery) ||
      item.brand.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.operationalOwner.toLowerCase().includes(normalizedQuery) ||
      item.pickupLocationId.toLowerCase().includes(normalizedQuery);

    if (matchesPrimary) return true;

    return item.variations.some(
      (variation) =>
        variation.variationSku.toLowerCase().includes(normalizedQuery) ||
        variation.label.toLowerCase().includes(normalizedQuery)
    );
  });
}

function isValidVariation(input: unknown): input is CatalogVariation {
  if (!input || typeof input !== 'object') return false;
  const v = input as Record<string, unknown>;
  return (
    typeof v['variationSku'] === 'string' &&
    typeof v['label'] === 'string' &&
    typeof v['priceAed'] === 'number' &&
    typeof v['stockCount'] === 'number' &&
    (v['stockStatus'] === 'In Stock' || v['stockStatus'] === 'Low Stock' || v['stockStatus'] === 'Out of Stock')
  );
}

function isValidProduct(input: unknown): input is CatalogProduct {
  if (!input || typeof input !== 'object') return false;
  const p = input as Record<string, unknown>;
  return (
    typeof p['id'] === 'string' &&
    typeof p['sku'] === 'string' &&
    typeof p['title'] === 'string' &&
    typeof p['brand'] === 'string' &&
    typeof p['category'] === 'string' &&
    typeof p['priceAed'] === 'number' &&
    typeof p['stockCount'] === 'number' &&
    typeof p['operationalOwner'] === 'string' &&
    typeof p['pickupLocationId'] === 'string' &&
    Array.isArray(p['variations']) &&
    p['variations'].every(isValidVariation)
  );
}

/**
 * Runtime guard for upcoming Codex WP-002 protected catalog responses
 * (`GET /wp-json/airport-commerce/v1/staff/catalog`).
 */
export function parseCatalogResponse(payload: unknown): CatalogProduct[] {
  if (!payload || typeof payload !== 'object') {
    throw new CatalogFetchError('Invalid catalog response payload.');
  }
  const record = payload as Record<string, unknown>;
  if (!Array.isArray(record['items']) || !record['items'].every(isValidProduct)) {
    throw new CatalogFetchError('Catalog response schema validation failed.');
  }
  return record['items'];
}

/**
 * Clearly labeled synthetic mock catalog dataset aligned to Abu Dhabi Airport
 * retail and shuttle operations. Contains zero real customer, supplier, or pricing contracts.
 */
export const MOCK_CATALOG_PRODUCTS: readonly CatalogProduct[] = [
  {
    id: 'cat-001',
    sku: 'DF-AUH-001',
    title: 'Signature Amber Oud Gift Set',
    brand: 'Al Diwan Perfumery',
    category: 'Duty Free',
    terminal: 'Terminal A',
    priceAed: 485,
    currency: 'AED',
    stockCount: 42,
    stockStatus: 'In Stock',
    catalogStatus: 'Active',
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    airportSiteId: '1',
    updatedLabel: '14 min ago',
    summary: 'Synthetic duty-free fragrance gift set available for airside departure pickup.',
    variations: [
      { variationSku: 'DF-AUH-001-50ML', label: '50ml Travel Edition', priceAed: 320, stockCount: 24, stockStatus: 'In Stock' },
      { variationSku: 'DF-AUH-001-100ML', label: '100ml Gift Box', priceAed: 485, stockCount: 18, stockStatus: 'In Stock' }
    ]
  },
  {
    id: 'cat-002',
    sku: 'SHU-AUH-002',
    title: 'Terminal A to Corniche Central Shuttle Pass',
    brand: 'AUH Ground Mobility',
    category: 'Airport Shuttle',
    terminal: 'Curbside West',
    priceAed: 145,
    currency: 'AED',
    stockCount: 90,
    stockStatus: 'In Stock',
    catalogStatus: 'Active',
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-04',
    airportSiteId: '1',
    updatedLabel: '22 min ago',
    summary: 'Scheduled electric shuttle corridor from Terminal A Arrivals Bay 4 to Corniche West Plaza.',
    variations: [
      { variationSku: 'SHU-AUH-002-STD', label: 'Standard Single Seat', priceAed: 145, stockCount: 72, stockStatus: 'In Stock' },
      { variationSku: 'SHU-AUH-002-RET', label: 'Return Flexible Pass', priceAed: 260, stockCount: 18, stockStatus: 'In Stock' }
    ]
  },
  {
    id: 'cat-003',
    sku: 'SHU-AUH-003',
    title: 'Express Curbside to Yas Island Transfer',
    brand: 'AUH Ground Mobility',
    category: 'Airport Shuttle',
    terminal: 'Curbside West',
    priceAed: 165,
    currency: 'AED',
    stockCount: 36,
    stockStatus: 'In Stock',
    catalogStatus: 'Active',
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-02',
    airportSiteId: '1',
    updatedLabel: '35 min ago',
    summary: 'Direct 18-minute shuttle transfer connecting Terminal A Arrivals Bay 2 with Yas Marina Hub.',
    variations: [
      { variationSku: 'SHU-AUH-003-SOLO', label: 'Single Passenger', priceAed: 165, stockCount: 28, stockStatus: 'In Stock' },
      { variationSku: 'SHU-AUH-003-FAM', label: 'Family 4-Seat Bundle', priceAed: 540, stockCount: 8, stockStatus: 'Low Stock' }
    ]
  },
  {
    id: 'cat-004',
    sku: 'DF-AUH-019',
    title: 'Artisan Emirati Dates Assortment Box',
    brand: 'Oasis Artisan Co.',
    category: 'Duty Free',
    terminal: 'Terminal A',
    priceAed: 140,
    currency: 'AED',
    stockCount: 8,
    stockStatus: 'Low Stock',
    catalogStatus: 'Active',
    operationalOwner: 'Terminal A Confectionery Desk',
    pickupLocationId: 'AUH-TA-DF-CENT-03',
    airportSiteId: '1',
    updatedLabel: '48 min ago',
    summary: 'Curated local dates presentation box stocked for airside gifting.',
    variations: [
      { variationSku: 'DF-AUH-019-500G', label: '500g Heritage Tin', priceAed: 140, stockCount: 6, stockStatus: 'Low Stock' },
      { variationSku: 'DF-AUH-019-1KG', label: '1kg Reserve Box', priceAed: 245, stockCount: 2, stockStatus: 'Low Stock' }
    ]
  },
  {
    id: 'cat-005',
    sku: 'TRV-AUH-007',
    title: 'Universal Travel Power Adapter (GaN 65W)',
    brand: 'AeroTech Travel',
    category: 'Travel Retail',
    terminal: 'All Terminals',
    priceAed: 210,
    currency: 'AED',
    stockCount: 64,
    stockStatus: 'In Stock',
    catalogStatus: 'Active',
    operationalOwner: 'Merchandising & Travel Retail Team',
    pickupLocationId: 'AUH-TA-TR-GATE-B12',
    airportSiteId: '1',
    updatedLabel: '1 hr ago',
    summary: 'Compact multi-region USB-C GaN power adapter with dual high-output ports.',
    variations: [
      { variationSku: 'TRV-AUH-007-BLK', label: 'Matte Obsidian', priceAed: 210, stockCount: 40, stockStatus: 'In Stock' },
      { variationSku: 'TRV-AUH-007-SND', label: 'Desert Sand', priceAed: 210, stockCount: 24, stockStatus: 'In Stock' }
    ]
  },
  {
    id: 'cat-006',
    sku: 'TRV-AUH-022',
    title: 'Cabin Compression Travel Organizer Set',
    brand: 'AeroTech Travel',
    category: 'Travel Retail',
    terminal: 'Transfer Zone',
    priceAed: 185,
    currency: 'AED',
    stockCount: 5,
    stockStatus: 'Low Stock',
    catalogStatus: 'Active',
    operationalOwner: 'Merchandising & Travel Retail Team',
    pickupLocationId: 'AUH-TZ-TR-KIOSK-02',
    airportSiteId: '1',
    updatedLabel: '2 hr ago',
    summary: 'Lightweight 4-piece cabin packing organizer set for transit passengers.',
    variations: [
      { variationSku: 'TRV-AUH-022-TEAL', label: 'Deep Teal (4-Piece)', priceAed: 185, stockCount: 5, stockStatus: 'Low Stock' },
      { variationSku: 'TRV-AUH-022-SLAT', label: 'Slate Grey (4-Piece)', priceAed: 185, stockCount: 0, stockStatus: 'Out of Stock' }
    ]
  },
  {
    id: 'cat-007',
    sku: 'DF-AUH-031',
    title: 'Desert Botanicals Travel Skincare Trio',
    brand: 'Dune Botanicals',
    category: 'Duty Free',
    terminal: 'Terminal A',
    priceAed: 310,
    currency: 'AED',
    stockCount: 0,
    stockStatus: 'Out of Stock',
    catalogStatus: 'Paused',
    operationalOwner: 'Terminal A Duty Free Ops',
    pickupLocationId: 'AUH-TA-DF-WEST-02',
    airportSiteId: '1',
    updatedLabel: '3 hr ago',
    summary: 'Cabin-compliant 3x30ml botanical hydration trio awaiting replenishment.',
    variations: [
      { variationSku: 'DF-AUH-031-TRIO', label: '3x30ml Cabin Set', priceAed: 310, stockCount: 0, stockStatus: 'Out of Stock' }
    ]
  },
  {
    id: 'cat-008',
    sku: 'TRV-AUH-012',
    title: 'Noise-Canceling Cabin Headphones (Draft)',
    brand: 'AeroTech Travel',
    category: 'Travel Retail',
    terminal: 'Terminal A',
    priceAed: 1190,
    currency: 'AED',
    stockCount: 18,
    stockStatus: 'In Stock',
    catalogStatus: 'Draft',
    operationalOwner: 'Electronics Category Lead',
    pickupLocationId: 'AUH-TA-TR-MAIN-01',
    airportSiteId: '1',
    updatedLabel: 'Yesterday',
    summary: 'Draft catalog entry pending merchandising sign-off before storefront publication.',
    variations: [
      { variationSku: 'TRV-AUH-012-PRO', label: 'Over-Ear ANC Pro', priceAed: 1190, stockCount: 12, stockStatus: 'In Stock' },
      { variationSku: 'TRV-AUH-012-COMP', label: 'Compact Fold Edition', priceAed: 940, stockCount: 6, stockStatus: 'Low Stock' }
    ]
  },
  {
    id: 'cat-009',
    sku: 'DF-AUH-044',
    title: 'Spiced Cardamom Arabic Coffee Tin',
    brand: 'Oasis Artisan Co.',
    category: 'Duty Free',
    terminal: 'Transfer Zone',
    priceAed: 95,
    currency: 'AED',
    stockCount: 54,
    stockStatus: 'In Stock',
    catalogStatus: 'Active',
    operationalOwner: 'Terminal A Confectionery Desk',
    pickupLocationId: 'AUH-TZ-DF-SOUTH-01',
    airportSiteId: '1',
    updatedLabel: 'Yesterday',
    summary: 'Light-roast Arabic coffee blend sealed for international carry-on.',
    variations: [
      { variationSku: 'DF-AUH-044-250G', label: '250g Ground Blend', priceAed: 95, stockCount: 34, stockStatus: 'In Stock' },
      { variationSku: 'DF-AUH-044-500G', label: '500g Gift Tin', priceAed: 175, stockCount: 20, stockStatus: 'In Stock' }
    ]
  },
  {
    id: 'cat-010',
    sku: 'SHU-AUH-005',
    title: 'Saadiyat Cultural District Shuttle Ticket',
    brand: 'AUH Ground Mobility',
    category: 'Airport Shuttle',
    terminal: 'Curbside West',
    priceAed: 130,
    currency: 'AED',
    stockCount: 0,
    stockStatus: 'Out of Stock',
    catalogStatus: 'Paused',
    operationalOwner: 'AUH Shuttle Dispatch Desk',
    pickupLocationId: 'AUH-CW-BAY-05',
    airportSiteId: '1',
    updatedLabel: '2 days ago',
    summary: 'Synthetic shuttle corridor product currently paused for route schedule update.',
    variations: [
      { variationSku: 'SHU-AUH-005-STD', label: 'Standard Seat', priceAed: 130, stockCount: 0, stockStatus: 'Out of Stock' }
    ]
  }
];
