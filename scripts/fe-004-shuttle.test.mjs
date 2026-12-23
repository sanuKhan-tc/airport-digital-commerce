import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHomepageContent } from '../apps/storefront/src/lib/adapters/homepage-adapter.ts';
import {
  createShuttleDiscoveryAdapter,
  MockShuttleDiscoveryAdapter,
  PendingLiveShuttleAdapter,
  resolveShuttleAdapterMode,
  withShuttleTimeout,
} from '../apps/storefront/src/lib/adapters/shuttle-adapter.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src');

test('FE-004 ShuttleDiscoveryAdapter supports region/direction filters, search, detail lookup, and EN/AR copy', async () => {
  const adapter = createShuttleDiscoveryAdapter('mock');
  assert.equal(adapter.mode, 'mock');
  assert.equal(resolveShuttleAdapterMode(undefined), 'mock');
  assert.equal(resolveShuttleAdapterMode('live'), 'live');
  assert.equal(resolveShuttleAdapterMode('invalid'), 'mock');

  for (const locale of ['en', 'ar']) {
    const allRes = await adapter.listRoutes(locale);
    assert.equal(allRes.ok, true);
    assert.equal(allRes.source, 'mock');
    assert.equal(allRes.isMockData, true);
    assert.equal(allRes.data.items.length, 6);
    assert.ok(allRes.data.regions.length >= 3);

    const dubaiRes = await adapter.listRoutes(locale, { region: 'dubai' });
    assert.equal(dubaiRes.ok, true);
    assert.equal(dubaiRes.data.items.length, 2);
    assert.ok(dubaiRes.data.items.every((r) => r.region === 'dubai'));

    const fromAirportRes = await adapter.listRoutes(locale, { direction: 'from_airport' });
    assert.equal(fromAirportRes.ok, true);
    assert.ok(fromAirportRes.data.items.every((r) => r.direction === 'from_airport'));

    const codeSearch = await adapter.listRoutes(locale, { q: 'AUH-YAS-04' });
    assert.equal(codeSearch.ok, true);
    assert.equal(codeSearch.data.items.length, 1);
    assert.equal(codeSearch.data.items[0].slug, 'auh-yas-island');

    const emptySearch = await adapter.listRoutes(locale, { q: 'no-such-route-xyz' });
    assert.equal(emptySearch.ok, true);
    assert.equal(emptySearch.data.items.length, 0);

    const detailRes = await adapter.getRouteBySlug(locale, 'auh-dubai-ibn-battuta');
    assert.equal(detailRes.ok, true);
    assert.ok(detailRes.data);
    assert.ok(detailRes.data.schedulePreview.length >= 3);
    assert.equal(detailRes.data.currency, 'AED');

    const unavailableRes = await adapter.getRouteBySlug(locale, 'auh-al-ain-express');
    assert.equal(unavailableRes.ok, true);
    assert.ok(unavailableRes.data);
    assert.equal(unavailableRes.data.status, 'unavailable_preview');

    const missingRes = await adapter.getRouteBySlug(locale, 'does-not-exist');
    assert.equal(missingRes.ok, true);
    assert.equal(missingRes.data, null);

    const homepage = await getHomepageContent(locale);
    assert.equal(homepage.hero.primaryCta.href, '/services/shuttle');
    assert.ok(homepage.shuttleServices.every((s) => s.href.startsWith('/services/shuttle/')));
  }
});

test('FE-004 live shuttle adapter fails closed and timeout/error/abort cleanup behaves safely', async () => {
  const liveAdapter = createShuttleDiscoveryAdapter('live');
  assert.ok(liveAdapter instanceof PendingLiveShuttleAdapter);
  const liveRes = await liveAdapter.listRoutes('en');
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.source, 'live');
  assert.equal(liveRes.isMockData, false);
  assert.equal(liveRes.error.code, 'CONTRACT_PENDING');
  assert.equal(liveRes.error.retryable, false);

  const slowAdapter = new MockShuttleDiscoveryAdapter({ simulatedDelayMs: 80 });
  const timeoutRes = await slowAdapter.listRoutes('en', {}, { timeoutMs: 15 });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.error.code, 'TIMEOUT');
  assert.equal(timeoutRes.error.retryable, true);

  const errorAdapter = new MockShuttleDiscoveryAdapter({ simulateError: 'UNAVAILABLE' });
  const unavailableRes = await errorAdapter.getRouteBySlug('en', 'auh-dubai-ibn-battuta');
  assert.equal(unavailableRes.ok, false);
  assert.equal(unavailableRes.error.code, 'UNAVAILABLE');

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
  assert.equal(await withShuttleTimeout(async () => 'ok', 1000, fakeSignal), 'ok');
  assert.equal(added, 1);
  assert.equal(removed, 1);

  const indexSource = readFileSync(join(storefrontSrc, 'pages', 'services', 'shuttle', 'index.tsx'), 'utf8');
  const detailSource = readFileSync(join(storefrontSrc, 'pages', 'services', 'shuttle', '[slug].tsx'), 'utf8');
  assert.ok(indexSource.includes('noindex, nofollow'), '/services/shuttle must keep mock pages noindex');
  assert.ok(detailSource.includes('noindex, nofollow'), '/services/shuttle/[slug] must keep mock pages noindex');
  assert.ok(detailSource.includes('notFound: true'), '/services/shuttle/[slug] must return HTTP 404 for unknown slugs');
});
