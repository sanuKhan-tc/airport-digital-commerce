import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3115;
const CDP_PORT = 9237;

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

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-journey-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/shopping/product/montblanc-star-oud`);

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
        `http://127.0.0.1:${PORT}/shopping/product/montblanc-star-oud`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/shopping/product/montblanc-star-oud`,
    });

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

    // 1. Product Detail -> Add to preview cart -> client-side link to /cart
    await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('[data-testid="pdp-add-preview-cart"]'))`);
    await new Promise((r) => setTimeout(r, 800));
    const productPrice = Number(
      (await cdp.eval(`document.querySelector('strong.inline-flex')?.textContent || ''`)).replace(/[^0-9]/g, ''),
    );
    assert.ok(productPrice > 0, `Expected positive PDP price, got ${productPrice}`);
    await cdp.eval(`document.querySelector('[data-testid="pdp-add-preview-cart"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="pdp-cart-feedback"]'))`);
    await cdp.eval(`document.querySelector('[data-testid="pdp-view-preview-cart"]')?.click()`);
    await waitForCondition(`window.location.pathname === '/cart' && document.querySelectorAll('[data-cart-item-id]').length === 1 && Boolean(document.querySelector('[data-cart-item-kind="product"]'))`);

    // 2. Client-side navigate to Shuttle route detail -> add outbound twice (combines qty 2), then add return direction (distinct line!)
    await cdp.eval(`window.next.router.push('/services/shuttle/auh-abu-dhabi-city')`);
    await waitForCondition(`window.location.pathname === '/services/shuttle/auh-abu-dhabi-city' && Boolean(document.querySelector('#shuttle-selection-preview'))`);
    await new Promise((r) => setTimeout(r, 400));
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('Preview indicative summary'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="shuttle-add-preview-cart"]'))`);
    await cdp.eval(`document.querySelector('[data-testid="shuttle-add-preview-cart"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="shuttle-cart-feedback"]'))`);
    // Identical outbound selection added again -> must combine into qty 2 on the same shuttle line
    await cdp.eval(`document.querySelector('[data-testid="shuttle-add-preview-cart"]')?.click()`);

    // Switch direction to To Terminal A on the SAME route -> must create a second distinct shuttle line
    await cdp.eval(`document.querySelector('[data-direction-option="to_airport"]')?.click()`);
    await waitForCondition(`document.querySelector('[data-direction-option="to_airport"]')?.getAttribute('aria-pressed') === 'true' && document.body.innerText.includes('Return Bay')`);
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('Preview indicative summary'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="shuttle-add-preview-cart"]')) && document.querySelector('[data-testid="shuttle-indicative-summary"]').textContent.includes('To Terminal A')`);
    await cdp.eval(`document.querySelector('[data-testid="shuttle-add-preview-cart"]')?.click()`);

    // 3. Client-side navigate to Lounge detail -> add standard-3h, then extended-6h (distinct option), then next day standard-3h (distinct date)
    await cdp.eval(`window.next.router.push('/services/lounges/pearl-lounge')`);
    await waitForCondition(`window.location.pathname === '/services/lounges/pearl-lounge' && Boolean(document.querySelector('[data-testid="lounge-add-preview-cart"]'))`);
    const loungePrice1 = Number(
      (await cdp.eval(`document.querySelector('[data-testid="indicative-total"]')?.textContent || ''`)).replace(/[^0-9]/g, ''),
    );
    await cdp.eval(`document.querySelector('[data-testid="lounge-add-preview-cart"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="lounge-cart-feedback"]'))`);

    // Select second distinct lounge option (extended-6h) on the SAME lounge & date
    await cdp.eval(`document.querySelector('[data-testid="lounge-visit-option"][data-option-code="extended-6h"]')?.click()`);
    await waitForCondition(`document.querySelector('[data-testid="lounge-visit-option"][data-option-code="extended-6h"]')?.getAttribute('aria-checked') === 'true'`);
    const loungePrice2 = Number(
      (await cdp.eval(`document.querySelector('[data-testid="indicative-total"]')?.textContent || ''`)).replace(/[^0-9]/g, ''),
    );
    assert.notEqual(loungePrice1, loungePrice2, 'Distinct lounge options should have distinct indicative prices');
    await cdp.eval(`document.querySelector('[data-testid="lounge-add-preview-cart"]')?.click()`);

    // Change visit date (+1 day) and select standard-3h on the SAME lounge -> third distinct lounge line
    await cdp.eval(`(() => {
      const input = document.querySelector('input[type="date"]');
      const d = new Date(input.value + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + 1);
      const nextDate = d.toISOString().slice(0, 10);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, nextDate);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await new Promise((r) => setTimeout(r, 400));
    await waitForCondition(`Boolean(document.querySelector('[data-testid="lounge-visit-option"][data-option-code="standard-3h"]'))`);
    await cdp.eval(`document.querySelector('[data-testid="lounge-visit-option"][data-option-code="standard-3h"]')?.click()`);
    await waitForCondition(`document.querySelector('[data-testid="lounge-visit-option"][data-option-code="standard-3h"]')?.getAttribute('aria-checked') === 'true'`);
    await cdp.eval(`document.querySelector('[data-testid="lounge-add-preview-cart"]')?.click()`);
    await cdp.eval(`document.querySelector('[data-testid="lounge-view-preview-cart"]')?.click()`);

    // 4. Verify 6 distinct lines (1 product + 2 shuttle directions + 3 lounge option/date combos) and EXACT indicative total
    const expectedTotal = productPrice + 40 + 20 + loungePrice1 + loungePrice2 + loungePrice1;
    await waitForCondition(`window.location.pathname === '/cart' && document.querySelectorAll('[data-cart-item-id]').length === 6`);
    const cartState = await cdp.eval(`(() => {
      const shuttles = Array.from(document.querySelectorAll('[data-cart-item-kind="shuttle"]'));
      const lounges = Array.from(document.querySelectorAll('[data-cart-item-kind="lounge"]'));
      const outboundQty = shuttles
        .find((el) => el.getAttribute('data-cart-item-id')?.includes(':from_airport:'))
        ?.querySelector('input[type="number"]')?.value;
      const inboundQty = shuttles
        .find((el) => el.getAttribute('data-cart-item-id')?.includes(':to_airport:'))
        ?.querySelector('input[type="number"]')?.value;
      const subtotalRaw = document.querySelector('[data-testid="mixed-cart-subtotal"]')?.textContent || '';
      return {
        productCount: document.querySelectorAll('[data-cart-item-kind="product"]').length,
        shuttleCount: shuttles.length,
        loungeCount: lounges.length,
        outboundQty,
        inboundQty,
        subtotalNumeric: Number(subtotalRaw.replace(/[^0-9]/g, '')),
        hasMemoryNotice: Boolean(document.querySelector('[data-testid="cart-memory-notice"]')),
        localStorageLen: window.localStorage.length,
        sessionStorageLen: window.sessionStorage.length
      };
    })()`);
    assert.equal(cartState.productCount, 1);
    assert.equal(cartState.shuttleCount, 2, 'Distinct shuttle directions on same route must be separate cart lines');
    assert.equal(cartState.loungeCount, 3, 'Distinct lounge options and dates on same lounge must be separate cart lines');
    assert.equal(cartState.outboundQty, '2', 'Identical shuttle selection must combine quantities');
    assert.equal(cartState.inboundQty, '1', 'Distinct return shuttle selection must remain separate');
    assert.equal(cartState.subtotalNumeric, expectedTotal, `Expected exact indicative subtotal ${expectedTotal}, got ${cartState.subtotalNumeric}`);
    assert.equal(cartState.hasMemoryNotice, true);
    assert.equal(cartState.localStorageLen, 0);
    assert.equal(cartState.sessionStorageLen, 0);

    // 5. Simulate expired selection in /cart -> proceed to /checkout -> recover expired hold -> mock confirmation
    await cdp.eval(`document.querySelector('[data-testid="cart-simulate-expired"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="mixed-cart-blocked-alert"]'))`);
    await cdp.eval(`document.querySelector('[data-testid="cart-proceed-checkout"]')?.click()`);
    await waitForCondition(`window.location.pathname === '/checkout' && Boolean(document.querySelector('[data-testid="checkout-recovery-banner"]'))`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Revalidate expired hold'))?.click()`);
    await waitForCondition(`!document.querySelector('[data-testid="checkout-recovery-banner"]')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Continue to collection preferences'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-pickup-option="terminal_a_arrivals"]'))`);
    await cdp.eval(`document.querySelector('[data-pickup-option="terminal_a_arrivals"]')?.click()`);
    await cdp.eval(`document.querySelector('input[type="checkbox"]')?.click()`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Complete mock preview'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="checkout-mock-confirmation"]'))`);

    // 6. Airport switching clears in-memory cart and /checkout shows explicit empty cart state
    await cdp.eval(`window.next.router.push('/cart')`);
    await waitForCondition(`window.location.pathname === '/cart' && Boolean(document.querySelector('[data-airport-switch="AAN"]'))`);
    await cdp.eval(`document.querySelector('[data-airport-switch="AAN"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="mixed-cart-empty"]'))`);
    await cdp.eval(`window.next.router.push('/checkout')`);
    await waitForCondition(`window.location.pathname === '/checkout' && Boolean(document.querySelector('[data-testid="checkout-empty-cart"]'))`);

    // 7. Full page refresh resets in-memory state cleanly with zero browser storage
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/cart` });
    await waitForCondition(`document.readyState === 'complete' && document.querySelectorAll('[data-cart-item-id]').length === 4`);
    const postReload = await cdp.eval(`({ ls: window.localStorage.length, ss: window.sessionStorage.length })`);
    assert.equal(postReload.ls, 0);
    assert.equal(postReload.ss, 0);

    // 8. Arabic / RTL + 390px mobile zero horizontal overflow
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/cart` });
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && Boolean(document.querySelector('[data-testid="cart-proceed-checkout"]'))`);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    const overflow = await cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
    assert.ok(overflow <= 2, `Mobile /ar/cart overflowed horizontally by ${overflow}px`);

    console.log('FE-011 CONNECTED COMMERCE JOURNEY E2E PASSED (PDP+Shuttle+Lounge -> Cart -> Expired recovery -> Checkout -> Mock Confirmation, airport switch empty state, reload reset, AR/RTL, 390px mobile)');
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
