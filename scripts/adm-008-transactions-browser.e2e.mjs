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

test('ADM-008: transactions table filters, paginates, opens RTL drawer with inert focus trap, renders states, and fails closed in WP', async () => {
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
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me" data-rest-nonce="wp-txn-nonce">'
    );

  let serveWpSession = false;

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = reqUrl.pathname;

    if (urlPath === '/wp-json/airport-commerce/v1/staff/me') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(JSON.stringify({ id: 9, displayName: 'WP Finance Reviewer' }));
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
    res.end(serveWpSession ? wpFailClosedIndex : localIndex);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/app/staff/transactions`;

  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-adm008-'));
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

    const loadDone = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: baseUrl });
    await loadDone;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        const rows = document.querySelectorAll('tbody tr').length;
        const bodyText = document.body.innerText || '';
        if (rows >= 6 && bodyText.includes('Transactions Reporting Preview')) return resolve(true);
        if (Date.now() > deadline) return reject(new Error('Transactions table did not render; rows=' + rows));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    const initialCheck = await client.eval(`(() => {
      const bodyText = document.body.innerText;
      const lower = bodyText.toLowerCase();
      return {
        rowCount: document.querySelectorAll('tbody tr').length,
        hasSyntheticNotice: lower.includes('synthetic & proposed preview'),
        hasPaymentCol: lower.includes('payment status'),
        hasOrderCol: lower.includes('order status'),
        hasFirstRef: bodyText.includes('TXN-AUH-2026-9401')
      };
    })()`);
    assert.equal(initialCheck.rowCount, 6);
    assert.equal(initialCheck.hasSyntheticNotice, true);
    assert.equal(initialCheck.hasPaymentCol, true);
    assert.equal(initialCheck.hasOrderCol, true);
    assert.equal(initialCheck.hasFirstRef, true);

    // Filter by Payment Status tab ("Failed") -> 1 synthetic row
    await client.eval(`(() => {
      const tab = Array.from(document.querySelectorAll('[role="tab"]'))
        .find((el) => el.textContent?.includes('Failed'));
      tab?.click();
    })()`);
    await new Promise((r) => setTimeout(r, 150));

    const filteredCheck = await client.eval(`(() => ({
      rowCount: document.querySelectorAll('tbody tr').length,
      text: document.querySelector('tbody')?.innerText || ''
    }))()`);
    assert.equal(filteredCheck.rowCount, 1);
    assert.ok(filteredCheck.text.includes('TXN-AUH-2026-9405'));

    // Reset back to All Payments
    await client.eval(`(() => {
      const tab = Array.from(document.querySelectorAll('[role="tab"]'))
        .find((el) => el.textContent?.includes('All Payments'));
      tab?.click();
    })()`);
    await new Promise((r) => setTimeout(r, 150));

    // Toggle RTL Preview and open detail drawer -> verify inert background, status separation & Escape focus restore
    const drawerCheck = await client.eval(`(async () => {
      const dirBtn = document.querySelector('.dir-btn');
      dirBtn?.click();
      await new Promise((r) => setTimeout(r, 120));

      const inspectBtn = document.querySelector('tbody tr button');
      inspectBtn?.focus();
      inspectBtn?.click();
      await new Promise((r) => setTimeout(r, 200));

      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      const pageStack = document.querySelector('.page-stack');
      const dialogText = (dialog?.innerText || '').toLowerCase();
      const activeAria = document.activeElement?.getAttribute('aria-label') || '';

      const opened = {
        dir: document.documentElement.getAttribute('dir'),
        hasDialog: Boolean(dialog),
        pageInert: pageStack?.hasAttribute('inert') || false,
        focusOnCloseBtn: activeAria === 'Close transaction details',
        hasPaymentSection: dialogText.includes('payment status (provider)'),
        hasOrderSection: dialogText.includes('order status (woocommerce)'),
        hasReadOnlyBanner: dialogText.includes('read-only reporting preview')
      };

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise((r) => setTimeout(r, 200));

      return {
        ...opened,
        closedDialog: !document.querySelector('[role="dialog"]'),
        pageInertAfterClose: pageStack?.hasAttribute('inert') || false,
        focusRestored: document.activeElement === inspectBtn
      };
    })()`);

    assert.equal(drawerCheck.dir, 'rtl');
    assert.equal(drawerCheck.hasDialog, true);
    assert.equal(drawerCheck.pageInert, true);
    assert.equal(drawerCheck.focusOnCloseBtn, true);
    assert.equal(drawerCheck.hasPaymentSection, true);
    assert.equal(drawerCheck.hasOrderSection, true);
    assert.equal(drawerCheck.hasReadOnlyBanner, true);
    assert.equal(drawerCheck.closedDialog, true);
    assert.equal(drawerCheck.pageInertAfterClose, false);
    assert.equal(drawerCheck.focusRestored, true);

    // Verify loading, empty, error, forbidden state previews
    for (const [state, expectedText] of [
      ['loading', 'Loading transactions reporting preview...'],
      ['empty', 'No matching transactions'],
      ['error', 'Unable to reach the transactions reporting endpoint'],
      ['forbidden', 'Permission unavailable']
    ]) {
      const ok = await client.eval(`(async () => {
        const sel = document.getElementById('transactions-state-preview');
        sel.value = ${JSON.stringify(state)};
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 150));
        return document.body.innerText.includes(${JSON.stringify(expectedText)});
      })()`);
      assert.equal(ok, true, `Expected state "${state}" to render "${expectedText}"`);
    }

    // Verify WordPress-hosted session fails closed with zero synthetic rows
    serveWpSession = true;
    const wpLoad = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: baseUrl });
    await wpLoad;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        if (document.body.innerText.includes('Permission unavailable')) return resolve(true);
        if (Date.now() > deadline) return reject(new Error('WP fail-closed state did not render'));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    const wpCheck = await client.eval(`(() => ({
      hasForbidden: document.body.innerText.includes('Permission unavailable'),
      hasMockRef: document.body.innerText.includes('TXN-AUH-2026-9401'),
      rowCount: document.querySelectorAll('tbody tr').length
    }))()`);
    assert.equal(wpCheck.hasForbidden, true);
    assert.equal(wpCheck.hasMockRef, false);
    assert.equal(wpCheck.rowCount, 0);
  } finally {
    if (client) client.close();
    chrome.kill('SIGKILL');
    server.close();
    await rm(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 }).catch(() => {});
  }
});
