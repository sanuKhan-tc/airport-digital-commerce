import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3116;
const CDP_PORT = 9238;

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

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-quality-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/checkout`);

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
        `http://127.0.0.1:${PORT}/checkout`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/checkout` });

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

    // 1. Checkout keyboard focus management: validation alert -> Step 2 heading -> ArrowDown radio -> Step 3 heading
    await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('[data-testid="checkout-recovery-banner"]'))`);
    await new Promise((r) => setTimeout(r, 700));
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Continue to collection preferences'))?.click()`);
    await waitForCondition(`document.activeElement?.getAttribute('data-testid') === 'checkout-validation-error'`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Remove unavailable'))?.click()`);
    await waitForCondition(`!document.querySelector('[data-testid="checkout-recovery-banner"]')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Continue to collection preferences'))?.click()`);
    await waitForCondition(`document.activeElement?.id === 'checkout-step2-heading'`);

    // Roving tabIndex: only one radio participates in Tab order before and after ArrowDown
    const initialRoving = await cdp.eval(`(() => ({
      firstTab: document.querySelector('[data-pickup-option="terminal_a_arrivals"]')?.tabIndex,
      secondTab: document.querySelector('[data-pickup-option="terminal_a_departures"]')?.tabIndex
    }))()`);
    assert.equal(initialRoving.firstTab, 0, 'First radio should be the single initial tab stop');
    assert.equal(initialRoving.secondTab, -1, 'Unselected second radio must be tabIndex=-1');

    // Keyboard ArrowDown switches radio option, roving tabIndex, and moves focus
    await cdp.eval(`(() => {
      const first = document.querySelector('[data-pickup-option="terminal_a_arrivals"]');
      first.focus();
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    })()`);
    await waitForCondition(`document.activeElement?.getAttribute('data-pickup-option') === 'terminal_a_departures' && document.activeElement?.getAttribute('aria-checked') === 'true' && document.querySelector('[data-pickup-option="terminal_a_departures"]')?.tabIndex === 0 && document.querySelector('[data-pickup-option="terminal_a_arrivals"]')?.tabIndex === -1`);

    await cdp.eval(`document.querySelector('input[type="checkbox"]')?.click()`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Complete mock preview'))?.click()`);
    await waitForCondition(`document.activeElement?.id === 'checkout-confirm-heading'`);

    // 2. Shuttle selection summary focus management
    await cdp.eval(`window.next.router.push('/services/shuttle/auh-abu-dhabi-city')`);
    await waitForCondition(`window.location.pathname === '/services/shuttle/auh-abu-dhabi-city' && Boolean(document.querySelector('#shuttle-selection-preview'))`);
    await new Promise((r) => setTimeout(r, 400));
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('Preview indicative summary'))?.click()`);
    await waitForCondition(`document.activeElement?.id === 'shuttle-summary-heading'`);

    // 3. EN -> AR locale switching re-localizes user-added cart item badges & focuses empty container on clear
    await cdp.eval(`window.next.router.push('/shopping/product/montblanc-star-oud')`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="pdp-add-preview-cart"]'))`);
    await cdp.eval(`document.querySelector('[data-testid="pdp-add-preview-cart"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="pdp-cart-feedback"]'))`);
    await cdp.eval(`window.next.router.push('/cart', '/cart', { locale: 'ar' })`);
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('منتج سوق حرة') && document.body.innerText.includes('متوفر في المعاينة')`);

    // Clear cart focuses empty container
    await cdp.eval(`Array.from(document.querySelectorAll('[data-testid="mixed-cart-summary"] button')).find((b) => b.textContent.includes('تفريغ معاينة السلة'))?.click()`);
    await waitForCondition(`document.activeElement?.getAttribute('data-testid') === 'mixed-cart-empty'`);

    // 4. Mobile 390px overflow + noindex + zero storage sweep across core commerce routes
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    const routes = [
      '/shopping',
      '/shopping/product/montblanc-star-oud',
      '/services/shuttle/auh-abu-dhabi-city',
      '/services/lounges/pearl-lounge',
      '/cart',
      '/ar/cart',
      '/checkout',
      '/ar/checkout',
    ];
    for (const route of routes) {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}${route}` });
      await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('meta[name="robots"]'))`);
      await new Promise((r) => setTimeout(r, 250));
      const metrics = await cdp.eval(`(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
        ls: window.localStorage.length,
        ss: window.sessionStorage.length
      }))()`);
      assert.ok(metrics.overflow <= 2, `Route ${route} overflowed 390px mobile by ${metrics.overflow}px`);
      assert.equal(metrics.robots, 'noindex, nofollow', `Route ${route} must remain noindex, nofollow`);
      assert.equal(metrics.ls, 0, `Route ${route} must not write localStorage`);
      assert.equal(metrics.ss, 0, `Route ${route} must not write sessionStorage`);
    }

    console.log('FE-012 COMMERCE QUALITY BROWSER AUDIT PASSED (checkout/shuttle/cart focus management, ArrowDown radio, EN->AR badge re-localization, 8-route 390px mobile + noindex + zero-storage sweep)');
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
