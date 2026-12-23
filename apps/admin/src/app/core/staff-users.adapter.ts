/**
 * Typed read-only staff-user directory adapter for ADM-004.
 *
 * Security & fail-closed policy:
 * - Role matrix and staff-user REST endpoints are NOT yet approved.
 * - Inside a WordPress-hosted session (`data-session-url` or `data-rest-nonce` present),
 *   if `data-staff-users-url` is absent, this adapter MUST FAIL CLOSED and never
 *   fall back to synthetic mock data or invent an unapproved endpoint.
 * - Outside WordPress (local preview only), synthetic mock data is served.
 * - Strictly read-only: no role changes, user creation, deletion, password resets,
 *   or impersonation. No browser storage.
 */

export interface StaffUserRecord {
  readonly id: number;
  readonly staffCode: string;
  readonly displayName: string;
  readonly department: string;
  readonly roleLabel: string;
  readonly status: string;
  /** Optional metadata if supplied by an approved future backend contract. */
  readonly airportSiteId?: number | null;
  readonly lastActiveAt?: string | null;
}

export interface StaffUserPage {
  readonly items: readonly StaffUserRecord[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface StaffUserPageQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly status: string;
  readonly department: string;
}

export interface StaffUserPageResponse extends StaffUserPage {
  readonly source: 'mock' | 'wordpress-rest';
}

export type StaffUsersBoundaryResolution =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

export class StaffUsersUnavailableError extends Error {
  constructor(
    message = 'Staff directory API is not configured or approved for this WordPress site. Access failed closed per security policy.'
  ) {
    super(message);
    this.name = 'StaffUsersUnavailableError';
  }
}

export class StaffUsersPermissionError extends Error {
  constructor(
    message = 'You do not have backend permission to view staff directory records on this airport site.'
  ) {
    super(message);
    this.name = 'StaffUsersPermissionError';
  }
}

export class StaffUsersNotFoundError extends Error {
  constructor(message = 'The requested staff user record was not found on this airport site.') {
    super(message);
    this.name = 'StaffUsersNotFoundError';
  }
}

export class StaffUsersFetchError extends Error {
  constructor(message = 'Unable to load staff directory records from the WordPress REST boundary.') {
    super(message);
    this.name = 'StaffUsersFetchError';
  }
}

/**
 * Determines how the staff directory should resolve data:
 * 1. Explicit `data-staff-users-url` + `data-rest-nonce` -> live WordPress REST.
 * 2. WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) without
 *    `data-staff-users-url` -> FAIL CLOSED (never serve mocks or invent endpoints).
 * 3. Outside WordPress (none of the attributes present) -> local preview synthetic mock data.
 */
export function resolveStaffUsersBoundary(config: {
  readonly sessionUrl?: string | null;
  readonly restNonce?: string | null;
  readonly staffUsersUrl?: string | null;
}): StaffUsersBoundaryResolution {
  const staffUrl = config.staffUsersUrl?.trim() || '';
  const sessionUrl = config.sessionUrl?.trim() || '';
  const nonce = config.restNonce?.trim() || '';

  if (staffUrl && nonce) {
    return {
      mode: 'wordpress-rest',
      baseUrl: staffUrl.replace(/\/+$/, ''),
      nonce
    };
  }

  if (sessionUrl || nonce || staffUrl) {
    return {
      mode: 'fail-closed',
      reason:
        'Staff directory endpoint is not configured on this WordPress-hosted session. Failing closed until the staff-user API and role matrix are approved.'
    };
  }

  return { mode: 'mock' };
}

export function formatStaffStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'active':
      return 'Active';
    case 'pending_review':
      return 'Pending Review';
    case 'suspended':
      return 'Suspended';
    default:
      return status
        .split(/[-_]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ') || status;
  }
}

export function formatStaffDate(isoDate: string | null | undefined): string {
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

export function parseStaffUser(payload: unknown): StaffUserRecord {
  if (!isRecord(payload)) {
    throw new StaffUsersFetchError('Invalid staff user response payload.');
  }

  const valid =
    typeof payload['id'] === 'number' &&
    Number.isInteger(payload['id']) &&
    typeof payload['staffCode'] === 'string' &&
    typeof payload['displayName'] === 'string' &&
    typeof payload['department'] === 'string' &&
    typeof payload['roleLabel'] === 'string' &&
    typeof payload['status'] === 'string';

  if (!valid) {
    throw new StaffUsersFetchError('Staff user schema validation failed.');
  }

  return {
    id: payload['id'] as number,
    staffCode: payload['staffCode'] as string,
    displayName: payload['displayName'] as string,
    department: payload['department'] as string,
    roleLabel: payload['roleLabel'] as string,
    status: payload['status'] as string,
    airportSiteId: typeof payload['airportSiteId'] === 'number' ? payload['airportSiteId'] : null,
    lastActiveAt: typeof payload['lastActiveAt'] === 'string' ? payload['lastActiveAt'] : null
  };
}

export function parseStaffUserPage(payload: unknown): StaffUserPage {
  if (!isRecord(payload)) {
    throw new StaffUsersFetchError('Invalid staff directory page payload.');
  }

  if (
    !Array.isArray(payload['items']) ||
    typeof payload['page'] !== 'number' ||
    typeof payload['perPage'] !== 'number' ||
    typeof payload['total'] !== 'number' ||
    typeof payload['totalPages'] !== 'number'
  ) {
    throw new StaffUsersFetchError('Staff directory page schema validation failed.');
  }

  return {
    items: payload['items'].map((item) => parseStaffUser(item)),
    page: payload['page'],
    perPage: payload['perPage'],
    total: payload['total'],
    totalPages: Math.max(1, payload['totalPages'])
  };
}

/**
 * Clearly labeled synthetic staff directory dataset for local preview only.
 * Contains zero real employee names, emails, credentials, or invented production permissions.
 */
export const MOCK_STAFF_DIRECTORY: readonly StaffUserRecord[] = [
  {
    id: 401,
    staffCode: 'STF-001',
    displayName: 'Operations Lead Desk (Synthetic)',
    department: 'Commerce Operations',
    roleLabel: 'Operations Lead (Placeholder)',
    status: 'active',
    airportSiteId: 1,
    lastActiveAt: '2026-12-23T04:10:00Z'
  },
  {
    id: 402,
    staffCode: 'STF-002',
    displayName: 'Terminal A Fulfillment Desk (Synthetic)',
    department: 'Terminal A Fulfillment',
    roleLabel: 'Fulfillment Coordinator (Placeholder)',
    status: 'active',
    airportSiteId: 1,
    lastActiveAt: '2026-12-23T03:52:00Z'
  },
  {
    id: 403,
    staffCode: 'STF-003',
    displayName: 'Shuttle Control Station 01 (Synthetic)',
    department: 'Ground Transport Dispatch',
    roleLabel: 'Shuttle Dispatcher (Placeholder)',
    status: 'active',
    airportSiteId: 1,
    lastActiveAt: '2026-12-23T03:30:00Z'
  },
  {
    id: 404,
    staffCode: 'STF-004',
    displayName: 'Catalog Quality Reviewer 02 (Synthetic)',
    department: 'Merchandising',
    roleLabel: 'Catalog Reviewer (Placeholder)',
    status: 'pending_review',
    airportSiteId: 1,
    lastActiveAt: '2026-12-22T16:15:00Z'
  },
  {
    id: 405,
    staffCode: 'STF-005',
    displayName: 'Shift Relief Counter (Synthetic)',
    department: 'Terminal A Fulfillment',
    roleLabel: 'Fulfillment Coordinator (Placeholder)',
    status: 'suspended',
    airportSiteId: 1,
    lastActiveAt: '2026-12-17T09:40:00Z'
  },
  {
    id: 406,
    staffCode: 'STF-006',
    displayName: 'Curbside West Coordinator (Synthetic)',
    department: 'Ground Transport Dispatch',
    roleLabel: 'Shuttle Dispatcher (Placeholder)',
    status: 'active',
    airportSiteId: 1,
    lastActiveAt: '2026-12-23T02:45:00Z'
  },
  {
    id: 407,
    staffCode: 'STF-007',
    displayName: 'Duty Free Inventory Desk (Synthetic)',
    department: 'Merchandising',
    roleLabel: 'Catalog Reviewer (Placeholder)',
    status: 'active',
    airportSiteId: 1,
    lastActiveAt: '2026-12-22T20:10:00Z'
  },
  {
    id: 408,
    staffCode: 'STF-008',
    displayName: 'Audit Readiness Observer (Synthetic)',
    department: 'Commerce Operations',
    roleLabel: 'Read-Only Observer (Placeholder)',
    status: 'pending_review',
    airportSiteId: 1,
    lastActiveAt: null
  }
];

export function getStaffDepartments(items: readonly StaffUserRecord[]): string[] {
  return Array.from(new Set(items.map((item) => item.department))).sort((a, b) => a.localeCompare(b));
}

export function queryMockStaffUsersPage(query: StaffUserPageQuery): StaffUserPage {
  const safePerPage = Math.min(100, Math.max(1, Math.floor(query.perPage)));
  const search = query.search.trim().toLowerCase();
  const status = query.status.trim().toLowerCase();
  const department = query.department.trim().toLowerCase();

  const matched = MOCK_STAFF_DIRECTORY.filter((user) => {
    if (status && status !== 'all' && user.status.toLowerCase() !== status) {
      return false;
    }
    if (department && department !== 'all' && user.department.toLowerCase() !== department) {
      return false;
    }
    if (!search) return true;

    return (
      user.staffCode.toLowerCase().includes(search) ||
      String(user.id).includes(search) ||
      user.displayName.toLowerCase().includes(search) ||
      user.department.toLowerCase().includes(search) ||
      user.roleLabel.toLowerCase().includes(search) ||
      user.status.toLowerCase().includes(search)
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
