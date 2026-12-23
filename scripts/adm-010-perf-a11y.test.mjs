import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveShuttleBoundary } from '../apps/admin/src/app/core/shuttle-operations.adapter.ts';

const adminAppDir = fileURLToPath(new URL('../apps/admin/src/app', import.meta.url));

async function collectTsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectTsFiles(full)));
    } else if (entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

test('ADM-010: app.routes.ts lazy-loads all feature pages via loadComponent', async () => {
  const routesSrc = await readFile(join(adminAppDir, 'app.routes.ts'), 'utf8');
  const eagerPageImports = routesSrc.match(/import\s+\{[^}]*PageComponent[^}]*\}\s+from\s+/g) || [];
  assert.equal(eagerPageImports.length, 0, 'Feature PageComponents must be lazy-loaded, not eagerly imported');

  const lazyCount = (routesSrc.match(/\bloadComponent\s*:/g) || []).length;
  assert.ok(lazyCount >= 11, `Expected at least 11 lazy-loaded routes, found ${lazyCount}`);
});

test('ADM-010: ADM-005 shuttle operations fails closed in WordPress-hosted sessions', async () => {
  const local = resolveShuttleBoundary({ sessionUrl: null, restNonce: null, shuttleUrl: null });
  assert.equal(local.mode, 'mock');

  const wp = resolveShuttleBoundary({
    sessionUrl: '/wp-json/airport-commerce/v1/staff/me',
    restNonce: 'wp-nonce-adm010',
    shuttleUrl: null
  });
  assert.equal(wp.mode, 'fail-closed');

  const serviceSrc = await readFile(join(adminAppDir, 'core', 'staff-shuttle-operations.service.ts'), 'utf8');
  assert.match(serviceSrc, /PendingBackendShuttleAdapter/);
  assert.match(serviceSrc, /resolveShuttleBoundary/);
});

test('ADM-010: shared table, pagination, state-panel, and app shell enforce audited a11y & RTL fixes', async () => {
  const tableSrc = await readFile(
    join(adminAppDir, 'shared', 'components', 'data-table', 'data-table.component.ts'),
    'utf8'
  );
  assert.match(tableSrc, /\[attr\.aria-sort\]="col\.sortable\s*\?\s*getAriaSort\(col\.key\)\s*:\s*null"/);
  assert.match(tableSrc, /role="region"/);
  assert.match(tableSrc, /tabindex="0"/);

  const paginationSrc = await readFile(
    join(adminAppDir, 'shared', 'components', 'pagination', 'pagination.component.ts'),
    'utf8'
  );
  assert.equal(paginationSrc.includes('id="admin-page-size"'), false, 'Avoid hardcoded duplicate select ID');
  assert.match(paginationSrc, /:host-context\(\[dir='rtl'\]\)\s*\.nav-chevron/);
  assert.match(paginationSrc, /buildPaginationTokens/);

  const statePanelSrc = await readFile(
    join(adminAppDir, 'shared', 'components', 'state-panel', 'state-panel.component.ts'),
    'utf8'
  );
  assert.match(statePanelSrc, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);

  const appSrc = await readFile(join(adminAppDir, 'app.component.ts'), 'utf8');
  assert.match(appSrc, /document\.title\s*=/);
  assert.match(appSrc, /aria-live="polite"/);
});

test('ADM-010: entire admin app preserves logical CSS properties and zero browser storage', async () => {
  const files = await collectTsFiles(adminAppDir);
  assert.ok(files.length >= 25);

  const physicalCssPattern = /\b(margin-left|margin-right|padding-left|padding-right|border-left|border-right)\s*:|text-align:\s*(left|right)\b/;
  for (const file of files) {
    const content = await readFile(file, 'utf8');
    assert.equal(physicalCssPattern.test(content), false, `Physical CSS property found in ${file}`);
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${file}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${file}`);
  }
});
