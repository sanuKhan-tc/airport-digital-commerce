import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHomepageContent } from '../apps/storefront/src/lib/adapters/homepage-adapter.ts';
import { primaryNavigation, footerLegalLinks } from '../apps/storefront/src/data/navigation.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const storefrontPublic = join(repoRoot, 'apps', 'storefront', 'public');
const storefrontSrc = join(repoRoot, 'apps', 'storefront', 'src');

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

test('homepage adapter returns bilingual mock content with local /assets paths', async () => {
  for (const locale of ['en', 'ar']) {
    const content = await getHomepageContent(locale);
    assert.equal(content.locale, locale);
    assert.equal(content.isMockData, true);
    assert.ok(content.campaigns.length >= 3);
    assert.ok(content.categories.length >= 4);
    assert.ok(content.featuredProducts.length >= 6);
    assert.ok(content.shuttleServices.length >= 3);
    assert.ok(content.brands.length >= 6);

    const assetUrls = [
      ...content.campaigns.map((c) => c.image),
      ...content.categories.map((c) => c.image),
      ...content.featuredProducts.map((p) => p.image),
      ...content.brands.map((b) => b.logo),
      content.featurePromo.image,
    ];

    for (const url of assetUrls) {
      assert.ok(url.startsWith('/assets/'), `Expected local /assets/ URL, got ${url}`);
      assert.equal(url.includes('figma.com'), false, `Temporary Figma URL forbidden: ${url}`);
      const diskPath = join(storefrontPublic, url.replace(/^\//, ''));
      assert.equal(existsSync(diskPath), true, `Missing asset on disk: ${diskPath}`);
    }
  }
});

test('navigation marks unimplemented routes unavailable and scopes available links to implemented anchors', () => {
  const allItems = [
    ...primaryNavigation.flatMap((category) => category.items),
    ...footerLegalLinks,
  ];
  for (const item of allItems) {
    if (item.available) {
      assert.ok(
        item.href === '/' || item.href.startsWith('#'),
        `Available nav item "${item.label}" points to unimplemented route: ${item.href}`,
      );
    }
  }
});

test('storefront source preserves Pages Router, no hardcoded production canonical, RTL sync, and focus traps', () => {
  const files = walkFiles(storefrontSrc);
  assert.ok(files.length > 0);
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    assert.equal(content.includes('next/navigation'), false, `App Router hook found in ${file}`);
    assert.equal(content.includes('localStorage'), false, `localStorage found in ${file}`);
    assert.equal(content.includes('sessionStorage'), false, `sessionStorage found in ${file}`);
    assert.equal(content.includes('figma.com/api/mcp/asset'), false, `Temp Figma URL found in ${file}`);
    assert.equal(
      content.includes('zayedinternationalairport.ae'),
      false,
      `Hardcoded production origin found in ${file}`,
    );
  }

  const appSource = readFileSync(join(storefrontSrc, 'pages', '_app.tsx'), 'utf8');
  assert.ok(appSource.includes('document.documentElement.dir'), '_app.tsx must sync document.documentElement.dir');
  assert.ok(appSource.includes('document.documentElement.lang'), '_app.tsx must sync document.documentElement.lang');

  const searchSource = readFileSync(
    join(storefrontSrc, 'components', 'layout', 'Search', 'SiteSearchOverlay.tsx'),
    'utf8',
  );
  const mobileSource = readFileSync(
    join(storefrontSrc, 'components', 'layout', 'Header', 'MobileMenu.tsx'),
    'utf8',
  );
  assert.ok(searchSource.includes('useFocusTrap'), 'SiteSearchOverlay must use useFocusTrap');
  assert.ok(mobileSource.includes('useFocusTrap'), 'MobileMenu must use useFocusTrap');
});
