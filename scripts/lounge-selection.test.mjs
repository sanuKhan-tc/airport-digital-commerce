import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeIndicativeSummary,
  createLoungeSelectionPreviewAdapter,
  getDefaultPreviewDate,
  MockLoungeSelectionPreviewAdapter,
  PendingLiveLoungeSelectionAdapter,
  resolveLoungeSelectionMode,
  validatePartySize,
  validateVisitDate,
  withSelectionTimeout,
} from '../apps/storefront/src/lib/adapters/lounge-selection-adapter.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src');
const FIXED_REF = new Date('2026-12-23T08:00:00Z');

test('FE-007 date and party size validators reject invalid inputs and accept bounded ranges', () => {
  assert.deepEqual(validateVisitDate('', FIXED_REF), { valid: false, reason: 'empty' });
  assert.deepEqual(validateVisitDate('not-a-date', FIXED_REF), {
    valid: false,
    reason: 'malformed',
  });
  assert.deepEqual(validateVisitDate('2026-02-30', FIXED_REF), {
    valid: false,
    reason: 'malformed',
  });
  assert.deepEqual(validateVisitDate('2026-12-22', FIXED_REF), {
    valid: false,
    reason: 'past',
  });
  assert.deepEqual(validateVisitDate('2028-01-01', FIXED_REF), {
    valid: false,
    reason: 'too_far',
  });
  assert.deepEqual(validateVisitDate('2026-12-23', FIXED_REF), {
    valid: true,
    normalized: '2026-12-23',
  });
  assert.deepEqual(validateVisitDate(getDefaultPreviewDate(FIXED_REF), FIXED_REF), {
    valid: true,
    normalized: '2026-12-24',
  });

  assert.equal(validatePartySize({ adults: 0, children: 1 }).valid, false);
  assert.equal(validatePartySize({ adults: 1, children: -1 }).valid, false);
  assert.equal(validatePartySize({ adults: 6, children: 3 }).valid, false);
  assert.deepEqual(validatePartySize({ adults: 2, children: 1 }), {
    valid: true,
    totalGuests: 3,
  });
});

test('FE-007 mock selection adapter returns bilingual options, unavailable states, and indicative summary', async () => {
  const adapter = new MockLoungeSelectionPreviewAdapter({ referenceDate: FIXED_REF });
  assert.equal(adapter.mode, 'mock');
  assert.equal(resolveLoungeSelectionMode(undefined), 'mock');
  assert.equal(resolveLoungeSelectionMode('live'), 'live');

  for (const locale of ['en', 'ar']) {
    const res = await adapter.previewVisitOptions(locale, {
      loungeSlug: 'pearl-lounge',
      visitDate: '2026-12-24',
      partySize: { adults: 2, children: 1 },
    });

    assert.equal(res.ok, true);
    assert.equal(res.source, 'mock');
    assert.equal(res.isMockData, true);
    assert.equal(res.data.totalGuests, 3);
    assert.ok(res.data.options.some((opt) => opt.status === 'preview_available'));
    assert.ok(res.data.options.some((opt) => opt.status === 'unavailable'));
    assert.ok(res.data.options.some((opt) => opt.code === 'family-bundle'));

    const standard = res.data.options.find((opt) => opt.code === 'standard-3h');
    assert.ok(standard && standard.status === 'preview_available');
    const summary = computeIndicativeSummary(
      res.data.loungeName,
      res.data.visitDate,
      standard,
      res.data.partySize,
      locale,
    );
    assert.ok(summary);
    assert.equal(summary.currency, 'AED');
    assert.equal(summary.isSynthetic, true);
    assert.equal(summary.totalGuests, 3);
    assert.equal(summary.indicativeTotalAed, standard.indicativeUnitPriceAed * 3);

    const unavailableOpt = res.data.options.find((opt) => opt.status === 'unavailable');
    assert.ok(unavailableOpt);
    assert.equal(
      computeIndicativeSummary(
        res.data.loungeName,
        res.data.visitDate,
        unavailableOpt,
        res.data.partySize,
        locale,
      ),
      null,
      'Unavailable options must never produce an indicative total',
    );
  }

  // Party of 7 makes extended-6h unavailable (capped at 6 guests)
  const largeParty = await adapter.previewVisitOptions('en', {
    loungeSlug: 'pearl-lounge',
    visitDate: '2026-12-24',
    partySize: { adults: 7, children: 0 },
  });
  assert.equal(largeParty.ok, true);
  const extended = largeParty.data.options.find((opt) => opt.code === 'extended-6h');
  assert.equal(extended?.status, 'unavailable');

  // Temporarily unavailable lounge marks all options unavailable
  const closedLounge = await adapter.previewVisitOptions('en', {
    loungeSlug: 'diamond-transit-suite',
    visitDate: '2026-12-24',
    partySize: { adults: 1, children: 0 },
  });
  assert.equal(closedLounge.ok, true);
  assert.ok(closedLounge.data.options.every((opt) => opt.status === 'unavailable'));
});

test('FE-007 adapter handles invalid date, unknown lounge, timeout, error, abort cleanup, and live fail-closed', async () => {
  const adapter = new MockLoungeSelectionPreviewAdapter({ referenceDate: FIXED_REF });

  const pastDateRes = await adapter.previewVisitOptions('en', {
    loungeSlug: 'pearl-lounge',
    visitDate: '2020-01-01',
    partySize: { adults: 1, children: 0 },
  });
  assert.equal(pastDateRes.ok, false);
  assert.equal(pastDateRes.error.code, 'INVALID_DATE');
  assert.equal(pastDateRes.error.retryable, false);

  const missingLoungeRes = await adapter.previewVisitOptions('en', {
    loungeSlug: 'does-not-exist',
    visitDate: '2026-12-24',
    partySize: { adults: 1, children: 0 },
  });
  assert.equal(missingLoungeRes.ok, false);
  assert.equal(missingLoungeRes.error.code, 'LOUNGE_NOT_FOUND');

  const slowAdapter = new MockLoungeSelectionPreviewAdapter({
    simulatedDelayMs: 80,
    referenceDate: FIXED_REF,
  });
  const timeoutRes = await slowAdapter.previewVisitOptions(
    'en',
    {
      loungeSlug: 'pearl-lounge',
      visitDate: '2026-12-24',
      partySize: { adults: 1, children: 0 },
    },
    { timeoutMs: 15 },
  );
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.error.code, 'TIMEOUT');
  assert.equal(timeoutRes.error.retryable, true);

  const failingAdapter = new MockLoungeSelectionPreviewAdapter({
    simulateError: 'UNAVAILABLE',
    referenceDate: FIXED_REF,
  });
  const errRes = await failingAdapter.previewVisitOptions('en', {
    loungeSlug: 'pearl-lounge',
    visitDate: '2026-12-24',
    partySize: { adults: 1, children: 0 },
  });
  assert.equal(errRes.ok, false);
  assert.equal(errRes.error.code, 'UNAVAILABLE');
  assert.equal(errRes.error.retryable, true);

  const liveAdapter = createLoungeSelectionPreviewAdapter('live');
  assert.ok(liveAdapter instanceof PendingLiveLoungeSelectionAdapter);
  const liveRes = await liveAdapter.previewVisitOptions('en', {
    loungeSlug: 'pearl-lounge',
    visitDate: '2026-12-24',
    partySize: { adults: 1, children: 0 },
  });
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.source, 'live');
  assert.equal(liveRes.isMockData, false);
  assert.equal(liveRes.error.code, 'CONTRACT_NOT_VERIFIED');
  assert.equal(liveRes.error.retryable, false);

  // Verify abort listener cleanup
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
  const okVal = await withSelectionTimeout(async () => 'ok', 1000, fakeSignal);
  assert.equal(okVal, 'ok');
  assert.equal(added, 1);
  assert.equal(removed, 1);
});

test('FE-007 files preserve Pages Router, no GraphQL invention, no storage, and no passport/checkout collection', () => {
  const files = [
    join(storefrontSrc, 'lib', 'adapters', 'lounge-selection-adapter.ts'),
    join(storefrontSrc, 'components', 'storefront', 'LoungeSelectionPreview.tsx'),
  ];

  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    assert.equal(src.includes('gql`'), false, `Do not invent GraphQL queries in ${file}`);
    assert.equal(src.includes('next/navigation'), false, `App Router hook forbidden in ${file}`);
    assert.equal(src.includes('localStorage'), false, `localStorage forbidden in ${file}`);
    assert.equal(src.includes('sessionStorage'), false, `sessionStorage forbidden in ${file}`);
    assert.equal(src.includes('name="passport"'), false, `Passport input forbidden in ${file}`);
  }
});
