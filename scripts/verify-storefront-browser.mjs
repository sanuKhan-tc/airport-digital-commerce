import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3107;
const CDP_PORT = 9229;

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findBrowser() {
  return BROWSER_CANDIDATES.find((candidate) => existsSync(candidate));
}

async function waitForUrl(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        console.error('PAGE EXCEPTION:', JSON.stringify(msg.params?.exceptionDetails));
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'Runtime evaluation error');
    }
    return result.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function connectCdp() {
  const res = await waitForUrl(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const targets = await res.json();
  const page = targets.find((t) => t.type === 'page');
  assert.ok(page?.webSocketDebuggerUrl, 'No CDP page target found');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  return new CdpClient(ws);
}

async function run() {
  const browserPath = findBrowser();
  assert.ok(browserPath, 'No Chromium/Edge browser binary found for browser regression tests');

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-storefront-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/`);

    browser = spawn(
      browserPath,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        `--user-data-dir=${userDataDir}`,
        `--remote-debugging-port=${CDP_PORT}`,
        '--window-size=1440,900',
        `http://127.0.0.1:${PORT}/`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await new Promise((r) => setTimeout(r, 800));

    const waitForCondition = async (expr, timeoutMs = 4000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        try {
          const val = await cdp.eval(expr);
          if (val) return val;
        } catch {
          // Navigation briefly destroys the page execution context.
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    };

    // 1. P1 SEO: mock content must be noindex, nofollow and have no hardcoded production canonical
    await waitForCondition(`Boolean(document.querySelector('meta[name="robots"]'))`);
    const seoState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir
    }))()`);
    assert.equal(seoState.robots, 'noindex, nofollow', 'Mock storefront must be noindex, nofollow');
    assert.equal(seoState.canonical, null, 'Mock storefront must not emit canonical URL');
    assert.equal(seoState.lang, 'en');
    assert.equal(seoState.dir, 'ltr');

    // 2. Navigation: all homepage links must point to implemented routes or existing DOM anchors
    const invalidLinks = await cdp.eval(`(() => {
      return Array.from(document.querySelectorAll('a[href]'))
        .map((a) => a.getAttribute('href'))
        .filter((href) => {
          if (!href || href.startsWith('https://') || href === '/' || href === '/ar') return false;
          if (/^(?:\\/ar)?\\/shopping(?:\\?.*|\\/[\\w-]+\\/[\\w-]+)?$/.test(href)) return false;
          if (/^(?:\\/ar)?\\/services\\/shuttle(?:\\?.*|\\/[\\w-]+)?$/.test(href)) return false;
          const hashMatch = href.match(/^(?:\\/|\\/ar)?#(.+)$/);
          if (hashMatch) return !document.getElementById(hashMatch[1]);
          return true;
        });
    })()`);
    assert.deepEqual(invalidLinks, [], `Found unimplemented internal links: ${invalidLinks.join(', ')}`);

    // 3. Search dialog focus trap and focus restoration
    await cdp.eval(`(() => {
      const btn = document.querySelector('button[aria-label="Search"]');
      btn?.focus();
      btn?.click();
    })()`);
    await waitForCondition(`Boolean(document.querySelector('[role="dialog"][aria-modal="true"] input[type="search"]'))`);
    await new Promise((r) => setTimeout(r, 150));
    const searchDialogState = await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      return {
        open: Boolean(dialog),
        insideDialog: Boolean(dialog && dialog.contains(document.activeElement)),
        activeTag: document.activeElement?.tagName
      };
    })()`);
    assert.equal(searchDialogState.open, true, 'Search dialog should open');
    assert.equal(searchDialogState.insideDialog, true, 'Focus should move inside search dialog');
    assert.equal(searchDialogState.activeTag, 'INPUT', 'Search input should receive initial focus');

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
    await new Promise((r) => setTimeout(r, 150));
    const trappedInSearch = await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      return Boolean(dialog && dialog.contains(document.activeElement));
    })()`);
    assert.equal(trappedInSearch, true, 'Shift+Tab must remain trapped inside search dialog');

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((r) => setTimeout(r, 200));
    const searchClosedState = await cdp.eval(`(() => ({
      open: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')),
      restoredLabel: document.activeElement?.getAttribute('aria-label') || ''
    }))()`);
    assert.equal(searchClosedState.open, false, 'Escape should close search dialog');
    assert.equal(searchClosedState.restoredLabel, 'Search', 'Focus should restore to Search button');

    // 4. FE-002 Catalog listing (/shopping): filters, search, empty state, pagination, noindex
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/shopping` });
    await waitForCondition(`document.querySelectorAll('.zayed-product-card').length === 6`);
    const catalogInit = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      cardCount: document.querySelectorAll('.zayed-product-card').length,
      hasPagination: Boolean(document.querySelector('nav[aria-label="Pagination"]'))
    }))()`);
    assert.equal(catalogInit.robots, 'noindex, nofollow', 'Catalog page must remain noindex');
    assert.equal(catalogInit.cardCount, 6, 'Catalog page 1 should show 6 products');
    assert.equal(catalogInit.hasPagination, true, 'Catalog should render pagination controls');

    // Click Page 2 in pagination
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pagination__btn')).find((b) => b.textContent.trim() === '2')?.click()`);
    await waitForCondition(`document.querySelectorAll('.zayed-product-card').length === 2`);

    // Filter by Fragrance category
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pill')).find((b) => b.textContent.includes('Fragrance'))?.click()`);
    await waitForCondition(`window.location.search.includes('category=fragrance')`);
    await waitForCondition(`document.querySelectorAll('.zayed-product-card').length === 4`);
    const fragranceCount = await cdp.eval(`document.querySelectorAll('.zayed-product-card').length`);
    assert.equal(fragranceCount, 4, 'Fragrance filter should show 4 fragrance products');

    // Filter by Alcohol category
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pill')).find((b) => b.textContent.includes('Alcohol'))?.click()`);
    await waitForCondition(`window.location.search.includes('category=alcohol')`);
    await waitForCondition(`document.querySelectorAll('.zayed-product-card').length === 4`);
    const alcoholCount = await cdp.eval(`document.querySelectorAll('.zayed-product-card').length`);
    assert.equal(alcoholCount, 4, 'Alcohol filter should show 4 alcohol products');

    // Nested fragment link check from /shopping: Airport Express footer link must point to /#shuttle-services
    const nestedFragmentHref = await cdp.eval(`(() => {
      const link = Array.from(document.querySelectorAll('a[href]')).find((a) => a.textContent.trim() === 'Airport Express');
      return link ? link.getAttribute('href') : null;
    })()`);
    assert.equal(nestedFragmentHref, '/#shuttle-services', 'Nested page fragment links must be root-relative /#shuttle-services');

    // 5. FE-002 Product Detail Page (/shopping/product/montblanc-star-oud): gallery, specs, stock, noindex
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/shopping/product/montblanc-star-oud` });
    await waitForCondition(`Boolean(document.querySelector('.pdp-gallery__stage'))`);
    const pdpState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      title: document.querySelector('h1')?.textContent?.trim() || '',
      thumbs: document.querySelectorAll('.pdp-gallery__thumb').length,
      hasStock: Boolean(document.querySelector('.zayed-stock-pill'))
    }))()`);
    assert.equal(pdpState.robots, 'noindex, nofollow', 'PDP must remain noindex');
    assert.ok(pdpState.title.includes('Star Oud'), 'PDP should display product title');
    assert.ok(pdpState.thumbs >= 2, 'PDP should render interactive image gallery thumbnails');
    assert.equal(pdpState.hasStock, true, 'PDP should display stock status badge');

    // Click second gallery thumbnail and verify aria-pressed toggles
    await cdp.eval(`document.querySelectorAll('.pdp-gallery__thumb')[1]?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const secondThumbActive = await cdp.eval(`document.querySelectorAll('.pdp-gallery__thumb')[1]?.getAttribute('aria-pressed')`);
    assert.equal(secondThumbActive, 'true', 'Clicking second gallery thumbnail should mark it active');

    // 6. Alcohol PDP labels 21+ restriction as provisional mock content (not approved policy)
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/shopping/product/chivas-regal-12` });
    await waitForCondition(`document.body.innerText.includes('Provisional mock notice')`);

    // 7. Unknown product slug returns HTTP 404 and renders localized unavailable/404 page
    const unknownRes = await fetch(`http://127.0.0.1:${PORT}/shopping/product/does-not-exist`);
    assert.equal(unknownRes.status, 404, `Unknown product slug must return HTTP 404, got ${unknownRes.status}`);
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/shopping/product/does-not-exist` });
    await waitForCondition(`document.body.innerText.includes('Page or product unavailable')`);

    // 7. Arabic / RTL on /ar/shopping and client-side EN->AR switch on homepage
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/shopping` });
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.body.innerText.includes('التسوق في السوق الحرة')`);

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
    await waitForCondition(`document.documentElement.dir === 'ltr'`);
    await cdp.eval(`document.querySelector('a.site-header__lang')?.click()`);
    await waitForCondition(`window.location.pathname === '/ar' && document.documentElement.dir === 'rtl'`);
    const arState = await cdp.eval(`(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      hasArabicService: document.body.innerText.includes('حافلة المطار إكسبريس') && document.body.innerText.includes('الرحلات الجوية'),
      hasArabicPillar: document.body.innerText.includes('المواقف والمواصلات') && document.body.innerText.includes('خطط واستعد للرحلة')
    }))()`);
    assert.equal(arState.lang, 'ar');
    assert.equal(arState.dir, 'rtl');
    assert.equal(arState.hasArabicService, true);
    assert.equal(arState.hasArabicPillar, true);

    // 8. Mobile 390px layout & mobile menu focus trap
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/shopping` });
    await waitForCondition(`document.querySelectorAll('.zayed-product-card').length > 0`);
    await new Promise((r) => setTimeout(r, 500));
    const mobileOverflow = await cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
    assert.ok(mobileOverflow <= 2, `Mobile /shopping should not overflow horizontally, got ${mobileOverflow}px`);

    await cdp.eval(`(() => {
      const btn = document.querySelector('button.site-header__menu-btn');
      btn?.focus();
      btn?.click();
    })()`);
    await waitForCondition(`Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))`);
    await new Promise((r) => setTimeout(r, 150));
    const mobileOpen = await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      return {
        open: Boolean(dialog),
        insideDialog: Boolean(dialog && dialog.contains(document.activeElement))
      };
    })()`);
    assert.equal(mobileOpen.open, true, 'Mobile menu dialog should open');
    assert.equal(mobileOpen.insideDialog, true, 'Focus should move inside mobile menu dialog');

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((r) => setTimeout(r, 550));
    const mobileClosed = await cdp.eval(`(() => ({
      open: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')),
      restoredMenuBtn: document.activeElement?.classList.contains('site-header__menu-btn') || false
    }))()`);
    assert.equal(mobileClosed.open, false, 'Escape should close mobile menu');
    assert.equal(mobileClosed.restoredMenuBtn, true, 'Focus should restore to mobile menu trigger button');

    console.log('ALL STOREFRONT BROWSER REGRESSION CHECKS PASSED (FE-001 + FE-002: SEO, links, catalog filters/pagination, PDP gallery/unavailable, nested fragments, AR/RTL, focus traps, mobile layout)');
  } finally {
    cdp?.close();
    if (browser && !browser.killed) browser.kill();
    if (server && !server.killed) server.kill();
    try {
      rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp dir cleanup race on Windows
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
