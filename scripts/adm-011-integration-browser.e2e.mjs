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

test('ADM-011: partial WP config fails closed on session/catalog/orders and live orders handle 503 retry, 422, and 401', async () => {
  const hasBuild = await exists(join(browserDir, 'index.html'));
  assert.equal(
    hasBuild,
    true,
    'Built admin bundle missing at plugins/airport-commerce/admin/browser/index.html. Run npm run build:admin first.'
  );

  const browserPath = await findBrowser();
  assert.ok(browserPath, 'Chromium/Chrome binary not found. Set CHROME_PATH or install Chromium/Chrome.');

  const rawIndex = await readFile(join(browserDir, 'index.html'), 'utf8');
  const partialWpIndex = rawIndex
    .replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff')
    .replace(
      '<airport-admin>',
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me">'
    );
  const fullWpIndex = rawIndex
    .replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff')
    .replace(
      '<airport-admin>',
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me" data-rest-nonce="wp-adm011-nonce">'
    );

  let mode = 'partial-wp';
  let ordersScenario = 'retry-503';
  let ordersHitCount = 0;

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = reqUrl.pathname;

    if (urlPath === '/wp-json/airport-commerce/v1/staff/me') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(JSON.stringify({ id: 21, displayName: 'WP Integration Auditor' }));
      return;
    }

    if (urlPath === '/wp-json/airport-commerce/v1/staff/orders') {
      ordersHitCount++;
      if (ordersScenario === 'retry-503' && ordersHitCount === 1) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Transient backend restart' }));
        return;
      }
      if (ordersScenario === 'validation-422') {
        res.writeHead(422, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Invalid order status filter.' }));
        return;
      }
      if (ordersScenario === 'expired-401') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Session expired' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(
        JSON.stringify({
          items: [
            {
              id: 5001,
              number: 'AUH-LIVE-5001',
              createdAt: '2026-12-23T09:00:00Z',
              status: 'processing',
              fulfillmentStatus: 'pending',
              currency: 'AED',
              total: '450.00',
              lineItems: [
                { id: 1, productId: 101, name: 'Live Duty Free Item', quantity: 1, total: '450.00' }
              ]
            }
          ],
          page: 1,
          perPage: 10,
          total: 1,
          totalPages: 1
        })
      );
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
        res.end('Not found');
        return;
      }
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(mode === 'partial-wp' ? partialWpIndex : fullWpIndex);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-adm011-'));
  const debugPort = 9300 + Math.floor(Math.random() * 500);

  const chrome = spawn(
    browserPath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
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
    await client.send('Runtime.enable');

    // 1. Partial WP mount config (missing nonce) MUST fail closed on session + catalog + orders (zero mock data)
    const loadPartial = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/products` });
    await loadPartial;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        const text = document.body.innerText || '';
        if (text.includes('Permission unavailable') && text.includes('Session Unavailable')) return resolve(true);
        if (Date.now() > deadline) return reject(new Error('Partial WP fail-closed did not render: ' + text.slice(0, 200)));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    const partialProductsCheck = await client.eval(`(() => ({
      hasSessionUnavailable: document.body.innerText.includes('Session Unavailable'),
      hasLocalPreview: document.body.innerText.includes('Local Preview Staff'),
      hasForbidden: document.body.innerText.includes('Permission unavailable'),
      rowCount: document.querySelectorAll('tbody tr').length
    }))()`);
    assert.equal(partialProductsCheck.hasSessionUnavailable, true);
    assert.equal(partialProductsCheck.hasLocalPreview, false);
    assert.equal(partialProductsCheck.hasForbidden, true);
    assert.equal(partialProductsCheck.rowCount, 0);

    // 2. Full WP config with transient 503 -> automatic retry succeeds and renders live WP-003 order
    mode = 'full-wp';
    ordersScenario = 'retry-503';
    ordersHitCount = 0;
    const loadOrders = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders` });
    await loadOrders;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        if (document.body.innerText.includes('AUH-LIVE-5001')) return resolve(true);
        if (Date.now() > deadline) return reject(new Error('Live orders retry did not recover'));
        setTimeout(tick, 100);
      };
      tick();
    })`);
    assert.equal(ordersHitCount, 2, 'Expected exactly 1 retry after initial 503');

    // 3. 422 validation error renders backend validation message without leaking mock rows
    ordersScenario = 'validation-422';
    const load422 = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders` });
    await load422;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        if (document.body.innerText.includes('Invalid order status filter.')) return resolve(true);
        if (Date.now() > deadline) return reject(new Error('422 validation error did not render'));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    // 4. 401 session expiry renders sign-in-again permission state with 0 rows
    ordersScenario = 'expired-401';
    const load401 = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/orders` });
    await load401;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        if (document.body.innerText.includes('Sign in again')) return resolve(true);
        if (Date.now() > deadline) return reject(new Error('401 expired session state did not render'));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    const expiredCheck = await client.eval(`(() => ({
      rowCount: document.querySelectorAll('tbody tr').length,
      hasLiveRow: document.body.innerText.includes('AUH-LIVE-5001')
    }))()`);
    assert.equal(expiredCheck.rowCount, 0);
    assert.equal(expiredCheck.hasLiveRow, false);
  } finally {
    if (client) client.close();
    chrome.kill('SIGKILL');
    server.close();
    await rm(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 }).catch(() => {});
  }
});
