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
  const deadline = Date.now() + 30000;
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

test('catalog management paginates, makes background inert for detail drawer, and renders WP-002 REST responses', async () => {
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

  // Serve the built Angular bundle WITH WordPress-injected data-session-url + data-rest-nonce
  // (and intentionally WITHOUT data-catalog-url) plus stubbed WP-002 REST endpoints.
  const rawIndex = await readFile(join(browserDir, 'index.html'), 'utf8');
  const wpInjectedIndex = rawIndex
    .replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff')
    .replace(
      '<airport-admin>',
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me" data-rest-nonce="wp-test-nonce">'
    );

  const wpCatalogPages = {
    1: {
      items: [
        {
          id: 501,
          type: 'variable',
          name: 'WP-002 Live Oud Reserve',
          sku: 'WP-OUD-501',
          airportSiteId: 2,
          categories: [{ id: 10, name: 'Duty Free', slug: 'duty-free' }],
          brands: [{ id: 101, name: 'Al Diwan', slug: 'al-diwan' }],
          price: { currency: 'AED', current: '410.00', regular: '450.00', sale: '410.00' },
          inventory: { status: 'instock', quantity: 9, managed: true, backorders: 'no', purchasable: true },
          variations: [
            {
              id: 5011,
              attributes: { size: '100ml' },
              sku: 'WP-OUD-501-100',
              price: { currency: 'AED', current: '410.00', regular: '450.00', sale: '410.00' },
              inventory: { status: 'instock', quantity: 9, managed: true, backorders: 'no', purchasable: true }
            }
          ]
        }
      ],
      page: 1,
      perPage: 5,
      total: 6,
      totalPages: 2
    },
    2: {
      items: [
        {
          id: 502,
          type: 'simple',
          name: 'WP-002 Live Shuttle Pass',
          sku: 'WP-SHU-502',
          airportSiteId: 2,
          categories: [{ id: 30, name: 'Airport Shuttle', slug: 'airport-shuttle' }],
          brands: [{ id: 102, name: 'AUH Mobility', slug: 'auh-mobility' }],
          price: { currency: 'USD', current: '45.00', regular: '45.00', sale: '' },
          inventory: { status: 'outofstock', quantity: 0, managed: true, backorders: 'no', purchasable: false },
          variations: []
        }
      ],
      page: 2,
      perPage: 5,
      total: 6,
      totalPages: 2
    }
  };

  const wpRequests = [];
  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = reqUrl.pathname;

    if (urlPath.startsWith('/wp-json/airport-commerce/v1/')) {
      wpRequests.push({ path: urlPath, search: reqUrl.search, nonce: req.headers['x-wp-nonce'] });
      if (req.headers['x-wp-nonce'] !== 'wp-test-nonce') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 'rest_forbidden' }));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/me') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify({ id: 7, displayName: 'Ops Reviewer' }));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/catalog/categories') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify([
          { id: 10, name: 'Duty Free', slug: 'duty-free' },
          { id: 30, name: 'Airport Shuttle', slug: 'airport-shuttle' }
        ]));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/catalog/brands') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify([
          { id: 101, name: 'Al Diwan', slug: 'al-diwan' },
          { id: 102, name: 'AUH Mobility', slug: 'auh-mobility' }
        ]));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/catalog/products') {
        const page = Number(reqUrl.searchParams.get('page') || '1');
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify(wpCatalogPages[page] || wpCatalogPages[1]));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/catalog/products/502') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify(wpCatalogPages[2].items[0]));
        return;
      }
      res.writeHead(404);
      res.end('{}');
      return;
    }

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
    res.end(wpInjectedIndex);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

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
        const text = document.querySelector('tbody tr')?.textContent || '';
        if (text.includes('WP-OUD-501')) return true;
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    })()`);
    assert.equal(ready, true, 'Admin did not load live WP-002 catalog from derived data-session-url');

    // 1. Verify live WP REST badge, server total=6, and nonce-authenticated request.
    const page1State = await client.eval(`(() => ({
      bodyText: document.body.textContent || '',
      firstRow: document.querySelector('tbody tr')?.textContent || ''
    }))()`);
    assert.match(page1State.bodyText, /WP REST · Read-Only/);
    assert.match(page1State.firstRow, /AED 410\.00/);
    assert.match(page1State.firstRow, /Low Stock/);
    assert.ok(
      wpRequests.some((r) => r.path === '/wp-json/airport-commerce/v1/staff/catalog/products' && r.nonce === 'wp-test-nonce'),
      'Expected X-WP-Nonce request to derived /staff/catalog/products endpoint'
    );

    // 2. Click page 2 and verify server pagination fetches page=2 with USD currency product.
    const page2State = await client.eval(`(async () => {
      document.querySelector('button[aria-label="Page 2"]').click();
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const text = document.querySelector('tbody tr')?.textContent || '';
        if (text.includes('WP-SHU-502')) return text;
        await new Promise((r) => setTimeout(r, 100));
      }
      return '';
    })()`);
    assert.match(page2State, /WP-SHU-502/);
    assert.match(page2State, /USD 45\.00/);

    // 3. Open product detail drawer for numeric product ID 502 and verify background is inert.
    const drawerState = await client.eval(`(async () => {
      document.querySelector('button[aria-label="Inspect details for WP-SHU-502"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const dialog = document.querySelector('aside.drawer-panel[role="dialog"]');
      return {
        pathname: window.location.pathname,
        hasDialog: Boolean(dialog),
        ariaModal: dialog?.getAttribute('aria-modal'),
        skipInert: document.querySelector('.skip-link')?.hasAttribute('inert'),
        sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
        topNavInert: document.querySelector('admin-top-nav')?.hasAttribute('inert'),
        pageStackInert: document.querySelector('admin-products-page > .page-stack')?.hasAttribute('inert'),
        text: dialog?.textContent || '',
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(drawerState.pathname, '/app/staff/products/502');
    assert.equal(drawerState.hasDialog, true);
    assert.equal(drawerState.ariaModal, 'true');
    assert.equal(drawerState.skipInert, true, 'Skip link must be inert while product drawer is open');
    assert.equal(drawerState.sidebarInert, true, 'Sidebar must be inert while product drawer is open');
    assert.equal(drawerState.topNavInert, true, 'Top nav must be inert while product drawer is open');
    assert.equal(drawerState.pageStackInert, true, 'Catalog page content must be inert while product drawer is open');
    assert.match(drawerState.text, /USD 45\.00/);
    assert.match(drawerState.text, /Not provided by endpoint/);
    assert.equal(drawerState.activeLabel, 'Close product details');

    // 4. Verify Tab stays trapped inside open product drawer.
    for (let i = 0; i < 4; i++) {
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const insideDrawer = await client.eval(
        `Boolean(document.activeElement && document.querySelector('aside.drawer-panel')?.contains(document.activeElement))`
      );
      assert.equal(insideDrawer, true, 'Tab escaped product detail modal drawer into background');
    }

    // 5. Escape closes the product detail drawer, clears inert, and restores focus to Inspect button.
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    const afterClose = await client.eval(`(async () => {
      await new Promise((r) => setTimeout(r, 150));
      return {
        pathname: window.location.pathname,
        hasDialog: Boolean(document.querySelector('aside.drawer-panel[role="dialog"]')),
        sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
        pageStackInert: document.querySelector('admin-products-page > .page-stack')?.hasAttribute('inert'),
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(afterClose.pathname, '/app/staff/products');
    assert.equal(afterClose.hasDialog, false);
    assert.equal(afterClose.sidebarInert, false);
    assert.equal(afterClose.pageStackInert, false);
    assert.equal(afterClose.activeLabel, 'Inspect details for WP-SHU-502');

    // 6. Verify loading, empty, error, and permission-unavailable states render cleanly.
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

test('order management filters, paginates, opens deep-linked detail drawer with inert background, and handles 404/403', async () => {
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

  const rawIndex = await readFile(join(browserDir, 'index.html'), 'utf8');
  const wpInjectedIndex = rawIndex
    .replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff')
    .replace(
      '<airport-admin>',
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me" data-rest-nonce="wp-orders-nonce">'
    );

  const order1 = {
    id: 3001,
    orderNumber: 'AUH-2026-3001',
    airportSiteId: 2,
    createdAt: '2026-12-22T12:10:00Z',
    status: 'pending',
    statusLabel: 'Pending',
    customerReference: 'Order Ref #PAX-9001',
    fulfillmentChannel: 'Terminal A Pickup',
    pickupLocationId: 'AUH-TA-DF-EAST-01',
    totals: { currency: 'AED', subtotal: '485.00', discount: '0.00', tax: '24.25', total: '509.25' },
    itemCount: 1,
    lineItems: [
      {
        id: 7001,
        productId: 1001,
        variationId: 10012,
        name: 'Signature Amber Oud Gift Set',
        sku: 'DF-AUH-001-100ML',
        quantity: 1,
        unitPrice: '485.00',
        lineTotal: '485.00',
        categoryName: 'Duty Free',
        operationalOwner: 'Terminal A Duty Free Ops'
      }
    ]
  };

  const order2 = {
    id: 3002,
    orderNumber: 'AUH-2026-3002',
    airportSiteId: 2,
    createdAt: '2026-12-22T11:30:00Z',
    status: 'processing',
    statusLabel: 'Processing',
    customerReference: 'Order Ref #PAX-9002',
    fulfillmentChannel: 'Curbside West Dispatch',
    pickupLocationId: 'AUH-CW-BAY-02',
    totals: { currency: 'USD', subtotal: '120.00', discount: '10.00', tax: '5.50', total: '115.50' },
    itemCount: 2,
    lineItems: [
      {
        id: 7002,
        productId: 1003,
        variationId: 10031,
        name: 'Express Curbside to Yas Island Transfer',
        sku: 'SHU-AUH-003-SOLO',
        quantity: 2,
        unitPrice: '60.00',
        lineTotal: '120.00',
        categoryName: 'Airport Shuttle',
        operationalOwner: 'AUH Shuttle Dispatch Desk'
      }
    ]
  };

  let forceForbidden = false;
  const wpRequests = [];

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = reqUrl.pathname;

    if (urlPath.startsWith('/wp-json/airport-commerce/v1/')) {
      wpRequests.push({ path: urlPath, search: reqUrl.search, nonce: req.headers['x-wp-nonce'] });
      if (req.headers['x-wp-nonce'] !== 'wp-orders-nonce') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 'rest_forbidden' }));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/me') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify({ id: 7, displayName: 'Ops Reviewer' }));
        return;
      }
      if (forceForbidden) {
        res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify({ code: 'rest_forbidden', message: 'Forbidden' }));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/orders') {
        const status = reqUrl.searchParams.get('status') || '';
        const page = Number(reqUrl.searchParams.get('page') || '1');
        if (status === 'processing') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
          res.end(JSON.stringify({ items: [order2], page: 1, perPage: 5, total: 1, totalPages: 1 }));
          return;
        }
        const payload =
          page === 2
            ? { items: [order2], page: 2, perPage: 5, total: 6, totalPages: 2 }
            : { items: [order1], page: 1, perPage: 5, total: 6, totalPages: 2 };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify(payload));
        return;
      }
      if (urlPath === '/wp-json/airport-commerce/v1/staff/orders/3002') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
        res.end(JSON.stringify(order2));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(JSON.stringify({ code: 'order_not_found' }));
      return;
    }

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
    res.end(wpInjectedIndex);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const debugPort = 9333 + Math.floor(Math.random() * 400);
  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-admin-orders-cdp-'));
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
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders` });
    await loaded;

    const ready = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const text = document.querySelector('tbody tr')?.textContent || '';
        if (text.includes('AUH-2026-3001')) return true;
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    })()`);
    assert.equal(ready, true, 'Orders view did not load live WP-003 stub data');
    assert.ok(
      wpRequests.some((r) => r.path === '/wp-json/airport-commerce/v1/staff/orders' && r.nonce === 'wp-orders-nonce'),
      'Expected X-WP-Nonce request to derived /staff/orders endpoint'
    );

    // 1. Filter via status tab ('Processing') and inspect order #3002.
    const filteredRow = await client.eval(`(async () => {
      const tabs = Array.from(document.querySelectorAll('button[role="tab"]'));
      tabs.find((b) => b.textContent.trim() === 'Processing').click();
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const text = document.querySelector('tbody tr')?.textContent || '';
        if (text.includes('AUH-2026-3002')) return text;
        await new Promise((r) => setTimeout(r, 100));
      }
      return '';
    })()`);
    assert.match(filteredRow, /AUH-2026-3002/);
    assert.match(filteredRow, /USD 115\.50/);

    // 2. Open order detail drawer and verify inert background, deep-link URL, line items, and focus trap.
    const drawerState = await client.eval(`(async () => {
      document.querySelector('button[aria-label="Inspect details for AUH-2026-3002"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const dialog = document.querySelector('aside.drawer-panel[role="dialog"]');
      return {
        pathname: window.location.pathname,
        hasDialog: Boolean(dialog),
        ariaModal: dialog?.getAttribute('aria-modal'),
        skipInert: document.querySelector('.skip-link')?.hasAttribute('inert'),
        sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
        topNavInert: document.querySelector('admin-top-nav')?.hasAttribute('inert'),
        pageStackInert: document.querySelector('admin-orders-page > .page-stack')?.hasAttribute('inert'),
        text: dialog?.textContent || '',
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(drawerState.pathname, '/app/staff/orders/3002');
    assert.equal(drawerState.hasDialog, true);
    assert.equal(drawerState.ariaModal, 'true');
    assert.equal(drawerState.skipInert, true);
    assert.equal(drawerState.sidebarInert, true);
    assert.equal(drawerState.topNavInert, true);
    assert.equal(drawerState.pageStackInert, true);
    assert.match(drawerState.text, /SHU-AUH-003-SOLO/);
    assert.match(drawerState.text, /USD 115\.50/);
    assert.equal(drawerState.activeLabel, 'Close order details');

    for (let i = 0; i < 4; i++) {
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const insideDrawer = await client.eval(
        `Boolean(document.activeElement && document.querySelector('aside.drawer-panel')?.contains(document.activeElement))`
      );
      assert.equal(insideDrawer, true, 'Tab escaped order detail modal drawer into background');
    }

    // 3. Escape closes drawer, clears inert, and restores focus to Inspect button.
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    const afterClose = await client.eval(`(async () => {
      await new Promise((r) => setTimeout(r, 150));
      return {
        pathname: window.location.pathname,
        hasDialog: Boolean(document.querySelector('aside.drawer-panel[role="dialog"]')),
        sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(afterClose.pathname, '/app/staff/orders');
    assert.equal(afterClose.hasDialog, false);
    assert.equal(afterClose.sidebarInert, false);
    assert.equal(afterClose.activeLabel, 'Inspect details for AUH-2026-3002');

    // 4. Deep-link to missing order /app/staff/orders/99999 renders Not Found inside drawer.
    const notFoundLoad = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders/99999` });
    await notFoundLoad;
    const notFoundText = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const text = document.querySelector('aside.drawer-panel')?.textContent || '';
        if (text.includes('Order not found')) return text;
        await new Promise((r) => setTimeout(r, 100));
      }
      return '';
    })()`);
    assert.match(notFoundText, /Order not found/i);

    // 5. Real HTTP 403 from WP-003 endpoint renders Permission unavailable state.
    forceForbidden = true;
    const forbiddenLoad = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders` });
    await forbiddenLoad;
    const forbiddenText = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const text = document.querySelector('admin-data-table')?.textContent || '';
        if (text.includes('Permission unavailable')) return text;
        await new Promise((r) => setTimeout(r, 100));
      }
      return '';
    })()`);
    assert.match(forbiddenText, /Permission unavailable/i);
  } finally {
    client?.close();
    chrome.kill();
    server.close();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
});