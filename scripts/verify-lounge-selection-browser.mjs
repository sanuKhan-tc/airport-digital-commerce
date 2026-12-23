import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3111;
const CDP_PORT = 9233;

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
    'No Chromium/Edge browser binary found for lounge selection browser tests. Set CHROME_PATH to a valid browser executable.',
  );

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-lounge-selection-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/services/lounges/pearl-lounge`, 20000);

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
        `http://127.0.0.1:${PORT}/services/lounges/pearl-lounge`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/lounges/pearl-lounge`,
    });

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

    // 1. Lounge detail starts selection preview: noindex, CTA, mock visit options, indicative summary
    const loaded = await waitForCondition(
      `document.querySelectorAll('[data-testid="lounge-visit-option"]').length >= 3 && Boolean(document.querySelector('[data-testid="indicative-total"]'))`,
    );
    if (!loaded) {
      const diag = await cdp.eval(`(() => ({
        url: window.location.href,
        h1: document.querySelector('h1')?.textContent,
        previewSection: Boolean(document.querySelector('[data-testid="lounge-selection-preview"]')),
        dateVal: document.querySelector('[data-testid="lounge-visit-date"]')?.value,
        dateErr: document.querySelector('[data-testid="lounge-date-error"]')?.textContent,
        loading: Boolean(document.querySelector('[data-testid="lounge-preview-loading"]')),
        error: document.querySelector('[data-testid="lounge-preview-error"]')?.textContent,
        optCount: document.querySelectorAll('[data-testid="lounge-visit-option"]').length,
        total: document.querySelector('[data-testid="indicative-total"]')?.textContent
      }))()`);
      console.error('FE-007 INIT DIAG:', JSON.stringify(diag));
    }
    assert.equal(
      loaded,
      true,
      'Lounge detail should load FE-007 visit options and indicative summary',
    );

    const initState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      hasPreviewCta: Boolean(document.querySelector('[data-testid="start-lounge-preview-cta"]')),
      initialTotal: document.querySelector('[data-testid="indicative-total"]')?.textContent?.trim() || '',
      unavailableDisabled: Boolean(document.querySelector('[data-option-status="unavailable"]')?.hasAttribute('disabled')),
      hasPassportField: Boolean(document.querySelector('input[name*="passport" i], input[id*="passport" i]')),
      hasPaymentBtn: Array.from(document.querySelectorAll('button, a')).some((el) => /\\b(pay now|checkout|book now|add to cart)\\b/i.test(el.textContent || ''))
    }))()`);
    assert.equal(initState.robots, 'noindex, nofollow', 'Mock lounge detail must stay noindex, nofollow');
    assert.equal(initState.hasPreviewCta, true, 'Detail page should provide preview CTA anchor');
    assert.equal(initState.initialTotal, '240', 'Default 1 adult Standard Access indicative total should be 240 AED');
    assert.equal(initState.unavailableDisabled, true, 'Unavailable visit option must be disabled');
    assert.equal(initState.hasPassportField, false, 'Must not collect passport information');
    assert.equal(initState.hasPaymentBtn, false, 'Must not expose booking, cart, or payment actions');

    // 2. Keyboard/click party size update (2 adults + 1 child = 3 guests -> 720 AED & unlocks family option)
    await cdp.eval(`document.querySelector('[data-testid="adults-increment"]')?.click()`);
    await cdp.eval(`document.querySelector('[data-testid="children-increment"]')?.click()`);
    assert.equal(
      await waitForCondition(
        `document.querySelector('[data-testid="indicative-total"]')?.textContent?.trim() === '720' && Boolean(document.querySelector('[data-option-code="family-bundle"]'))`,
      ),
      true,
      'Updating party size to 3 guests should update indicative total to 720 and surface family preview option',
    );

    // 3. Keyboard selection of Extended Stay option (380 * 3 = 1,140 AED)
    const focusedExtended = await cdp.eval(`(() => {
      const btn = document.querySelector('[data-option-code="extended-6h"]');
      btn?.focus();
      return document.activeElement === btn;
    })()`);
    assert.equal(focusedExtended, true, 'Extended Stay option button should be keyboard-focusable');
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
      text: '\r',
    });
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'char',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
      text: '\r',
    });
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });
    assert.equal(
      await waitForCondition(
        `document.querySelector('[data-option-code="extended-6h"]')?.getAttribute('aria-checked') === 'true' && document.querySelector('[data-testid="indicative-total"]')?.textContent?.replace(/,/g, '').trim() === '1140'`,
      ),
      true,
      'Keyboard Enter on Extended Stay option should select it and update indicative total to 1,140',
    );

    // 4. Invalid past date shows inline alert and clears summary; recovery button restores options
    await cdp.eval(`(() => {
      const input = document.querySelector('[data-testid="lounge-visit-date"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, '2020-01-01');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="lounge-date-error"]'))`),
      true,
      'Past date should show inline date validation alert',
    );

    await cdp.eval(`document.querySelector('[data-testid="lounge-date-error"] button')?.click()`);
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="indicative-total"]'))`),
      true,
      'Resetting invalid date should restore preview options and indicative summary',
    );

    // 5. Unavailable lounge (/services/lounges/diamond-transit-suite) marks all options unavailable
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/lounges/diamond-transit-suite`,
    });
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="lounge-all-unavailable"]'))`),
      true,
      'Temporarily unavailable lounge should render all-unavailable selection notice',
    );

    // 6. Timeout state (?previewState=timeout) renders timeout error StatePanel and Retry recovers
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/lounges/pearl-lounge?previewState=timeout`,
    });
    assert.equal(
      await waitForCondition(
        `document.querySelector('[data-testid="lounge-preview-error"]')?.textContent?.includes('timed out')`,
      ),
      true,
      'Timeout preview state should render timeout error panel',
    );
    await cdp.eval(`document.querySelector('[data-testid="lounge-preview-error"] button')?.click()`);
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="indicative-total"]'))`),
      true,
      'Clicking retry after timeout should recover preview options',
    );

    // 7. Error state (?previewState=error) renders unavailable error StatePanel and Retry recovers
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/lounges/pearl-lounge?previewState=error`,
    });
    assert.equal(
      await waitForCondition(
        `document.querySelector('[data-testid="lounge-preview-error"]')?.textContent?.includes('temporarily unavailable')`,
      ),
      true,
      'Error preview state should render unavailable error panel',
    );
    await cdp.eval(`document.querySelector('[data-testid="lounge-preview-error"] button')?.click()`);
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="indicative-total"]'))`),
      true,
      'Clicking retry after error should recover preview options',
    );

    // 8. Loading state (?previewState=loading) renders loading StatePanel then resolves
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/lounges/pearl-lounge?previewState=loading`,
    });
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="lounge-preview-loading"]'))`, 5000),
      true,
      'Loading preview state should render loading StatePanel',
    );
    assert.equal(
      await waitForCondition(`Boolean(document.querySelector('[data-testid="indicative-total"]'))`, 8000),
      true,
      'Loading preview state should resolve to visit options and indicative summary',
    );

    // 9. Arabic / RTL on /ar/services/lounges/pearl-lounge
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/ar/services/lounges/pearl-lounge`,
    });
    assert.equal(
      await waitForCondition(
        `document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('معاينة خيارات الزيارة والملخص الإرشادي') && Boolean(document.querySelector('[data-testid="indicative-total"]'))`,
      ),
      true,
      'Arabic lounge detail should render RTL FE-007 selection preview and indicative summary',
    );

    // 10. Mobile 390px viewport layout overflow check (EN & AR)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    for (const path of ['/services/lounges/pearl-lounge', '/ar/services/lounges/pearl-lounge']) {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}${path}` });
      assert.equal(
        await waitForCondition(`Boolean(document.querySelector('[data-testid="lounge-selection-preview"]'))`),
        true,
        `Mobile ${path} should render selection preview`,
      );
      await new Promise((r) => setTimeout(r, 350));
      const overflow = await cdp.eval(
        `document.documentElement.scrollWidth - document.documentElement.clientWidth`,
      );
      assert.ok(overflow <= 2, `Mobile ${path} should not overflow horizontally, got ${overflow}px`);
    }

    console.log(
      'ALL LOUNGE SELECTION PREVIEW BROWSER CHECKS PASSED (FE-007: date/party controls, keyboard selection, indicative summary, unavailable/invalid/loading/error/timeout states, EN/AR RTL, noindex, mobile 390px)',
    );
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
