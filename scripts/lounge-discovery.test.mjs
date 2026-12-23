import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createLoungeDiscoveryAdapter,
  getAllLoungeSlugs,
  getMockLoungeBySlug,
  getMockLounges,
  MockLoungeDiscoveryAdapter,
  PendingLiveLoungeAdapter,
  queryMockLounges,
  resolveLoungeAdapterMode,
  withLoungeTimeout,
} from '../apps/storefront/src/lib/adapters/lounge-adapter.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontPublic = join(repoRoot, 'apps', 'storefront', 'public');
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src');

test('FE-005 lounge adapter returns bilingual synthetic data with verified local /assets/lounges files', async () => {
  const slugs = getAllLoungeSlugs();
  assert.ok(slugs.length >= 6);

  const adapter = createLoungeDiscoveryAdapter('mock');
  assert.equal(adapter.mode, 'mock');
  assert.equal(resolveLoungeAdapterMode(undefined), 'mock');
  assert.equal(resolveLoungeAdapterMode('live'), 'live');
  assert.equal(resolveLoungeAdapterMode('other'), 'mock');

  for (const locale of ['en', 'ar']) {
    const listRes = await adapter.listLounges(locale);
    assert.equal(listRes.ok, true);
    assert.equal(listRes.source, 'mock');
    assert.equal(listRes.isMockData, true);
    assert.equal(listRes.data.totalItems, slugs.length);
    assert.equal(listRes.data.items.length, slugs.length);

    const statuses = new Set(listRes.data.items.map((item) => item.status));
    assert.ok(statuses.has('open_for_discovery'));
    assert.ok(statuses.has('temporarily_unavailable'));

    for (const lounge of listRes.data.items) {
      assert.ok(lounge.name.length > 0);
      assert.ok(lounge.location.terminal.length > 0);
      assert.ok(lounge.location.gateProximity.length > 0);
      assert.ok(lounge.hours.summary.length > 0);
      assert.ok(lounge.amenities.length >= 4);
      assert.ok(lounge.href === `/services/lounges/${lounge.slug}`);
      assert.ok(lounge.syntheticNotice.length > 0);

      for (const assetUrl of [lounge.image, lounge.operatorLogo, ...lounge.gallery]) {
        assert.ok(
          assetUrl.startsWith('/assets/lounges/'),
          `Expected local /assets/lounges/ asset, got ${assetUrl}`,
        );
        const diskPath = join(storefrontPublic, assetUrl.replace(/^\//, ''));
        assert.equal(existsSync(diskPath), true, `Missing lounge asset on disk: ${diskPath}`);
      }
    }
  }
});

test('FE-005 lounge filters support travel zone, concourse, amenity, search, combined filters, and empty results', () => {
  for (const locale of ['en', 'ar']) {
    const all = getMockLounges(locale);
    assert.equal(all.length, 6);

    const departures = queryMockLounges(locale, { zone: 'departures' });
    assert.equal(departures.totalItems, 4);
    assert.ok(departures.items.every((item) => item.location.zone === 'departures'));

    const arrivals = queryMockLounges(locale, { zone: 'arrivals' });
    assert.equal(arrivals.totalItems, 1);
    assert.equal(arrivals.items[0].slug, 'pearl-arrivals-lounge');

    const transit = queryMockLounges(locale, { zone: 'transit' });
    assert.equal(transit.totalItems, 1);
    assert.equal(transit.items[0].slug, 'diamond-transit-suite');
    assert.equal(transit.items[0].status, 'temporarily_unavailable');
    assert.ok(transit.items[0].unavailabilityNote);

    const concourseB = queryMockLounges(locale, { concourse: 'concourse-b' });
    assert.equal(concourseB.totalItems, 2);
    assert.ok(concourseB.items.every((item) => item.location.concourse === 'concourse-b'));

    const withSpa = queryMockLounges(locale, { amenity: 'spa' });
    assert.equal(withSpa.totalItems, 2);
    assert.ok(withSpa.items.every((item) => item.amenities.some((a) => a.id === 'spa')));

    const withPrayer = queryMockLounges(locale, { amenity: 'prayer-room' });
    assert.equal(withPrayer.totalItems, 2);
    assert.ok(withPrayer.items.every((item) => item.amenities.some((a) => a.id === 'prayer-room')));

    const combined = queryMockLounges(locale, {
      zone: 'departures',
      concourse: 'concourse-c',
      amenity: 'showers',
    });
    assert.equal(combined.totalItems, 1);
    assert.equal(combined.items[0].slug, 'pearl-lounge');

    const byGate = queryMockLounges(locale, { q: 'A14' });
    assert.equal(byGate.totalItems, 1);
    assert.equal(byGate.items[0].slug, 'diamond-lounge');

    const localizedQuery = locale === 'ar' ? 'اللؤلؤة' : 'Pearl';
    const byName = queryMockLounges(locale, { q: localizedQuery });
    assert.equal(byName.totalItems, 2);

    const empty = queryMockLounges(locale, { q: 'nonexistent-lounge-xyz' });
    assert.equal(empty.totalItems, 0);
    assert.equal(empty.items.length, 0);
  }
});

test('FE-005 unknown lounge slugs resolve to null and related lounges exclude the active lounge', async () => {
  const adapter = createLoungeDiscoveryAdapter('mock');

  for (const locale of ['en', 'ar']) {
    const found = await adapter.getLoungeBySlug(locale, 'pearl-lounge');
    assert.equal(found.ok, true);
    assert.ok(found.data);
    assert.equal(found.data.slug, 'pearl-lounge');

    const related = await adapter.getRelatedLounges(locale, found.data, 3);
    assert.equal(related.ok, true);
    assert.equal(related.data.length, 3);
    assert.equal(
      related.data.some((item) => item.slug === 'pearl-lounge'),
      false,
      'Related lounges must exclude current lounge',
    );

    const missing = await adapter.getLoungeBySlug(locale, 'unknown-lounge-slug');
    assert.equal(missing.ok, true);
    assert.equal(missing.data, null);
    assert.equal(getMockLoungeBySlug(locale, ''), null);
  }
});

test('FE-005 live adapter fails closed and timeout/error/abort handling returns typed results', async () => {
  const liveAdapter = createLoungeDiscoveryAdapter('live');
  assert.ok(liveAdapter instanceof PendingLiveLoungeAdapter);

  const liveList = await liveAdapter.listLounges('en');
  assert.equal(liveList.ok, false);
  assert.equal(liveList.source, 'live');
  assert.equal(liveList.isMockData, false);
  assert.equal(liveList.error.code, 'CONTRACT_NOT_VERIFIED');
  assert.equal(liveList.error.retryable, false);

  const liveDetail = await liveAdapter.getLoungeBySlug('en', 'pearl-lounge');
  assert.equal(liveDetail.ok, false);
  assert.equal(liveDetail.error.code, 'CONTRACT_NOT_VERIFIED');

  const slowAdapter = new MockLoungeDiscoveryAdapter({ simulatedDelayMs: 80 });
  const timeoutRes = await slowAdapter.listLounges('en', {}, { timeoutMs: 15 });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.error.code, 'TIMEOUT');
  assert.equal(timeoutRes.error.retryable, true);

  const failingAdapter = new MockLoungeDiscoveryAdapter({ simulateError: 'UNAVAILABLE' });
  const unavailableRes = await failingAdapter.getLoungeBySlug('en', 'pearl-lounge');
  assert.equal(unavailableRes.ok, false);
  assert.equal(unavailableRes.error.code, 'UNAVAILABLE');
  assert.equal(unavailableRes.error.retryable, true);

  await assert.rejects(
    () => withLoungeTimeout(() => new Promise((r) => setTimeout(r, 60)), 10),
    (err) => err && err.code === 'TIMEOUT',
  );

  // Verify abort listener cleanup on success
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
  const okValue = await withLoungeTimeout(async () => 'ok', 1000, fakeSignal);
  assert.equal(okValue, 'ok');
  assert.equal(added, 1);
  assert.equal(removed, 1);
});

test('FE-005 lounge routes enforce Pages Router, 404 for unknown slugs, noindex for mock, and no invented GraphQL', () => {
  const adapterSource = readFileSync(
    join(storefrontSrc, 'lib', 'adapters', 'lounge-adapter.ts'),
    'utf8',
  );
  const indexSource = readFileSync(
    join(storefrontSrc, 'pages', 'services', 'lounges', 'index.tsx'),
    'utf8',
  );
  const detailSource = readFileSync(
    join(storefrontSrc, 'pages', 'services', 'lounges', '[slug].tsx'),
    'utf8',
  );

  assert.equal(adapterSource.includes('gql`'), false, 'Do not invent GraphQL queries in lounge adapter');
  assert.ok(indexSource.includes('getServerSideProps'), '/services/lounges must use getServerSideProps');
  assert.ok(indexSource.includes('noindex, nofollow'), '/services/lounges must emit noindex, nofollow for mock data');
  assert.ok(detailSource.includes('getServerSideProps'), '/services/lounges/[slug] must use getServerSideProps');
  assert.ok(detailSource.includes('notFound: true'), '/services/lounges/[slug] must return HTTP 404 for unknown slugs');
  assert.ok(detailSource.includes('noindex, nofollow'), '/services/lounges/[slug] must emit noindex, nofollow for mock data');
});
