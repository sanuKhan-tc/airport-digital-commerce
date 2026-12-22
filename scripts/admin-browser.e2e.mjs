import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const browserDir = fileURLToPath(new URL('../plugins/airport-commerce/admin/browser', import.meta.url));
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function findBrowser() {
  for (const candidate of chromeCandidates) {
    if (await exists(candidate)) return candidate;
  }
  return null;
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json'
};

async function startStaticServer() {
  const rawIndex = await readFile(join(browserDir, 'index.html'), 'utf8');
  const servedIndex = rawIndex.replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff');

  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (!urlPath.startsWith('/app/staff')) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const rel = urlPath.replace(/^\/app\/staff\/?/, '');
    if (rel && extname(rel)) {
      try {
        const file = await readFile(join(browserDir, rel));
        res.writeHead(200, { 'Content-Type': mimeTypes[extname(rel)] || 'application/octet-stream' });
        res.end(file);
        return;
      } catch {
        res.writeHead(404);
        res.end('Asset not found');
        return;
      }
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(servedIndex);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return { server, port: address.port };
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        const cbs = this.listeners.get(msg.method);
        this.listeners.delete(msg.method);
        for (const cb of cbs) cb(msg.params);
      }
    });
  }

  once(method) {
    return new Promise((resolve) => {
      const cbs = this.listeners.get(method) || [];
      cbs.push(resolve);
      this.listeners.set(method, cbs);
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
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Evaluation failed');
    }
    return res.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function waitForDevToolsPort(port) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // Retry until Chrome starts listening.
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for headless browser DevTools endpoint');
}

test('mobile RTL drawer opens visibly, traps modal focus with inert background, and restores focus', async () => {
  const hasBuild = await exists(join(browserDir, 'index.html'));
  assert.equal(
    hasBuild,
    true,
    'Built admin bundle missing at plugins/airport-commerce/admin/browser/index.html. Run npm run build:admin first.'
  );

  const browserPath = await findBrowser();
  assert.ok(
    browserPath,
    'Chromium/Chrome binary not found. Set CHROME_PATH or install Chromium/Chrome.'
  );

  const { server, port } = await startStaticServer();
  const debugPort = 9333 + Math.floor(Math.random() * 400);
  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-admin-cdp-'));
  const chrome = spawn(
    browserPath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${userDataDir}`,
      `--remote-debugging-port=${debugPort}`,
      '--window-size=390,844',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let client;
  try {
    const wsUrl = await waitForDevToolsPort(debugPort);
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    client = new CdpClient(ws);

    await client.send('Page.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true
    });

    const loaded = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders` });
    await loaded;

    const ready = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        if (document.querySelector('aside.sidebar') && document.querySelector('button[aria-label="Open navigation menu"]')) {
          return true;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    })()`);
    assert.equal(ready, true, 'Angular staff shell failed to render');

    // 1. Verify closed mobile drawer is inert and off-screen while background is active.
    const closedState = await client.eval(`(() => {
      const aside = document.querySelector('aside.sidebar');
      const mainCol = document.querySelector('.main-column');
      const rect = aside.getBoundingClientRect();
      return {
        drawerInert: aside.hasAttribute('inert'),
        drawerAriaHidden: aside.getAttribute('aria-hidden'),
        mainInert: mainCol.hasAttribute('inert'),
        right: Math.round(rect.right)
      };
    })()`);
    assert.equal(closedState.drawerInert, true, 'Closed mobile drawer must have inert attribute');
    assert.equal(closedState.drawerAriaHidden, 'true', 'Closed mobile drawer must have aria-hidden="true"');
    assert.equal(closedState.mainInert, false, 'Main content must not be inert when drawer is closed');
    assert.ok(closedState.right <= 0, `Closed LTR drawer should be off-screen left, got right=${closedState.right}`);

    // 2. Verify keyboard Tab navigation skips links inside the closed inert drawer.
    for (let i = 0; i < 6; i++) {
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const insideClosedDrawer = await client.eval(
        `Boolean(document.activeElement && document.querySelector('aside.sidebar')?.contains(document.activeElement))`
      );
      assert.equal(insideClosedDrawer, false, 'Keyboard focus entered closed mobile drawer');
    }

    // 3. Toggle RTL Preview and verify label + dir="rtl" + lang="en".
    const rtlState = await client.eval(`(async () => {
      const btn = document.querySelector('button.dir-btn');
      btn.click();
      await new Promise((r) => setTimeout(r, 100));
      return {
        dir: document.documentElement.getAttribute('dir'),
        lang: document.documentElement.getAttribute('lang'),
        pressed: btn.getAttribute('aria-pressed'),
        text: btn.textContent.trim()
      };
    })()`);
    assert.equal(rtlState.dir, 'rtl');
    assert.equal(rtlState.lang, 'en');
    assert.equal(rtlState.pressed, 'true');
    assert.match(rtlState.text, /RTL Preview/i);

    // 4. Open mobile drawer in RTL: verify on-screen geometry, inert background, and initial focus.
    const rtlOpen = await client.eval(`(async () => {
      document.querySelector('button[aria-label="Open navigation menu"]').click();
      await new Promise((r) => setTimeout(r, 320));
      const aside = document.querySelector('aside.sidebar');
      const mainCol = document.querySelector('.main-column');
      const skipLink = document.querySelector('.skip-link');
      const rect = aside.getBoundingClientRect();
      return {
        drawerInert: aside.hasAttribute('inert'),
        mainInert: mainCol.hasAttribute('inert'),
        mainAriaHidden: mainCol.getAttribute('aria-hidden'),
        skipInert: skipLink.hasAttribute('inert'),
        role: aside.getAttribute('role'),
        ariaModal: aside.getAttribute('aria-modal'),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(rtlOpen.drawerInert, false, 'Open mobile drawer must not be inert');
    assert.equal(rtlOpen.mainInert, true, 'Background main content must be inert while modal drawer is open');
    assert.equal(rtlOpen.mainAriaHidden, 'true', 'Background main content must have aria-hidden="true" while modal drawer is open');
    assert.equal(rtlOpen.skipInert, true, 'Skip link must be inert while modal drawer is open');
    assert.equal(rtlOpen.role, 'dialog', 'Open mobile drawer should expose dialog role');
    assert.equal(rtlOpen.ariaModal, 'true', 'Open mobile drawer should expose aria-modal="true"');
    assert.ok(rtlOpen.left >= 0 && rtlOpen.right <= 390, `Open RTL drawer must be on-screen, got left=${rtlOpen.left}, right=${rtlOpen.right}`);
    assert.equal(rtlOpen.activeLabel, 'Close navigation menu', 'Opening mobile drawer must focus the close button');

    // 5. Verify Tab and Shift+Tab keep focus strictly contained inside the open modal drawer.
    for (let i = 0; i < 15; i++) {
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const insideOpenDrawer = await client.eval(
        `Boolean(document.activeElement && document.querySelector('aside.sidebar')?.contains(document.activeElement))`
      );
      assert.equal(insideOpenDrawer, true, `Tab #${i + 1} escaped open modal drawer into background`);
    }

    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', modifiers: 8, windowsVirtualKeyCode: 9 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', modifiers: 8, windowsVirtualKeyCode: 9 });
    const insideAfterShiftTab = await client.eval(
      `Boolean(document.activeElement && document.querySelector('aside.sidebar')?.contains(document.activeElement))`
    );
    assert.equal(insideAfterShiftTab, true, 'Shift+Tab escaped open modal drawer into background');

    // 6. Press Escape to close drawer and verify background inert clears + focus returns to menu button.
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });

    const afterEscape = await client.eval(`(async () => {
      await new Promise((r) => setTimeout(r, 320));
      const aside = document.querySelector('aside.sidebar');
      const mainCol = document.querySelector('.main-column');
      const rect = aside.getBoundingClientRect();
      return {
        drawerInert: aside.hasAttribute('inert'),
        mainInert: mainCol.hasAttribute('inert'),
        left: Math.round(rect.left),
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(afterEscape.drawerInert, true, 'Closed RTL drawer must be inert again');
    assert.equal(afterEscape.mainInert, false, 'Background main content must no longer be inert after closing drawer');
    assert.ok(afterEscape.left >= 390, `Closed RTL drawer should slide off-screen right, got left=${afterEscape.left}`);
    assert.equal(afterEscape.activeLabel, 'Open navigation menu', 'Closing mobile drawer must restore focus to menu button');
  } finally {
    client?.close();
    chrome.kill();
    server.close();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
});

test('catalog management filters products, opens detail drawer via deep link, and renders all states', async () => {
  const hasBuild = await exists(join(browserDir, 'index.html'));
  assert.equal(
    hasBuild,
    true,
    'Built admin bundle missing at plugins/airport-commerce/admin/browser/index.html. Run npm run build:admin first.'
  );

  const browserPath = await findBrowser();
  assert.ok(
    browserPath,
    'Chromium/Chrome binary not found. Set CHROME_PATH or install Chromium/Chrome.'
  );

  const { server, port } = await startStaticServer();
  const debugPort = 9333 + Math.floor(Math.random() * 400);
  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-admin-catalog-cdp-'));
  const chrome = spawn(
    browserPath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${userDataDir}`,
      `--remote-debugging-port=${debugPort}`,
      '--window-size=1280,900',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let client;
  try {
    const wsUrl = await waitForDevToolsPort(debugPort);
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    client = new CdpClient(ws);

    await client.send('Page.enable');
    const loaded = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/products` });
    await loaded;

    const ready = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        if (document.querySelector('tbody tr') && document.querySelector('#filter-brand')) {
          return true;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    })()`);
    assert.equal(ready, true, 'Catalog management table failed to render');

    // 1. Filter by brand and stock level.
    const filteredCount = await client.eval(`(async () => {
      const brandSelect = document.querySelector('#filter-brand');
      brandSelect.value = 'AUH Ground Mobility';
      brandSelect.dispatchEvent(new Event('change'));
      const stockSelect = document.querySelector('#filter-stock');
      stockSelect.value = 'Out of Stock';
      stockSelect.dispatchEvent(new Event('change'));
      await new Promise((r) => setTimeout(r, 150));
      return {
        rows: document.querySelectorAll('tbody tr').length,
        firstText: document.querySelector('tbody tr')?.textContent || ''
      };
    })()`);
    assert.equal(filteredCount.rows, 1, 'Expected 1 product for AUH Ground Mobility + Out of Stock');
    assert.match(filteredCount.firstText, /SHU-AUH-005/);

    // 2. Open product detail drawer and verify deep-link URL, owner, variations, and dialog focus.
    const drawerState = await client.eval(`(async () => {
      document.querySelector('button[aria-label="Inspect details for SHU-AUH-005"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const dialog = document.querySelector('aside.drawer-panel[role="dialog"]');
      return {
        pathname: window.location.pathname,
        hasDialog: Boolean(dialog),
        ariaModal: dialog?.getAttribute('aria-modal'),
        text: dialog?.textContent || '',
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(drawerState.pathname, '/app/staff/products/SHU-AUH-005');
    assert.equal(drawerState.hasDialog, true);
    assert.equal(drawerState.ariaModal, 'true');
    assert.match(drawerState.text, /AUH Shuttle Dispatch Desk/);
    assert.match(drawerState.text, /AUH-CW-BAY-05/);
    assert.match(drawerState.text, /SHU-AUH-005-STD/);
    assert.equal(drawerState.activeLabel, 'Close product details');

    // 3. Escape closes the product detail drawer and returns URL to /app/staff/products.
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    const afterClose = await client.eval(`(async () => {
      await new Promise((r) => setTimeout(r, 150));
      return {
        pathname: window.location.pathname,
        hasDialog: Boolean(document.querySelector('aside.drawer-panel[role="dialog"]'))
      };
    })()`);
    assert.equal(afterClose.pathname, '/app/staff/products');
    assert.equal(afterClose.hasDialog, false);

    // 4. Verify loading, empty, error, and permission-unavailable states render cleanly.
    const states = await client.eval(`(async () => {
      const sel = document.querySelector('#catalog-state-preview');
      const results = {};
      for (const mode of ['loading', 'empty', 'error', 'forbidden']) {
        sel.value = mode;
        sel.dispatchEvent(new Event('change'));
        await new Promise((r) => setTimeout(r, 100));
        results[mode] = document.querySelector('admin-data-table')?.textContent?.trim() || '';
      }
      return results;
    })()`);
    assert.match(states.loading, /Loading airport catalog records/i);
    assert.match(states.empty, /No matching catalog products/i);
    assert.match(states.error, /Unable to load records/i);
    assert.match(states.forbidden, /Permission unavailable/i);
  } finally {
    client?.close();
    chrome.kill();
    server.close();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
});
