import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const MOCK_PORT = 3119;
const LIVE_PORT = 3120;
const CDP_PORT = 9240;

const BROWSER_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

function findBrowser() {
  const configuredPath = process.env.CHROME_PATH?.trim();
  if (configuredPath) {
    assert.ok(
      existsSync(configuredPath),
      `Configured CHROME_PATH does not exist: ${configuredPath}`,
    );
    return configuredPath;
  }

  const detected = BROWSER_CANDIDATES.find((candidate) => existsSync(candidate));
  assert.ok(
    detected,
    'No Chromium/Chrome/Edge browser binary found. Set CHROME_PATH or install Chromium/Chrome before running this suite.',
  );
  return detected;
}

function assertStorefrontBuildPresent() {
  assert.ok(
    existsSync(nextBin),
    `Missing Next.js binary at ${nextBin}. Run npm ci or npm install first.`,
  );
  const buildIdPath = join(storefrontDir, '.next', 'BUILD_ID');
  assert.ok(
    existsSync(buildIdPath),
    `Missing storefront production build output at ${buildIdPath}. Run "npm run build -w @airport/storefront" first.`,
  );
}

async function waitForUrl(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 503) return res;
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

async function navigate(cdp, url) {
  await cdp.send('Page.navigate', { url });
  for (let i = 0; i < 40; i += 1) {
    const ready = await cdp.eval('document.readyState');
    if (ready === 'complete') break;
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 750));
}

async function main() {
  assertStorefrontBuildPresent();
  const browserBin = findBrowser();
  const profileDir = mkdtempSync(join(tmpdir(), 'airport-fe014-cdp-'));

  const mockServer = spawn(
    process.execPath,
    [nextBin, 'start', '-p', String(MOCK_PORT), '-H', '127.0.0.1'],
    {
      cwd: storefrontDir,
      env: { ...process.env, CATALOG_ADAPTER_MODE: 'mock' },
      stdio: 'ignore',
    },
  );

  const liveServer = spawn(
    process.execPath,
    [nextBin, 'start', '-p', String(LIVE_PORT), '-H', '127.0.0.1'],
    {
      cwd: storefrontDir,
      env: { ...process.env, CATALOG_ADAPTER_MODE: 'live' },
      stdio: 'ignore',
    },
  );

  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${MOCK_PORT}/shopping`, 30000);
    await waitForUrl(`http://127.0.0.1:${LIVE_PORT}/shopping`, 30000);

    // 1. Verify unknown product slugs return HTTP 404 in EN and AR (mock mode)
    const unknownEn = await fetch(`http://127.0.0.1:${MOCK_PORT}/shopping/product/unknown-fe014-slug`);
    assert.equal(unknownEn.status, 404, 'Unknown EN product slug must return HTTP 404');

    const unknownAr = await fetch(`http://127.0.0.1:${MOCK_PORT}/ar/shopping/product/unknown-fe014-slug`);
    assert.equal(unknownAr.status, 404, 'Unknown AR product slug must return HTTP 404');

    // 2. Verify live mode fail-closed headers on /shopping and PDP
    const liveShoppingRes = await fetch(`http://127.0.0.1:${LIVE_PORT}/shopping`);
    assert.equal(liveShoppingRes.status, 200);
    const liveShoppingHtml = await liveShoppingRes.text();
    assert.ok(
      liveShoppingHtml.includes('noindex'),
      'Live mode fail-closed /shopping must remain noindex',
    );

    const livePdpRes = await fetch(`http://127.0.0.1:${LIVE_PORT}/shopping/product/montblanc-star-oud`);
    const livePdpHtml = await livePdpRes.text();
    assert.ok(
      livePdpHtml.includes('noindex'),
      'Live mode fail-closed PDP must remain noindex',
    );

    browser = spawn(
      browserBin,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        `--user-data-dir=${profileDir}`,
        `--remote-debugging-port=${CDP_PORT}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // 3. Mock mode EN /shopping: search, category filter, noindex, LTR
    await navigate(cdp, `http://127.0.0.1:${MOCK_PORT}/shopping`);
    const mockEn = await cdp.eval(`(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      cards: document.querySelectorAll('a[href*="/shopping/product/"]').length,
    }))()`);
    assert.equal(mockEn.dir, 'ltr');
    assert.equal(mockEn.lang, 'en');
    assert.ok(mockEn.robots.includes('noindex'), `Expected noindex, got ${mockEn.robots}`);
    assert.ok(mockEn.cards > 0, 'Mock /shopping must render product cards');

    // 4. Mock mode AR /ar/shopping: RTL + lang="ar"
    await navigate(cdp, `http://127.0.0.1:${MOCK_PORT}/ar/shopping`);
    const mockAr = await cdp.eval(`(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      cards: document.querySelectorAll('a[href*="/shopping/product/"]').length,
    }))()`);
    assert.equal(mockAr.dir, 'rtl');
    assert.equal(mockAr.lang, 'ar');
    assert.ok(mockAr.cards > 0, 'Mock /ar/shopping must render product cards');

    // 5. Mock mode PDP
    await navigate(cdp, `http://127.0.0.1:${MOCK_PORT}/shopping/product/montblanc-star-oud`);
    const mockPdp = await cdp.eval(`(() => ({
      h1: document.querySelector('h1')?.textContent?.trim() || '',
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
    }))()`);
    assert.ok(mockPdp.h1.length > 0, 'Mock PDP must render product heading');
    assert.ok(mockPdp.robots.includes('noindex'), 'Mock PDP must remain noindex');

    // 6. Live mode /shopping (EN) fails closed with zero fake product cards
    await navigate(cdp, `http://127.0.0.1:${LIVE_PORT}/shopping`);
    const liveEn = await cdp.eval(`(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      cards: document.querySelectorAll('a[href*="/shopping/product/"]').length,
      text: document.body.innerText,
    }))()`);
    assert.equal(liveEn.dir, 'ltr');
    assert.equal(liveEn.lang, 'en');
    assert.ok(liveEn.robots.includes('noindex'));
    assert.equal(liveEn.cards, 0, 'Live mode without verified schema must render zero fake product cards');
    assert.ok(
      /unavailable|pending|schema/i.test(liveEn.text),
      'Live mode /shopping must render a clear unavailable/fail-closed message',
    );

    // 7. Live mode /ar/shopping (AR) fails closed in RTL
    await navigate(cdp, `http://127.0.0.1:${LIVE_PORT}/ar/shopping`);
    const liveAr = await cdp.eval(`(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      cards: document.querySelectorAll('a[href*="/shopping/product/"]').length,
    }))()`);
    assert.equal(liveAr.dir, 'rtl');
    assert.equal(liveAr.lang, 'ar');
    assert.equal(liveAr.cards, 0, 'Live AR /shopping without verified schema must render zero fake product cards');

    console.log('FE-014 live catalog adapter browser regression passed.');
  } finally {
    if (cdp) cdp.close();
    if (browser) browser.kill();
    mockServer.kill();
    liveServer.kill();
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // Ignore transient Windows file lock during Edge/Chrome shutdown
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
