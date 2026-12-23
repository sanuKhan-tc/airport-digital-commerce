import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  StaffHttpError,
  clampPage,
  clampPerPage,
  clampPositiveIntId,
  clampQueryText,
  fetchProtectedJson
} from '../apps/admin/src/app/core/staff-http.client.ts';
import {
  CatalogFetchError,
  parseCatalogProductPage
} from '../apps/admin/src/app/core/catalog.adapter.ts';
import {
  OrderFetchError,
  parseOrderPage
} from '../apps/admin/src/app/core/orders.adapter.ts';

const coreDir = fileURLToPath(new URL('../apps/admin/src/app/core', import.meta.url));

function jsonResponse(status, body, contentType = 'application/json') {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': contentType }
  });
}

test('ADM-011: fetchProtectedJson enforces same-origin, nonce, no-store, and classifies 401/403/404/422/invalid-json', async () => {
  let capturedInit;
  const okPayload = await fetchProtectedJson('/wp-json/test', ' nonce-abc ', {
    fetchImpl: async (_url, init) => {
      capturedInit = init;
      return jsonResponse(200, { ok: true });
    }
  });
  assert.deepEqual(okPayload, { ok: true });
  assert.equal(capturedInit.credentials, 'same-origin');
  assert.equal(capturedInit.cache, 'no-store');
  assert.equal(capturedInit.headers['X-WP-Nonce'], 'nonce-abc');
  assert.equal(capturedInit.headers['Accept'], 'application/json');

  // Empty nonce fails closed without calling fetch
  await assert.rejects(
    () => fetchProtectedJson('/wp-json/test', '   ', { fetchImpl: async () => jsonResponse(200, {}) }),
    (err) => err instanceof StaffHttpError && err.kind === 'misconfigured'
  );

  // 401 unauthorized (not retried)
  let calls401 = 0;
  await assert.rejects(
    () =>
      fetchProtectedJson('/wp-json/test', 'n1', {
        maxRetries: 2,
        retryDelayMs: 0,
        fetchImpl: async () => {
          calls401++;
          return jsonResponse(401, { message: 'Expired' });
        }
      }),
    (err) => err instanceof StaffHttpError && err.kind === 'unauthorized' && err.status === 401
  );
  assert.equal(calls401, 1);

  // 403 forbidden
  await assert.rejects(
    () => fetchProtectedJson('/wp-json/test', 'n1', { fetchImpl: async () => jsonResponse(403, {}) }),
    (err) => err instanceof StaffHttpError && err.kind === 'forbidden' && err.status === 403
  );

  // 404 not-found
  await assert.rejects(
    () => fetchProtectedJson('/wp-json/test', 'n1', { fetchImpl: async () => jsonResponse(404, {}) }),
    (err) => err instanceof StaffHttpError && err.kind === 'not-found' && err.status === 404
  );

  // 422 validation extracts safe backend message
  await assert.rejects(
    () =>
      fetchProtectedJson('/wp-json/test', 'n1', {
        fetchImpl: async () => jsonResponse(422, { message: 'Invalid status filter.' })
      }),
    (err) =>
      err instanceof StaffHttpError &&
      err.kind === 'validation' &&
      err.status === 422 &&
      err.message === 'Invalid status filter.'
  );

  // Malformed JSON is caught as invalid-json (never leaks raw SyntaxError)
  await assert.rejects(
    () =>
      fetchProtectedJson('/wp-json/test', 'n1', {
        fetchImpl: async () => jsonResponse(200, '<html>Fatal WP Error</html>', 'text/html')
      }),
    (err) => err instanceof StaffHttpError && err.kind === 'invalid-json'
  );
});

test('ADM-011: fetchProtectedJson retries transient 503 once and aborts on timeout', async () => {
  let attempts = 0;
  const recovered = await fetchProtectedJson('/wp-json/test', 'n1', {
    maxRetries: 1,
    retryDelayMs: 5,
    fetchImpl: async () => {
      attempts++;
      if (attempts === 1) return jsonResponse(503, { message: 'Temporary outage' });
      return jsonResponse(200, { recovered: true });
    }
  });
  assert.equal(attempts, 2);
  assert.deepEqual(recovered, { recovered: true });

  // Timeout via AbortController
  await assert.rejects(
    () =>
      fetchProtectedJson('/wp-json/slow', 'n1', {
        timeoutMs: 100,
        maxRetries: 0,
        fetchImpl: async (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener('abort', () => {
              const err = new Error('Aborted');
              err.name = 'AbortError';
              reject(err);
            });
          })
      }),
    (err) => err instanceof StaffHttpError && err.kind === 'timeout'
  );
});

test('ADM-011: contract query/path clampers and WP-002/WP-003 pagination validators reject invalid inputs', () => {
  assert.equal(clampPage(Number.NaN), 1);
  assert.equal(clampPage(999999), 10000);
  assert.equal(clampPerPage(Number.POSITIVE_INFINITY), 10);
  assert.equal(clampPerPage(500), 100);
  assert.equal(clampPositiveIntId(42, 'Order'), 42);
  assert.throws(() => clampPositiveIntId(0, 'Order'), StaffHttpError);
  assert.throws(() => clampPositiveIntId(3.14, 'Order'), StaffHttpError);
  assert.equal(clampQueryText('  abc  ', 2), 'ab');

  // WP-002 & WP-003 reject float/NaN pagination fields
  assert.throws(
    () => parseCatalogProductPage({ items: [], page: 1.5, perPage: 10, total: 0, totalPages: 1 }),
    CatalogFetchError
  );
  assert.throws(
    () => parseOrderPage({ items: [], page: Number.NaN, perPage: 10, total: 0, totalPages: 1 }),
    OrderFetchError
  );
});

test('ADM-011: all staff services centralize mount detection and protected fetch through staff-http.client.ts', async () => {
  const entries = await readdir(coreDir);
  const serviceFiles = entries.filter((name) => /^staff-.*\.service\.ts$/.test(name));
  assert.equal(serviceFiles.length, 9, `Expected 9 staff services, found ${serviceFiles.length}`);

  for (const file of serviceFiles) {
    const src = await readFile(join(coreDir, file), 'utf8');
    assert.match(src, /readWordPressMountConfig/, `${file} must use readWordPressMountConfig`);
    assert.equal(
      /\bfetch\s*\(/.test(src),
      false,
      `${file} must not call bare fetch() directly; use fetchProtectedJson from staff-http.client.ts`
    );
  }
});
