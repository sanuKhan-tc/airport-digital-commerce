import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
const storefrontDir = join(repoRoot, 'apps', 'storefront');
const PORT = 3107;
const CDP_PORT = 9229;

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
  return BROWSER_CANDIDATES.find((candidate) => existsSync(candidate));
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
  const browserPath = findBrowser();
  assert.ok(browserPath, 'No Chromium/Edge browser binary found for browser regression tests');

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: storefrontDir,
    stdio: 'ignore',
  });

  const userDataDir = mkdtempSync(join(tmpdir(), 'airport-storefront-cdp-'));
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
    await new Promise((r) => setTimeout(r, 800));

    // 1. P1 SEO: mock content must be noindex, nofollow and have no hardcoded production canonical
    const seoState = await cdp.eval(`(() => ({
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir
    }))()`);
    assert.equal(seoState.robots, 'noindex, nofollow', 'Mock storefront must be noindex, nofollow');
    assert.equal(seoState.canonical, null, 'Mock storefront must not emit canonical URL');
    assert.equal(seoState.lang, 'en');
    assert.equal(seoState.dir, 'ltr');

    // 2. P2 Navigation: no anchor hrefs pointing to unimplemented internal routes; every hash target exists in DOM
    const invalidLinks = await cdp.eval(`(() => {
      return Array.from(document.querySelectorAll('a[href]'))
        .map((a) => a.getAttribute('href'))
        .filter((href) => {
          if (!href || href.startsWith('https://') || href === '/' || href === '/ar') return false;
          const hashMatch = href.match(/^(?:\\/|\\/ar)?#(.+)$/);
          if (hashMatch) return !document.getElementById(hashMatch[1]);
          return true;
        });
    })()`);
    assert.deepEqual(invalidLinks, [], `Found unimplemented internal links: ${invalidLinks.join(', ')}`);

    const waitForCondition = async (expr, timeoutMs = 4000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const val = await cdp.eval(expr);
        if (val) return val;
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    };

    // 3. P2 Search dialog focus trap and focus restoration
    await cdp.eval(`(() => {
      const btn = document.querySelector('button[aria-label="Search"]');
      btn?.focus();
      btn?.click();
    })()`);
    await waitForCondition(`Boolean(document.querySelector('[role="dialog"][aria-modal="true"] input[type="search"]'))`);
    await new Promise((r) => setTimeout(r, 150));
    const searchDialogState = await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      const activeTag = document.activeElement?.tagName;
      return {
        open: Boolean(dialog),
        insideDialog: Boolean(dialog && dialog.contains(document.activeElement)),
        activeTag
      };
    })()`);
    assert.equal(searchDialogState.open, true, 'Search dialog should open');
    assert.equal(searchDialogState.insideDialog, true, 'Focus should move inside search dialog');
    assert.equal(searchDialogState.activeTag, 'INPUT', 'Search input should receive initial focus');

    // Dispatch Shift+Tab from first element to verify focus wraps to last focusable inside dialog
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
    await new Promise((r) => setTimeout(r, 150));
    const trappedInSearch = await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      return Boolean(dialog && dialog.contains(document.activeElement));
    })()`);
    assert.equal(trappedInSearch, true, 'Shift+Tab must remain trapped inside search dialog');

    // Escape closes dialog and restores focus to trigger
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((r) => setTimeout(r, 200));
    const searchClosedState = await cdp.eval(`(() => ({
      open: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')),
      restoredLabel: document.activeElement?.getAttribute('aria-label') || ''
    }))()`);
    assert.equal(searchClosedState.open, false, 'Escape should close search dialog');
    assert.equal(searchClosedState.restoredLabel, 'Search', 'Focus should restore to Search button');

    // 4. P2 Client-side language switch updates html[dir], html[lang], and Arabic service/pillar cards
    await cdp.eval(`document.querySelector('a.site-header__lang')?.click()`);
    await new Promise((r) => setTimeout(r, 1200));
    const arState = await cdp.eval(`(() => ({
      path: window.location.pathname,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      hasArabicService: document.body.innerText.includes('حافلة المطار إكسبريس') && document.body.innerText.includes('الرحلات الجوية'),
      hasArabicPillar: document.body.innerText.includes('المواقف والمواصلات') && document.body.innerText.includes('خطط واستعد للرحلة'),
      hasUntranslatedService: document.body.innerText.includes('Baggage Guide') || document.body.innerText.includes('Terminal Map')
    }))()`);
    assert.equal(arState.path, '/ar', 'Client-side language switch should navigate to /ar');
    assert.equal(arState.lang, 'ar', 'html[lang] must update client-side to ar');
    assert.equal(arState.dir, 'rtl', 'html[dir] must update client-side to rtl');
    assert.equal(arState.hasArabicService, true, 'Arabic homepage must render localized Arabic service cards');
    assert.equal(arState.hasArabicPillar, true, 'Arabic homepage must render localized Arabic journey pillars');
    assert.equal(arState.hasUntranslatedService, false, 'Arabic homepage must not show untranslated English service cards');

    // 5. P2 Mobile menu focus trap & restoration at 390px viewport
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 300));
    await cdp.eval(`(() => {
      const btn = document.querySelector('button.site-header__menu-btn');
      btn?.focus();
      btn?.click();
    })()`);
    await waitForCondition(`Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))`);
    await new Promise((r) => setTimeout(r, 150));
    const mobileOpen = await cdp.eval(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      return {
        open: Boolean(dialog),
        insideDialog: Boolean(dialog && dialog.contains(document.activeElement))
      };
    })()`);
    assert.equal(mobileOpen.open, true, 'Mobile menu dialog should open');
    assert.equal(mobileOpen.insideDialog, true, 'Focus should move inside mobile menu dialog');

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((r) => setTimeout(r, 550));
    const mobileClosed = await cdp.eval(`(() => ({
      open: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')),
      restoredMenuBtn: document.activeElement?.classList.contains('site-header__menu-btn') || false
    }))()`);
    assert.equal(mobileClosed.open, false, 'Escape should close mobile menu');
    assert.equal(mobileClosed.restoredMenuBtn, true, 'Focus should restore to mobile menu trigger button');

    console.log('ALL BROWSER REGRESSION CHECKS PASSED (SEO, links, search focus trap, client-side AR/RTL switch, mobile menu focus trap)');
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
