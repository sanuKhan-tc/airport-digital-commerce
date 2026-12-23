import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3114;
const CDP_PORT = 9236;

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

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-checkout-cdp-'));
  let browser;
  let cdp;

  try {
    const probeRes = await waitForUrl(`http://127.0.0.1:${PORT}/checkout`);
    const cacheControl = probeRes.headers.get('cache-control') || '';
    assert.ok(
      cacheControl.includes('private') && cacheControl.includes('no-store'),
      `Expected Cache-Control private, no-store on /checkout, got "${cacheControl}"`,
    );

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

    // 1. Initial load: noindex, zero storage, Step 1 with recovery banner & 460 AED
    await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('[data-testid="checkout-recovery-banner"]'))`);
    await new Promise((r) => setTimeout(r, 800));
    const initial = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      total: document.querySelector('[data-testid="checkout-total"]')?.textContent || '',
      localStorageLen: window.localStorage.length,
      sessionStorageLen: window.sessionStorage.length
    }))()`);
    assert.equal(initial.robots, 'noindex, nofollow');
    assert.ok(initial.total.includes('460'));
    assert.equal(initial.localStorageLen, 0);
    assert.equal(initial.sessionStorageLen, 0);

    // 2. Attempting to continue while blocked items exist triggers validation alert
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Continue to collection preferences'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="checkout-validation-error"]'))`);

    // 3. Revalidate expired hold -> total updates to 980 AED, then remove unavailable item
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Revalidate expired hold'))?.click()`);
    await waitForCondition(`document.querySelector('[data-testid="checkout-total"]')?.textContent.includes('980')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Remove unavailable'))?.click()`);
    await waitForCondition(`!document.querySelector('[data-testid="checkout-recovery-banner"]')`);

    // 4. Advance to Step 2 and verify validation before completing mock confirmation
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Continue to collection preferences'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-pickup-option="terminal_a_arrivals"]'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Complete mock preview'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="checkout-validation-error"]'))`);

    await cdp.eval(`document.querySelector('[data-pickup-option="terminal_a_arrivals"]')?.click()`);
    await cdp.eval(`document.querySelector('input[type="checkbox"]')?.click()`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Complete mock preview'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="checkout-mock-confirmation"]'))`);
    const ref = await cdp.eval(`document.querySelector('[data-testid="checkout-mock-reference"]')?.textContent || ''`);
    assert.equal(ref.trim(), 'PREVIEW-AUH-0980');

    // 5. Arabic / RTL on /ar/checkout
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/checkout` });
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('معاينة إتمام الطلب')`);

    // 6. Mobile 390px viewport overflow check + zero storage
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/checkout` });
    await waitForCondition(`Boolean(document.querySelector('[data-testid="checkout-summary"]'))`);
    const mobileState = await cdp.eval(`(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      localStorageLen: window.localStorage.length,
      sessionStorageLen: window.sessionStorage.length
    }))()`);
    assert.ok(mobileState.overflow <= 2, `Mobile /checkout overflowed horizontally by ${mobileState.overflow}px`);
    assert.equal(mobileState.localStorageLen, 0);
    assert.equal(mobileState.sessionStorageLen, 0);

    console.log('FE-009 CHECKOUT PREVIEW BROWSER CHECKS PASSED (private no-store, noindex, recovery, validation, mock confirmation PREVIEW-AUH-0980, AR/RTL, 390px mobile)');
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
