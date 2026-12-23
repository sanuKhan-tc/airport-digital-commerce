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

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-shuttle-sel-cdp-'));
  let browser;
  let cdp;

  try {
    await waitForUrl(`http://127.0.0.1:${PORT}/services/shuttle/auh-abu-dhabi-city`);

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
        `http://127.0.0.1:${PORT}/services/shuttle/auh-abu-dhabi-city`,
      ],
      { stdio: 'ignore' },
    );

    cdp = await connectCdp();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/shuttle/auh-abu-dhabi-city`,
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

    // 1. Route detail loads with noindex and selection preview section
    await waitForCondition(`Boolean(document.querySelector('#shuttle-selection-preview'))`);
    const seoState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      hasPreview: Boolean(document.querySelector('#shuttle-selection-preview')),
      localStorageLen: window.localStorage.length,
      sessionStorageLen: window.sessionStorage.length
    }))()`);
    assert.equal(seoState.robots, 'noindex, nofollow');
    assert.equal(seoState.hasPreview, true);
    assert.equal(seoState.localStorageLen, 0);
    assert.equal(seoState.sessionStorageLen, 0);

    // 2. Switch direction to To Terminal A
    await new Promise((r) => setTimeout(r, 300));
    await cdp.eval(`document.querySelector('[data-direction-option="to_airport"]')?.click()`);
    await waitForCondition(`document.querySelector('[data-direction-option="to_airport"]')?.getAttribute('aria-pressed') === 'true' && document.body.innerText.includes('Return Bay')`);

    // 3. Clicking an unavailable mock departure surfaces an accessible alert
    await cdp.eval(`document.querySelector('[data-departure-availability="preview_unavailable"]')?.click()`);
    await waitForCondition(`Boolean(document.querySelector('#shuttle-selection-preview [role="alert"]')) && document.querySelector('#shuttle-selection-preview [role="alert"]').textContent.includes('unavailable in preview')`);

    // 4. Select an available mock departure and test invalid passenger count
    await cdp.eval(`document.querySelector('[data-departure-availability="preview_available"]')?.click()`);
    await cdp.eval(`(() => {
      const input = document.querySelector('#shuttle-selection-preview input[type="number"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, '9');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await waitForCondition(`document.querySelector('#shuttle-selection-preview input[type="number"]')?.getAttribute('aria-invalid') === 'true'`);

    // 5. Enter valid passenger count (3) and generate indicative summary
    await cdp.eval(`(() => {
      const input = document.querySelector('#shuttle-selection-preview input[type="number"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, '3');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('Preview indicative summary'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="shuttle-indicative-summary"]'))`);

    const summaryState = await cdp.eval(`(() => {
      const box = document.querySelector('[data-testid="shuttle-indicative-summary"]');
      return {
        text: box?.textContent || '',
        localStorageLen: window.localStorage.length,
        sessionStorageLen: window.sessionStorage.length
      };
    })()`);
    assert.ok(summaryState.text.includes('To Terminal A'), 'Summary should show selected direction');
    assert.ok(summaryState.text.includes('60'), 'Summary should show 3 x 20 = 60 AED');
    assert.ok(summaryState.text.includes('No reservation'), 'Summary must include no-reservation preview disclaimer');
    assert.equal(summaryState.localStorageLen, 0, 'Selection must not persist to localStorage');
    assert.equal(summaryState.sessionStorageLen, 0, 'Selection must not persist to sessionStorage');

    // 6. Unavailable route (/services/shuttle/auh-al-ain-express) renders unavailable preview state
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/shuttle/auh-al-ain-express` });
    await waitForCondition(`document.body.innerText.includes('No mock departures available for selection')`);

    // 7. Timeout simulation & Retry recovery
    await cdp.send('Page.navigate', {
      url: `http://127.0.0.1:${PORT}/services/shuttle/auh-abu-dhabi-city?previewSim=timeout`,
    });
    await waitForCondition(`Boolean(document.querySelector('#shuttle-selection-preview'))`);
    await new Promise((r) => setTimeout(r, 300));
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('Preview indicative summary'))?.click()`);
    await waitForCondition(`document.body.innerText.includes('Selection preview request timed out')`);
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('Retry preview'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="shuttle-indicative-summary"]'))`);

    // 8. Arabic / RTL selection preview
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/ar/services/shuttle/auh-abu-dhabi-city` });
    await waitForCondition(`document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar' && document.body.innerText.includes('معاينة اختيار الحافلة')`);
    await new Promise((r) => setTimeout(r, 300));
    await cdp.eval(`Array.from(document.querySelectorAll('#shuttle-selection-preview button')).find((b) => b.textContent.includes('معاينة الملخص الاسترشادي'))?.click()`);
    await waitForCondition(`Boolean(document.querySelector('[data-testid="shuttle-indicative-summary"]')) && document.querySelector('[data-testid="shuttle-indicative-summary"]').textContent.includes('الملخص الاسترشادي')`);

    // 9. Mobile 390px viewport overflow check
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/services/shuttle/auh-abu-dhabi-city` });
    await waitForCondition(`Boolean(document.querySelector('#shuttle-selection-preview'))`);
    const overflow = await cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
    assert.ok(overflow <= 2, `Mobile shuttle selection preview overflowed horizontally by ${overflow}px`);

    console.log('FE-006 SHUTTLE SELECTION PREVIEW BROWSER CHECKS PASSED (direction, unavailable slot, invalid count, indicative summary, page-memory only, timeout+retry, AR/RTL, 390px mobile)');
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
