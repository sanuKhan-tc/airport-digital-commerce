import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const MOCK_PORT = 3117;
const LIVE_PORT = 3118;
const CDP_PORT = 9239;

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

  const mockServer = spawn(process.execPath, [nextBin, 'start', '-p', String(MOCK_PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const liveServer = spawn(process.execPath, [nextBin, 'start', '-p', String(LIVE_PORT)], {
    cwd: storefrontDir,
    env: {
      ...process.env,
      CATALOG_ADAPTER_MODE: 'live',
      SHUTTLE_ADAPTER_MODE: 'live',
      LOUNGE_ADAPTER_MODE: 'live',
      MIXED_CART_ADAPTER_MODE: 'live',
      CHECKOUT_PREVIEW_ADAPTER_MODE: 'live',
      ACCOUNT_ADAPTER_MODE: 'live',
    },
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-fe013-cdp-'));
  let browser;
  let cdp;

  try {
    // 1. Verify /api/storefront/integration-status contract & private no-store headers
    const statusRes = await waitForUrl(`http://127.0.0.1:${MOCK_PORT}/api/storefront/integration-status`);
    const statusCc = statusRes.headers.get('cache-control') || '';
    const statusRobots = statusRes.headers.get('x-robots-tag') || '';
    assert.ok(statusCc.includes('private') && statusCc.includes('no-store'));
    assert.equal(statusRobots, 'noindex, nofollow');
    const statusJson = await statusRes.json();
    assert.equal(statusJson.allLiveContractsDisabled, true);
    assert.equal(statusJson.contracts.length, 5);

    const postRes = await fetch(`http://127.0.0.1:${MOCK_PORT}/api/storefront/integration-status`, {
      method: 'POST',
    });
    assert.equal(postRes.status, 405);

    // 2. Verify live-mode fail-closed headers and UI across protected/catalog routes
    await waitForUrl(`http://127.0.0.1:${LIVE_PORT}/api/storefront/integration-status`);
    const liveStatusRes = await fetch(`http://127.0.0.1:${LIVE_PORT}/api/storefront/integration-status`);
    const liveStatusJson = await liveStatusRes.json();
    assert.equal(liveStatusJson.activeModes.catalog, 'live');
    assert.equal(liveStatusJson.activeModes.cart, 'live');
    assert.equal(liveStatusJson.activeModes.checkout, 'live');
    assert.equal(liveStatusJson.activeModes.account, 'live');

    for (const protectedRoute of ['/cart', '/checkout', '/account']) {
      const r = await fetch(`http://127.0.0.1:${LIVE_PORT}${protectedRoute}`);
      const cc = r.headers.get('cache-control') || '';
      assert.ok(
        cc.includes('private') && cc.includes('no-store'),
        `Live ${protectedRoute} must return private, no-store, got "${cc}"`,
      );
    }

    // 3. Browser verification: live mode renders fail-closed noindex error/pending states with zero fake success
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
        `http://127.0.0.1:${LIVE_PORT}/cart`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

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
      throw new Error(`Timed out waiting for condition: ${expr}`);
    };

    for (const liveRoute of ['/cart', '/checkout', '/shopping', '/account']) {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${LIVE_PORT}${liveRoute}` });
      await waitForCondition(`document.readyState === 'complete' && Boolean(document.querySelector('meta[name="robots"]'))`);
      const state = await cdp.eval(`(() => ({
        robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
        hasConfirmation: Boolean(document.querySelector('[data-testid="checkout-mock-confirmation"]')),
        ls: window.localStorage.length,
        ss: window.sessionStorage.length
      }))()`);
      assert.equal(state.robots, 'noindex, nofollow', `Live fail-closed ${liveRoute} must stay noindex`);
      assert.equal(state.hasConfirmation, false, `Live fail-closed ${liveRoute} must never show fake confirmation`);
      assert.equal(state.ls, 0);
      assert.equal(state.ss, 0);
    }

    console.log('FE-013 INTEGRATION FOUNDATION BROWSER CHECKS PASSED (readiness API, private no-store, live fail-closed across /cart /checkout /shopping /account, zero fake success)');
  } finally {
    cdp?.close();
    if (browser && !browser.killed) browser.kill();
    if (mockServer && !mockServer.killed) mockServer.kill();
    if (liveServer && !liveServer.killed) liveServer.kill();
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
