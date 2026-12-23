import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3113;
const CDP_PORT = 9235;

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

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-mixed-cart-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/cart`);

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
        `http://127.0.0.1:${PORT}/cart`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/cart` });

    const waitForCondition = async (expr, timeoutMs = 15000) => {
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
      let debugInfo = '';
      try {
        debugInfo = await cdp.eval(`window.location.href + ' | ' + document.title`);
      } catch {
        debugInfo = 'unavailable';
      }
      throw new Error(`Timed out waiting for condition: ${expr} (${debugInfo})`);
    };

    // 1. Initial load: noindex, zero browser storage, product/shuttle/lounge items, subtotal 460 AED
    await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('[data-testid="mixed-cart-summary"]'))`);
    await new Promise((r) => setTimeout(r, 800));
    const initial = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      hasProduct: Boolean(document.querySelector('[data-cart-item-kind="product"]')),
      hasShuttle: Boolean(document.querySelector('[data-cart-item-kind="shuttle"]')),
      hasLounge: Boolean(document.querySelector('[data-cart-item-kind="lounge"]')),
      hasBlockedAlert: Boolean(document.querySelector('[data-testid="mixed-cart-blocked-alert"]')),
      subtotal: document.querySelector('[data-testid="mixed-cart-subtotal"]')?.textContent || '',
      localStorageLen: window.localStorage.length,
      sessionStorageLen: window.sessionStorage.length
    }))()`);
    assert.equal(initial.robots, 'noindex, nofollow');
    assert.equal(initial.hasProduct, true);
    assert.equal(initial.hasShuttle, true);
    assert.equal(initial.hasLounge, true);
    assert.equal(initial.hasBlockedAlert, true);
    assert.ok(initial.subtotal.includes('460'), `Expected subtotal 460, got ${initial.subtotal}`);
    assert.equal(initial.localStorageLen, 0);
    assert.equal(initial.sessionStorageLen, 0);

    // 2. Increase Montblanc quantity 1 -> 2 => subtotal updates to 880
    await cdp.eval(`document.querySelector('[data-cart-item-id="cart-prod-montblanc"] button[aria-label^="Increase"]')?.click()`);
    await waitForCondition(`document.querySelector('[data-testid="mixed-cart-subtotal"]')?.textContent.includes('880')`);

    // 3. Remove unavailable & expired items in one click
    await cdp.eval(`Array.from(document.querySelectorAll('[data-testid="mixed-cart-blocked-alert"] button')).find((b) => b.textContent.includes('Remove unavailable'))?.click()`);
    await waitForCondition(`!document.querySelector('[data-testid="mixed-cart-blocked-alert"]') && document.querySelectorAll('[data-cart-item-id]').length === 2`);

    // 4. Single-airport isolation: switch to AAN resets cart to empty; restore returns AUH sample
    await cdp.eval(`document.querySelector('[data-airport-switch="AAN"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="mixed-cart-empty"]')) && document.body.innerText.includes('AAN')`);
    await cdp.eval(`Array.from(document.querySelectorAll('[data-testid="mixed-cart-empty"] button')).find((b) => b.textContent.includes('Restore sample AUH'))?.click()`);
    await waitForCondition(`document.querySelectorAll('[data-cart-item-id]').length === 4`);

    // 5. Timeout simulation & Retry recovery
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/cart?previewSim=timeout` });
    await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('[data-testid="mixed-cart-summary"]'))`);
    await new Promise((r) => setTimeout(r, 800));
    await cdp.eval(`Array.from(document.querySelectorAll('[data-testid="mixed-cart-summary"] button')).find((b) => b.textContent.includes('Reset sample preview'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="mixed-cart-error"]')) && document.body.innerText.includes('timed out')`);
    await cdp.eval(`Array.from(document.querySelectorAll('[data-testid="mixed-cart-error"] button')).find((b) => b.textContent.includes('Retry preview'))?.click()`);
    await waitForCondition(`!document.querySelector('[data-testid="mixed-cart-error"]') && document.querySelectorAll('[data-cart-item-id]').length === 4`);

    // 6. Arabic / RTL on /ar/cart
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/cart` });
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('معاينة السلة المختلطة')`);

    // 7. Mobile 390px viewport overflow check + zero storage
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/cart` });
    await waitForCondition(`Boolean(document.querySelector('[data-testid="mixed-cart-summary"]'))`);
    const mobileState = await cdp.eval(`(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      localStorageLen: window.localStorage.length,
      sessionStorageLen: window.sessionStorage.length
    }))()`);
    assert.ok(mobileState.overflow <= 2, `Mobile /cart overflowed horizontally by ${mobileState.overflow}px`);
    assert.equal(mobileState.localStorageLen, 0);
    assert.equal(mobileState.sessionStorageLen, 0);

    console.log('FE-008 MIXED CART PREVIEW BROWSER CHECKS PASSED (product+shuttle+lounge, qty update, blocked cleanup, airport isolation, timeout+retry, AR/RTL, 390px mobile)');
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
