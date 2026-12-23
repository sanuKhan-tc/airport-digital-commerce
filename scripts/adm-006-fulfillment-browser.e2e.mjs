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

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json'
};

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
      // Retry until Chromium starts listening.
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for headless browser DevTools endpoint');
}

test('ADM-006: category fulfillment queues filter, open RTL drawer with inert focus trap, render states, and fail closed in WP', async () => {
  const hasBuild = await exists(join(browserDir, 'index.html'));
  assert.equal(
    hasBuild,
    true,
    'Built admin bundle missing at plugins/airport-commerce/admin/browser/index.html. Run npm run build:admin first.'
  );

  const browserPath = await findBrowser();
  assert.ok(browserPath, 'Chromium/Chrome binary not found. Set CHROME_PATH or install Chromium/Chrome.');

  const rawIndex = await readFile(join(browserDir, 'index.html'), 'utf8');
  const localIndex = rawIndex.replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff');
  const wpFailClosedIndex = rawIndex
    .replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff')
    .replace(
      '<airport-admin>',
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me" data-rest-nonce="wp-fulfillment-nonce">'
    );

  let serveWpSession = false;

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = reqUrl.pathname;

    if (urlPath === '/wp-json/airport-commerce/v1/staff/me') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(JSON.stringify({ id: 7, displayName: 'WP Ops Reviewer' }));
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
    res.end(serveWpSession ? wpFailClosedIndex : localIndex);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const debugPort = 9333 + Math.floor(Math.random() * 400);
  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-admin-adm006-cdp-'));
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
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/fulfillment` });
    await loaded;

    const ready = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const text = document.querySelector('tbody tr')?.textContent || '';
        if (text.includes('FUL-DF-6001')) return true;
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    })()`);
    assert.equal(ready, true, 'Category fulfillment queues table failed to render');

    // 1. Filter by category queue tab ('Airport Shuttle').
    const filteredRow = await client.eval(`(async () => {
      const tabs = Array.from(document.querySelectorAll('button[role="tab"]'));
      tabs.find((b) => b.textContent.trim() === 'Airport Shuttle').click();
      await new Promise((r) => setTimeout(r, 150));
      return document.querySelector('tbody tr')?.textContent || '';
    })()`);
    assert.match(filteredRow, /FUL-SHU-6002/);
    assert.match(filteredRow, /Processing/);
    assert.match(filteredRow, /Dispatched/);

    // 2. Toggle RTL Preview and open deep-linked detail drawer for FUL-SHU-6002.
    const drawerState = await client.eval(`(async () => {
      document.querySelector('button.dir-btn').click();
      await new Promise((r) => setTimeout(r, 100));
      document.querySelector('button[aria-label="Inspect fulfillment item FUL-SHU-6002"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const dialog = document.querySelector('aside.drawer-panel[role="dialog"]');
      const rect = dialog?.getBoundingClientRect();
      return {
        dir: document.documentElement.getAttribute('dir'),
        pathname: window.location.pathname,
        hasDialog: Boolean(dialog),
        ariaModal: dialog?.getAttribute('aria-modal'),
        left: rect ? Math.round(rect.left) : -1,
        right: rect ? Math.round(rect.right) : -1,
        skipInert: document.querySelector('.skip-link')?.hasAttribute('inert'),
        sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
        topNavInert: document.querySelector('admin-top-nav')?.hasAttribute('inert'),
        pageStackInert: document.querySelector('admin-fulfillment-page > .page-stack')?.hasAttribute('inert'),
        text: dialog?.textContent || '',
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(drawerState.dir, 'rtl');
    assert.equal(drawerState.pathname, '/app/staff/fulfillment/6002');
    assert.equal(drawerState.hasDialog, true);
    assert.equal(drawerState.ariaModal, 'true');
    assert.ok(drawerState.left >= 0 && drawerState.right <= 1280);
    assert.equal(drawerState.skipInert, true);
    assert.equal(drawerState.sidebarInert, true);
    assert.equal(drawerState.topNavInert, true);
    assert.equal(drawerState.pageStackInert, true);
    assert.match(drawerState.text, /WooCommerce Order Status/);
    assert.match(drawerState.text, /Proposed Airport Fulfillment/);
    assert.equal(drawerState.activeLabel, 'Close fulfillment details');

    // 3. Tab focus stays contained inside open fulfillment detail drawer.
    for (let i = 0; i < 4; i++) {
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const insideDrawer = await client.eval(
        `Boolean(document.activeElement && document.querySelector('aside.drawer-panel')?.contains(document.activeElement))`
      );
      assert.equal(insideDrawer, true, 'Tab escaped fulfillment detail drawer into background');
    }

    // 4. Escape closes drawer, clears inert, and restores focus to Inspect button.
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
    assert.equal(afterClose.pathname, '/app/staff/fulfillment');
    assert.equal(afterClose.hasDialog, false);
    assert.equal(afterClose.sidebarInert, false);
    assert.equal(afterClose.activeLabel, 'Inspect fulfillment item FUL-SHU-6002');

    // 5. Verify loading, empty, error, and forbidden states render cleanly.
    const states = await client.eval(`(async () => {
      const sel = document.querySelector('#fulfillment-state-preview');
      const results = {};
      for (const mode of ['loading', 'empty', 'error', 'forbidden']) {
        sel.value = mode;
        sel.dispatchEvent(new Event('change'));
        await new Promise((r) => setTimeout(r, 100));
        results[mode] = document.querySelector('admin-data-table')?.textContent?.trim() || '';
      }
      return results;
    })()`);
    assert.match(states.loading, /Loading category fulfillment queues/i);
    assert.match(states.empty, /No matching fulfillment items/i);
    assert.match(states.error, /Unable to load records/i);
    assert.match(states.forbidden, /Permission unavailable/i);

    // 6. WordPress-hosted session WITHOUT data-fulfillment-url must FAIL CLOSED.
    serveWpSession = true;
    const wpLoad = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/fulfillment` });
    await wpLoad;
    const failClosed = await client.eval(`(async () => {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const text = document.querySelector('admin-data-table')?.textContent || '';
        if (text.includes('Permission unavailable')) {
          return { text, rowCount: document.querySelectorAll('tbody tr').length };
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return { text: '', rowCount: -1 };
    })()`);
    assert.match(failClosed.text, /Permission unavailable/i);
    assert.match(failClosed.text, /Failing closed/i);
    assert.equal(failClosed.rowCount, 0, 'Fail-closed WordPress session must never render mock fulfillment rows');
  } finally {
    client?.close();
    chrome.kill();
    server.close();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
});
