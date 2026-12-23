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
const LIVE_PORT = 3114;
const CDP_PORT = 9235;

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
    'No Chromium/Edge browser binary found for account browser tests. Set CHROME_PATH to a valid browser executable.',
  );

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    env: { ...process.env, ACCOUNT_ADAPTER_MODE: 'mock' },
    stdio: 'ignore',
  });
  const liveServer = spawn(process.execPath, [nextBin, 'start', '-p', String(LIVE_PORT)], {
    cwd: storefrontDir,
    env: { ...process.env, ACCOUNT_ADAPTER_MODE: 'live' },
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-account-cdp-'));
  let browser;
  let cdp;

  try {
    const initialHttp = await waitForUrl(`http://127.0.0.1:${PORT}/account`, 20000);
    await waitForUrl(`http://127.0.0.1:${LIVE_PORT}/account/login`, 20000);
    assert.ok(
      (initialHttp.headers.get('cache-control') || '').includes('no-store'),
      'Account routes must send Cache-Control: private, no-store',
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
        `http://127.0.0.1:${PORT}/account`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/account` });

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

    // 1. Profile Overview (/account): noindex, synthetic banner, no passwords/PII/storage
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="account-profile-card"]'))`),
      true,
      'Account overview should render profile card',
    );
    const overviewState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      hasBanner: Boolean(document.querySelector('[data-testid="account-synthetic-banner"]')),
      hasPasswordInput: Boolean(document.querySelector('input[type="password"]')),
      storageKeys: window.localStorage.length + window.sessionStorage.length
    }))()`);
    assert.equal(overviewState.robots, 'noindex, nofollow');
    assert.equal(overviewState.lang, 'en');
    assert.equal(overviewState.dir, 'ltr');
    assert.equal(overviewState.hasBanner, true);
    assert.equal(overviewState.hasPasswordInput, false);
    assert.equal(overviewState.storageKeys, 0, 'Must not write to localStorage or sessionStorage');

    // 2. Login, Register, and Password Recovery previews
    for (const { path, submitTestId, expectedText } of [
      { path: '/account/login', submitTestId: 'login-preview-submit', expectedText: 'Sign-in preview only' },
      { path: '/account/register', submitTestId: 'register-preview-submit', expectedText: 'Registration preview only' },
      { path: '/account/recover', submitTestId: 'recover-preview-submit', expectedText: 'Password recovery preview only' },
    ]) {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}${path}` });
      assert.equal(
        await waitForCondition(`Boolean(document.querySelector('[data-testid="${submitTestId}"]'))`),
        true,
        `${path} should render preview submit button`,
      );
      await new Promise((r) => setTimeout(r, 400));
      const hasPassword = await cdp.eval(`Boolean(document.querySelector('input[type="password"]'))`);
      assert.equal(hasPassword, false, `${path} must not render real password inputs`);

      await cdp.eval(`document.querySelector('[data-testid="${submitTestId}"]')?.click()`);
      assert.equal(
        await waitForCondition(
          `document.querySelector('[data-testid="auth-preview-feedback"]')?.textContent?.includes('${expectedText}')`,
        ),
        true,
        `${path} preview button should render safe preview-only feedback`,
      );
    }

    // 3. Order & Booking History (/account/history): filter pills + empty state
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/account/history` });
    assert.equal(
      await waitForCondition(`document.querySelectorAll('[data-testid="account-history-item"]').length === 4`),
      true,
      'History page should render 4 synthetic records',
    );
    await cdp.eval(`Array.from(document.querySelectorAll('.catalog-pill')).find((b) => b.textContent.includes('Lounge Bookings'))?.click()`);
    assert.equal(
      await waitForCondition(
        `window.location.search.includes('kind=lounge_booking') && document.querySelectorAll('[data-testid="account-history-item"]').length === 1`,
      ),
      true,
      'Lounge Bookings filter should show 1 synthetic record',
    );
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/account/history?q=no-match-xyz` });
    assert.equal(
      await waitForCondition(`document.body.innerText.includes('No matching orders or bookings')`),
      true,
      'Unmatched history search should render empty state',
    );

    // 4. Language Preferences (/account/preferences): switch EN -> AR (RTL) and back to EN
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/account/preferences` });
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="switch-locale-ar"]'))`),
      true,
      'Preferences page should show Arabic switch link',
    );
    await cdp.eval(`document.querySelector('[data-testid="switch-locale-ar"]')?.click()`);
    assert.equal(
      await waitForCondition(
        `window.location.pathname === '/ar/account/preferences' && document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'`,
      ),
      true,
      'Switching to Arabic should update route to /ar/account/preferences with RTL',
    );

    // 5. Arabic RTL overview & history
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/account` });
    assert.equal(
      await waitForCondition(
        `document.documentElement.dir === 'rtl' && document.body.innerText.includes('نظرة عامة على حساب العميل')`,
      ),
      true,
      'Arabic account overview should render RTL heading',
    );

    // 6. Mobile 390px layout overflow checks (EN & AR)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    for (const path of ['/account', '/account/history', '/account/login', '/ar/account/preferences']) {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}${path}` });
      assert.equal(
        await waitForCondition(`Boolean(document.querySelector('h1'))`),
        true,
        `Mobile ${path} should render h1`,
      );
      await new Promise((r) => setTimeout(r, 350));
      const overflow = await cdp.eval(
        `document.documentElement.scrollWidth - document.documentElement.clientWidth`,
      );
      assert.ok(overflow <= 2, `Mobile ${path} should not overflow horizontally, got ${overflow}px`);
    }

    const finalStorage = await cdp.eval(`window.localStorage.length + window.sessionStorage.length`);
    assert.equal(finalStorage, 0, 'No browser storage may be written across any account route');

    // 7. Live mode fail-closed enforcement (ACCOUNT_ADAPTER_MODE=live): no mock success exposed
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    for (const { path, forbiddenTestId, forbiddenText } of [
      { path: '/account/login', forbiddenTestId: 'login-preview-submit', forbiddenText: 'Sign-in preview only' },
      { path: '/account/register', forbiddenTestId: 'register-preview-submit', forbiddenText: 'Registration preview only' },
      { path: '/account/recover', forbiddenTestId: 'recover-preview-submit', forbiddenText: 'Password recovery preview only' },
      { path: '/account', forbiddenTestId: 'account-profile-card', forbiddenText: 'Preview Passenger' },
      { path: '/account/history', forbiddenTestId: 'account-history-item', forbiddenText: 'AUH-MOCK-' },
      { path: '/account/preferences', forbiddenTestId: 'account-language-preferences', forbiddenText: 'Currently active' },
    ]) {
      const liveHttp = await fetch(`http://127.0.0.1:${LIVE_PORT}${path}`);
      assert.ok(
        (liveHttp.headers.get('cache-control') || '').includes('no-store'),
        `Live mode ${path} must send Cache-Control: private, no-store`,
      );
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${LIVE_PORT}${path}` });
      assert.equal(
        await waitForCondition(`Boolean(document.querySelector('[role="alert"]'))`),
        true,
        `Live mode ${path} must render fail-closed error alert`,
      );
      const liveState = await cdp.eval(`(() => ({
        robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
        hasForbiddenEl: Boolean(document.querySelector('[data-testid="${forbiddenTestId}"]')),
        hasForbiddenText: document.body.innerText.includes('${forbiddenText}'),
        hasMockBanner: Boolean(document.querySelector('[data-testid="account-synthetic-banner"]')),
        alertText: document.querySelector('[role="alert"]')?.textContent || ''
      }))()`);
      assert.equal(liveState.robots, 'noindex, nofollow', `Live fail-closed ${path} must stay noindex, nofollow`);
      assert.equal(liveState.hasForbiddenEl, false, `Live mode ${path} must not render mock UI (${forbiddenTestId})`);
      assert.equal(liveState.hasForbiddenText, false, `Live mode ${path} must not expose mock content (${forbiddenText})`);
      assert.equal(liveState.hasMockBanner, false, `Live mode ${path} must not display synthetic preview banner`);
      assert.ok(
        liveState.alertText.includes('Phase 5'),
        `Live mode ${path} alert should reference pending Phase 5 identity approval`,
      );
    }

    console.log(
      'ALL CUSTOMER ACCOUNT BROWSER CHECKS PASSED (FE-010: mock mode previews + live mode fail-closed enforcement across all 6 routes, EN/AR RTL, no-store, noindex, zero storage/passwords, mobile 390px)',
    );
  } finally {
    cdp?.close();
    if (browser && !browser.killed) browser.kill();
    if (server && !server.killed) server.kill();
    if (liveServer && !liveServer.killed) liveServer.kill();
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
