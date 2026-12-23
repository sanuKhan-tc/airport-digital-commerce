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
  assertStorefrontBuildPresent();
  const browserPath = findBrowser();

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-shuttle-cdp-'));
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

    const waitForCondition = async (expr, timeoutMs = 10000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        try {
          const val = await cdp.eval(expr);
          if (val) return val;
        } catch {
          // retry during navigation
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error(`Timed out waiting for condition: ${expr}`);
    };

    // 1. Homepage Airport Express CTA navigates to /services/shuttle
    await waitForCondition(`Boolean(document.querySelector('a[href="/services/shuttle"]'))`);
    await cdp.eval(`document.querySelector('a[href="/services/shuttle"]')?.click()`);
    await waitForCondition(`window.location.pathname === '/services/shuttle' && document.querySelectorAll('.shuttle-card').length === 6`);

    const listState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      count: document.querySelectorAll('.shuttle-card').length
    }))()`);
    assert.equal(listState.robots, 'noindex, nofollow');
    assert.equal(listState.count, 6);

    // 2. Region filter (Dubai -> 2 routes)
    await new Promise((r) => setTimeout(r, 400));
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pill')).find((b) => b.textContent.includes('Dubai'))?.click()`);
    await waitForCondition(`window.location.search.includes('region=dubai') && document.querySelectorAll('.shuttle-card').length === 2`);

    // 3. Route detail page (/services/shuttle/auh-dubai-ibn-battuta)
    await cdp.eval(`document.querySelector('a[href="/services/shuttle/auh-dubai-ibn-battuta"]')?.click()`);
    await waitForCondition(`window.location.pathname === '/services/shuttle/auh-dubai-ibn-battuta' && Boolean(document.querySelector('.shuttle-table'))`);
    const detailState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      rows: document.querySelectorAll('.shuttle-table tbody tr').length,
      hasDisclaimer: document.body.innerText.includes('Synthetic mock schedule')
    }))()`);
    assert.equal(detailState.robots, 'noindex, nofollow');
    assert.ok(detailState.rows >= 3);
    assert.equal(detailState.hasDisclaimer, true);

    // 4. Unknown shuttle slug returns HTTP 404
    const missingRes = await fetch(`http://127.0.0.1:${PORT}/services/shuttle/does-not-exist`);
    assert.equal(missingRes.status, 404);

    // 5. Arabic / RTL on /ar/services/shuttle and detail page
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/services/shuttle` });
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('حافلة المطار إكسبريس')`);

    // 6. Mobile 390px layout check (no horizontal overflow)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/shuttle` });
    await waitForCondition(`document.querySelectorAll('.shuttle-card').length === 6`);
    const overflow = await cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
    assert.ok(overflow <= 2, `Mobile /services/shuttle overflowed horizontally by ${overflow}px`);

    console.log('FE-004 SHUTTLE BROWSER REGRESSION CHECKS PASSED (homepage CTA -> /services/shuttle, Dubai filter, route detail, HTTP 404, AR/RTL, 390px mobile)');
  } finally {
    cdp?.close();
    if (browser && !browser.killed) browser.kill();
    if (server && !server.killed) server.kill();
    try {
      rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup race on Windows
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
