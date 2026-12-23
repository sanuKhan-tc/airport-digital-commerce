import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3109;
const CDP_PORT = 9231;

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
  if (process.env.CHROME_PATH) {
    assert.equal(
      existsSync(process.env.CHROME_PATH),
      true,
      `Configured CHROME_PATH does not exist: ${process.env.CHROME_PATH}`,
    );
    return process.env.CHROME_PATH;
  }
  return BROWSER_CANDIDATES.find((candidate) => existsSync(candidate));
}

function assertStorefrontBuildPresent() {
  assert.equal(
    existsSync(nextBin),
    true,
    `Next.js CLI binary not found at ${nextBin}. Run "npm ci" before browser tests.`,
  );
  const buildIdPath = join(storefrontDir, '.next', 'BUILD_ID');
  assert.equal(
    existsSync(buildIdPath),
    true,
    `Missing storefront production build output (${buildIdPath}). Run "npm run build -w @airport/storefront" first.`,
  );
}

async function waitForUrl(url, timeoutMs = 30000) {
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
  const res = await waitForUrl(`http://127.0.0.1:${CDP_PORT}/json/list`, 30000);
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
  assertStorefrontBuildPresent();
  const browserPath = findBrowser();
  assert.ok(
    browserPath,
    'No Chromium/Edge browser binary found for lounge browser tests. Set CHROME_PATH to a valid browser executable.',
  );

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-lounge-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/services/lounges`, 20000);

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
        `http://127.0.0.1:${PORT}/services/lounges`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/lounges` });

    const waitForCondition = async (expr, timeoutMs = 15000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        try {
          const val = await cdp.eval(expr);
          if (val) return val;
        } catch {
          // Navigation briefly resets execution context
        }
        await new Promise((r) => setTimeout(r, 120));
      }
      return false;
    };

    // 1. EN / LTR Lounge Discovery page: SEO noindex, synthetic banner, 6 lounge cards
    const ready = await waitForCondition(`document.querySelectorAll('[data-testid="lounge-card"]').length === 6`);
    assert.equal(ready, true, 'Lounge discovery page should render 6 synthetic lounge cards');

    // Trigger lazy-loaded Next.js images across all 6 cards
    await cdp.eval(`(() => {
      for (const card of document.querySelectorAll('[data-testid="lounge-card"]')) {
        card.scrollIntoView();
      }
      window.scrollTo(0, 0);
    })()`);
    await waitForCondition(
      `Array.from(document.querySelectorAll('[data-testid="lounge-card"] img')).every((img) => img.complete && img.naturalWidth > 0)`,
      8000,
    );

    const enState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      h1: document.querySelector('h1')?.textContent?.trim() || '',
      hasSyntheticBanner: document.body.innerText.includes('Synthetic lounge discovery preview'),
      imagesLoaded: Array.from(document.querySelectorAll('[data-testid="lounge-card"] img')).every((img) => img.complete && img.naturalWidth > 0)
    }))()`);
    assert.equal(enState.robots, 'noindex, nofollow', 'Mock lounge page must be noindex, nofollow');
    assert.equal(enState.canonical, null, 'Mock lounge page must not emit canonical URL');
    assert.equal(enState.lang, 'en');
    assert.equal(enState.dir, 'ltr');
    assert.equal(enState.h1, 'Airport Lounges');
    assert.equal(enState.hasSyntheticBanner, true, 'Synthetic preview banner should be visible');
    assert.equal(enState.imagesLoaded, true, 'All lounge card images and logos should load');

    // 2. Travel zone filter pill (Departures -> 4, Arrivals -> 1, Transit -> 1)
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pill')).find((b) => b.textContent.includes('Arrivals'))?.click()`);
    assert.equal(
      await waitForCondition(`window.location.search.includes('zone=arrivals') && document.querySelectorAll('[data-testid="lounge-card"]').length === 1`),
      true,
      'Arrivals zone filter should show 1 lounge',
    );

    // 3. Reset to All zones and filter by Amenity (Wellness & Spa -> 2)
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pill')).find((b) => b.textContent.includes('All zones'))?.click()`);
    assert.equal(
      await waitForCondition(`document.querySelectorAll('[data-testid="lounge-card"]').length === 6`),
      true,
      'All zones should restore 6 lounges',
    );

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/lounges?amenity=spa` });
    assert.equal(
      await waitForCondition(`document.querySelectorAll('[data-testid="lounge-card"]').length === 2`),
      true,
      'Spa amenity filter should show 2 lounges',
    );

    // 4. Empty state via search query + Reset filters button
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/lounges?q=nonexistent-lounge` });
    assert.equal(
      await waitForCondition(`document.body.innerText.includes('No matching lounges')`),
      true,
      'Unmatched search should render empty state panel',
    );
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Show all lounges'))?.click()`);
    assert.equal(
      await waitForCondition(`document.querySelectorAll('[data-testid="lounge-card"]').length === 6`),
      true,
      'Resetting from empty state should restore all 6 lounges',
    );

    // 5. Lounge Detail page (/services/lounges/pearl-lounge): noindex, gallery, location, hours, amenities
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/lounges/pearl-lounge` });
    assert.equal(
      await waitForCondition(`document.querySelector('h1')?.textContent?.includes('Pearl Lounge')`),
      true,
      'Detail page should display Pearl Lounge heading',
    );

    const detailState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      hasHours: document.body.innerText.includes('Open 24 hours daily'),
      hasLocation: document.body.innerText.includes('Gate C32'),
      hasAmenities: document.body.innerText.includes('Shower Suites') && document.body.innerText.includes('High-speed Wi-Fi'),
      hasSyntheticNotice: document.body.innerText.includes('Synthetic lounge preview data'),
      thumbCount: document.querySelectorAll('button[aria-label^="View image"]').length
    }))()`);
    assert.equal(detailState.robots, 'noindex, nofollow', 'Lounge detail page must be noindex, nofollow');
    assert.equal(detailState.hasHours, true, 'Lounge detail should show opening hours');
    assert.equal(detailState.hasLocation, true, 'Lounge detail should show gate location');
    assert.equal(detailState.hasAmenities, true, 'Lounge detail should show amenities');
    assert.equal(detailState.hasSyntheticNotice, true, 'Lounge detail should display synthetic notice');
    assert.ok(detailState.thumbCount >= 2, 'Lounge detail should render interactive gallery thumbnails');

    await cdp.eval(`document.querySelectorAll('button[aria-label^="View image"]')[1]?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const secondPressed = await cdp.eval(`document.querySelectorAll('button[aria-label^="View image"]')[1]?.getAttribute('aria-pressed')`);
    assert.equal(secondPressed, 'true', 'Clicking second gallery thumbnail should mark it active');

    // 6. Unavailable lounge detail (/services/lounges/diamond-transit-suite)
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/lounges/diamond-transit-suite` });
    assert.equal(
      await waitForCondition(`document.body.innerText.includes('Lounge temporarily unavailable')`),
      true,
      'Unavailable lounge detail should show unavailable banner',
    );

    // 7. Unknown lounge slug must return HTTP 404
    const unknownRes = await fetch(`http://127.0.0.1:${PORT}/services/lounges/does-not-exist`);
    assert.equal(unknownRes.status, 404, `Unknown lounge slug must return HTTP 404, got ${unknownRes.status}`);

    // 8. Arabic / RTL on /ar/services/lounges and /ar/services/lounges/pearl-lounge
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/services/lounges` });
    assert.equal(
      await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('صالات مطار زايد الدولي')`),
      true,
      'Arabic lounge discovery page must render RTL and Arabic heading',
    );
    const arRobots = await cdp.eval(`document.querySelector('meta[name="robots"]')?.getAttribute('content') || ''`);
    assert.equal(arRobots, 'noindex, nofollow', 'Arabic lounge page must be noindex, nofollow');

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/services/lounges/pearl-lounge` });
    assert.equal(
      await waitForCondition(`document.documentElement.dir === 'rtl' && document.querySelector('h1')?.textContent?.includes('صالة اللؤلؤة')`),
      true,
      'Arabic lounge detail page must render RTL and Arabic lounge title',
    );

    // 9. Mobile 390px layout overflow checks (EN discovery, EN detail, AR RTL discovery)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });

    for (const path of ['/services/lounges', '/services/lounges/pearl-lounge', '/ar/services/lounges']) {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}${path}` });
      assert.equal(
        await waitForCondition(`Boolean(document.querySelector('h1'))`),
        true,
        `Mobile page ${path} should render h1`,
      );
      await new Promise((r) => setTimeout(r, 350));
      const overflow = await cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
      assert.ok(overflow <= 2, `Mobile ${path} should not overflow horizontally, got ${overflow}px`);
    }

    console.log('ALL LOUNGE DISCOVERY BROWSER CHECKS PASSED (FE-005: EN/AR, RTL, filters, empty/unavailable states, gallery, HTTP 404, noindex, mobile 390px)');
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
