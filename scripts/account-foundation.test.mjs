import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createCustomerAccountAdapter,
  MockCustomerAccountAdapter,
  PendingLiveAccountAdapter,
  resolveAccountAdapterMode,
  withAccountTimeout,
} from '../apps/storefront/src/lib/adapters/account-adapter.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src');

test('FE-010 MockCustomerAccountAdapter returns bilingual synthetic profile, history, preferences, and auth previews', async () => {
  const adapter = createCustomerAccountAdapter('mock');
  assert.equal(adapter.mode, 'mock');
  assert.equal(resolveAccountAdapterMode(undefined), 'mock');
  assert.equal(resolveAccountAdapterMode('live'), 'live');
  assert.equal(resolveAccountAdapterMode('other'), 'mock');

  for (const locale of ['en', 'ar']) {
    const profileRes = await adapter.getProfileOverview(locale);
    assert.equal(profileRes.ok, true);
    assert.equal(profileRes.source, 'mock');
    assert.equal(profileRes.isMockData, true);
    assert.equal(profileRes.data.airportCode, 'AUH');
    assert.equal(profileRes.data.preferredCurrency, 'AED');
    assert.equal(profileRes.data.preferredLocale, locale);

    const allHistory = await adapter.listOrderAndBookingHistory(locale);
    assert.equal(allHistory.ok, true);
    assert.equal(allHistory.data.totalItems, 4);
    assert.equal(allHistory.data.countsByKind.retail_order, 2);
    assert.equal(allHistory.data.countsByKind.lounge_booking, 1);
    assert.equal(allHistory.data.countsByKind.shuttle_booking, 1);

    const loungeOnly = await adapter.listOrderAndBookingHistory(locale, {
      kind: 'lounge_booking',
    });
    assert.equal(loungeOnly.ok, true);
    assert.equal(loungeOnly.data.totalItems, 1);
    assert.equal(loungeOnly.data.items[0].kind, 'lounge_booking');

    const byRef = await adapter.listOrderAndBookingHistory(locale, { q: '0204' });
    assert.equal(byRef.ok, true);
    assert.equal(byRef.data.totalItems, 1);
    assert.equal(byRef.data.items[0].orderNumber, 'AUH-MOCK-2026-0204');

    const empty = await adapter.listOrderAndBookingHistory(locale, {
      q: 'nonexistent-order-xyz',
    });
    assert.equal(empty.ok, true);
    assert.equal(empty.data.totalItems, 0);

    const prefs = await adapter.getLanguagePreferences(locale);
    assert.equal(prefs.ok, true);
    assert.equal(prefs.data.activeLocale, locale);
    assert.equal(prefs.data.activeDirection, locale === 'ar' ? 'rtl' : 'ltr');
    assert.equal(prefs.data.options.length, 2);

    for (const action of ['login', 'register', 'recover']) {
      const authRes = await adapter.previewAuthAction(locale, action);
      assert.equal(authRes.ok, true);
      assert.equal(authRes.data.action, action);
      assert.equal(authRes.data.status, 'preview_only');
      assert.ok(authRes.data.title.length > 0);
      assert.ok(authRes.data.message.length > 0);
    }
  }
});

test('FE-010 PendingLiveAccountAdapter fails closed and timeout/error/abort handling returns typed results', async () => {
  const liveAdapter = createCustomerAccountAdapter('live');
  assert.ok(liveAdapter instanceof PendingLiveAccountAdapter);

  for (const res of [
    await liveAdapter.getProfileOverview('en'),
    await liveAdapter.listOrderAndBookingHistory('en'),
    await liveAdapter.getLanguagePreferences('en'),
    await liveAdapter.previewAuthAction('en', 'login'),
  ]) {
    assert.equal(res.ok, false);
    assert.equal(res.source, 'live');
    assert.equal(res.isMockData, false);
    assert.equal(res.error.code, 'IDENTITY_CONTRACT_NOT_VERIFIED');
    assert.equal(res.error.retryable, false);
  }

  const slowAdapter = new MockCustomerAccountAdapter({ simulatedDelayMs: 80 });
  const timeoutRes = await slowAdapter.getProfileOverview('en', { timeoutMs: 15 });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.error.code, 'TIMEOUT');
  assert.equal(timeoutRes.error.retryable, true);

  const failingAdapter = new MockCustomerAccountAdapter({ simulateError: 'UNAVAILABLE' });
  const errRes = await failingAdapter.listOrderAndBookingHistory('en');
  assert.equal(errRes.ok, false);
  assert.equal(errRes.error.code, 'UNAVAILABLE');
  assert.equal(errRes.error.retryable, true);

  let added = 0;
  let removed = 0;
  const fakeSignal = {
    aborted: false,
    addEventListener(type, fn) {
      if (type === 'abort' && typeof fn === 'function') added += 1;
    },
    removeEventListener(type, fn) {
      if (type === 'abort' && typeof fn === 'function') removed += 1;
    },
  };
  const okVal = await withAccountTimeout(async () => 'ok', 1000, fakeSignal);
  assert.equal(okVal, 'ok');
  assert.equal(added, 1);
  assert.equal(removed, 1);
});

test('FE-010 account source enforces no passwords, no browser storage, no GraphQL invention, no-store, and noindex', () => {
  const accountFiles = [
    join(storefrontSrc, 'lib', 'adapters', 'account-adapter.ts'),
    join(storefrontSrc, 'components', 'storefront', 'AccountShell.tsx'),
    join(storefrontSrc, 'pages', 'account', 'index.tsx'),
    join(storefrontSrc, 'pages', 'account', 'history.tsx'),
    join(storefrontSrc, 'pages', 'account', 'preferences.tsx'),
    join(storefrontSrc, 'pages', 'account', 'login.tsx'),
    join(storefrontSrc, 'pages', 'account', 'register.tsx'),
    join(storefrontSrc, 'pages', 'account', 'recover.tsx'),
  ];

  for (const file of accountFiles) {
    const src = readFileSync(file, 'utf8');
    assert.equal(src.includes('localStorage'), false, `localStorage forbidden in ${file}`);
    assert.equal(src.includes('sessionStorage'), false, `sessionStorage forbidden in ${file}`);
    assert.equal(src.includes('document.cookie'), false, `document.cookie forbidden in ${file}`);
    assert.equal(src.includes('type="password"'), false, `Password input forbidden in ${file}`);
    assert.equal(src.includes('gql`'), false, `Do not invent GraphQL queries in ${file}`);
    assert.equal(src.includes('next/navigation'), false, `App Router hook forbidden in ${file}`);
  }

  const shellSrc = readFileSync(
    join(storefrontSrc, 'components', 'storefront', 'AccountShell.tsx'),
    'utf8',
  );
  assert.ok(shellSrc.includes('noindex, nofollow'), 'AccountShell must emit noindex, nofollow');

  for (const page of ['index.tsx', 'history.tsx', 'preferences.tsx', 'login.tsx', 'register.tsx', 'recover.tsx']) {
    const pageSrc = readFileSync(join(storefrontSrc, 'pages', 'account', page), 'utf8');
    assert.ok(
      pageSrc.includes("res.setHeader('Cache-Control', 'private, no-store')"),
      `${page} must set Cache-Control: private, no-store`,
    );
    assert.ok(
      pageSrc.includes('getCustomerAccountAdapter()'),
      `${page} must resolve the configured account adapter via getCustomerAccountAdapter()`,
    );
    assert.equal(
      pageSrc.includes('new MockCustomerAccountAdapter'),
      false,
      `${page} must not unconditionally instantiate MockCustomerAccountAdapter`,
    );
  }
});

test('FE-010 auth preview pages fail closed in live mode without exposing mock success', async () => {
  const prev = process.env.ACCOUNT_ADAPTER_MODE;
  try {
    process.env.ACCOUNT_ADAPTER_MODE = 'live';
    const liveAdapter = createCustomerAccountAdapter();
    assert.equal(liveAdapter.mode, 'live');
    assert.ok(liveAdapter instanceof PendingLiveAccountAdapter);

    for (const action of ['login', 'register', 'recover']) {
      for (const locale of ['en', 'ar']) {
        const res = await liveAdapter.previewAuthAction(locale, action);
        assert.equal(res.ok, false, `live ${action} (${locale}) must fail closed`);
        assert.equal(res.source, 'live');
        assert.equal(res.isMockData, false);
        assert.equal(res.error.code, 'IDENTITY_CONTRACT_NOT_VERIFIED');
        assert.equal(res.error.retryable, false);
      }
    }

    process.env.ACCOUNT_ADAPTER_MODE = 'mock';
    const mockAdapter = createCustomerAccountAdapter();
    assert.equal(mockAdapter.mode, 'mock');
    for (const action of ['login', 'register', 'recover']) {
      const res = await mockAdapter.previewAuthAction('en', action);
      assert.equal(res.ok, true, `mock ${action} should return synthetic preview`);
      assert.equal(res.source, 'mock');
      assert.equal(res.isMockData, true);
      assert.equal(res.data.status, 'preview_only');
    }
  } finally {
    if (prev === undefined) delete process.env.ACCOUNT_ADAPTER_MODE;
    else process.env.ACCOUNT_ADAPTER_MODE = prev;
  }
});
