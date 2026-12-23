import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  MOCK_STAFF_DIRECTORY,
  StaffUsersFetchError,
  formatStaffDate,
  formatStaffStatusLabel,
  getStaffDepartments,
  parseStaffUser,
  parseStaffUserPage,
  queryMockStaffUsersPage,
  resolveStaffUsersBoundary
} from '../apps/admin/src/app/core/staff-users.adapter.ts';

test('ADM-004: staff-users adapter fails closed in WordPress sessions when data-staff-users-url is absent', () => {
  const localPreview = resolveStaffUsersBoundary({ sessionUrl: null, restNonce: null, staffUsersUrl: null });
  assert.equal(localPreview.mode, 'mock');

  const wpWithoutApi = resolveStaffUsersBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-123',
    staffUsersUrl: null
  });
  assert.equal(wpWithoutApi.mode, 'fail-closed');

  const wpWithApprovedApi = resolveStaffUsersBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'nonce-123',
    staffUsersUrl: '/wp-json/airport-commerce/v1/staff/users/'
  });
  assert.equal(wpWithApprovedApi.mode, 'wordpress-rest');
  if (wpWithApprovedApi.mode === 'wordpress-rest') {
    assert.equal(wpWithApprovedApi.baseUrl, '/wp-json/airport-commerce/v1/staff/users');
    assert.equal(wpWithApprovedApi.nonce, 'nonce-123');
  }
});

test('ADM-004: staff-users adapter validates schema, keeps optional fields optional, and rejects invalid payloads', () => {
  const minimalUser = {
    id: 501,
    staffCode: 'STF-501',
    displayName: 'Terminal Ops Desk (Synthetic)',
    department: 'Commerce Operations',
    roleLabel: 'Operations Reviewer (Placeholder)',
    status: 'active'
  };
  const parsed = parseStaffUser(minimalUser);
  assert.equal(parsed.id, 501);
  assert.equal(parsed.airportSiteId, null);
  assert.equal(parsed.lastActiveAt, null);
  assert.equal(formatStaffDate(parsed.lastActiveAt), '—');
  assert.equal(formatStaffStatusLabel('pending_review'), 'Pending Review');

  const page = parseStaffUserPage({
    items: [minimalUser],
    page: 1,
    perPage: 10,
    total: 1,
    totalPages: 1
  });
  assert.equal(page.items.length, 1);

  assert.throws(() => parseStaffUser({ id: 'bad' }), StaffUsersFetchError);
  assert.throws(
    () => parseStaffUserPage({ items: [{}], page: 1, perPage: 5, total: 1, totalPages: 1 }),
    StaffUsersFetchError
  );
});

test('ADM-004: synthetic directory filters, paginates, and excludes PII or invented permissions', () => {
  const depts = getStaffDepartments(MOCK_STAFF_DIRECTORY);
  assert.ok(depts.length >= 3);

  const page1 = queryMockStaffUsersPage({ page: 1, perPage: 5, search: '', status: 'all', department: 'all' });
  const page2 = queryMockStaffUsersPage({ page: 2, perPage: 5, search: '', status: 'all', department: 'all' });
  assert.equal(page1.items.length, 5);
  assert.equal(page2.items.length, MOCK_STAFF_DIRECTORY.length - 5);

  const pendingOps = queryMockStaffUsersPage({
    page: 1,
    perPage: 10,
    search: '',
    status: 'pending_review',
    department: 'Commerce Operations'
  });
  assert.equal(pendingOps.items.length, 1);
  assert.equal(pendingOps.items[0].staffCode, 'STF-008');

  const serialized = JSON.stringify(MOCK_STAFF_DIRECTORY).toLowerCase();
  assert.equal(serialized.includes('@'), false);
  assert.equal(serialized.includes('password'), false);
  assert.equal(serialized.includes('delete_users'), false);
  assert.equal(serialized.includes('promote_users'), false);
  assert.equal(serialized.includes('impersonat'), false);
});

test('ADM-004: staff-users views use modal inert containment and zero browser storage', async () => {
  const files = [
    '../apps/admin/src/app/core/staff-users.adapter.ts',
    '../apps/admin/src/app/core/staff-users.service.ts',
    '../apps/admin/src/app/features/staff-users/staff-users.page.ts',
    '../apps/admin/src/app/features/staff-users/staff-user-detail-drawer.component.ts'
  ];

  for (const rel of files) {
    const content = await readFile(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${rel}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${rel}`);
  }

  const pageSrc = await readFile(
    fileURLToPath(new URL('../apps/admin/src/app/features/staff-users/staff-users.page.ts', import.meta.url)),
    'utf8'
  );
  assert.match(pageSrc, /\[attr\.inert\]="drawerOpen\(\)\s*\?\s*''\s*:\s*null"/);
  assert.match(pageSrc, /modalState\.setPageModalOpen/);
});
