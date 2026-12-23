import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { access, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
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

test('ADM-010: lazy chunks reduce initial bundle, routes update title/a11y/RTL pagination, and shuttle fails closed in WP', async () => {
  const hasBuild = await exists(join(browserDir, 'index.html'));
  assert.equal(
    hasBuild,
    true,
    'Built admin bundle missing at plugins/airport-commerce/admin/browser/index.html. Run npm run build:admin first.'
  );

  // Verify route-level code splitting produced lazy JS chunks and reduced main bundle below 450 kB raw
  const files = await readdir(browserDir);
  const mainFile = files.find((f) => /^main-.*\.js$/.test(f));
  const lazyChunks = files.filter((f) => /^chunk-.*\.js$/.test(f));
  assert.ok(mainFile, 'Expected hashed main-*.js bundle');
  assert.ok(lazyChunks.length >= 5, `Expected lazy route chunks in build output, found ${lazyChunks.length}`);
  const mainStats = await stat(join(browserDir, mainFile));
  assert.ok(
    mainStats.size < 450 * 1024,
    `Expected lazy-loaded main bundle under 450 kB raw (baseline was 619.85 kB), got ${(mainStats.size / 1024).toFixed(1)} kB`
  );

  const browserPath = await findBrowser();
  assert.ok(browserPath, 'Chromium/Chrome binary not found. Set CHROME_PATH or install Chromium/Chrome.');

  const rawIndex = await readFile(join(browserDir, 'index.html'), 'utf8');
  const localIndex = rawIndex.replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff');
  const wpFailClosedIndex = rawIndex
    .replaceAll('__AIRPORT_ADMIN_ASSETS__', '/app/staff')
    .replace(
      '<airport-admin>',
      '<airport-admin data-session-url="/wp-json/airport-commerce/v1/staff/me" data-rest-nonce="wp-adm010-nonce">'
    );

  let serveWpSession = false;

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = reqUrl.pathname;

    if (urlPath === '/wp-json/airport-commerce/v1/staff/me') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(JSON.stringify({ id: 12, displayName: 'WP Perf Auditor' }));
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
  const rootUrl = `http://127.0.0.1:${port}/app/staff/`;

  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-adm010-'));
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

    // 1. Load lazy Dashboard route & verify document.title
    const loadDone = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: rootUrl });
    await loadDone;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        if (document.title.includes('Dashboard') && document.body.innerText.includes('Synthetic & Proposed')) {
          return resolve(true);
        }
        if (Date.now() > deadline) return reject(new Error('Lazy dashboard did not render: ' + document.title));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    // 2. Navigate via sidebar to lazy Promotions route & verify title, aria-sort, scrollable region, and RTL chevron mirror
    await client.eval(`(() => {
      const link = Array.from(document.querySelectorAll('a.nav-link'))
        .find((el) => el.textContent?.includes('Promotions'));
      link?.click();
    })()`);

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        if (document.title.includes('Promotions') && document.querySelectorAll('tbody tr').length >= 6) {
          return resolve(true);
        }
        if (Date.now() > deadline) return reject(new Error('Lazy promotions route did not render: ' + document.title));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    const a11yCheck = await client.eval(`(async () => {
      const scrollRegion = document.querySelector('.table-scroll');
      const headers = Array.from(document.querySelectorAll('thead th'));
      const nonSortableHeader = headers.find((th) => !th.querySelector('button.sort-btn'));
      const sortableHeader = headers.find((th) => th.querySelector('button.sort-btn'));
      const sizeSelect = document.querySelector('select.size-select');

      // Toggle RTL Preview and verify chevron mirroring
      const dirBtn = document.querySelector('.dir-btn');
      dirBtn?.click();
      await new Promise((r) => setTimeout(r, 120));
      const chevron = document.querySelector('.nav-chevron');
      const rtlTransform = chevron ? getComputedStyle(chevron).transform : 'none';

      return {
        title: document.title,
        scrollRole: scrollRegion?.getAttribute('role'),
        scrollTabIndex: scrollRegion?.getAttribute('tabindex'),
        nonSortableAriaSort: nonSortableHeader?.getAttribute('aria-sort'),
        sortableAriaSort: sortableHeader?.getAttribute('aria-sort'),
        selectId: sizeSelect?.getAttribute('id') || '',
        rtlDir: document.documentElement.getAttribute('dir'),
        rtlChevronTransform: rtlTransform
      };
    })()`);

    assert.equal(a11yCheck.title, 'Promotions · Airport Staff');
    assert.equal(a11yCheck.scrollRole, 'region');
    assert.equal(a11yCheck.scrollTabIndex, '0');
    assert.equal(a11yCheck.nonSortableAriaSort, null);
    assert.equal(a11yCheck.sortableAriaSort, 'none');
    assert.match(a11yCheck.selectId, /^admin-page-size-\d+$/);
    assert.equal(a11yCheck.rtlDir, 'rtl');
    assert.notEqual(a11yCheck.rtlChevronTransform, 'none');

    // 3. Verify ADM-005 Shuttle Routes fails closed inside a WordPress-hosted session
    serveWpSession = true;
    const wpLoad = client.once('Page.loadEventFired');
    await client.send('Page.navigate', { url: `http://127.0.0.1:${port}/app/staff/shuttle/routes` });
    await wpLoad;

    await client.eval(`new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        const text = document.body.innerText || '';
        if (text.includes('Live shuttle operations backend contract is not approved yet')) {
          return resolve(true);
        }
        if (Date.now() > deadline) return reject(new Error('Shuttle WP fail-closed state did not render'));
        setTimeout(tick, 100);
      };
      tick();
    })`);

    const wpShuttleCheck = await client.eval(`(() => ({
      rowCount: document.querySelectorAll('tbody tr').length,
      hasSyntheticCode: document.body.innerText.includes('AUH-EXP-01')
    }))()`);
    assert.equal(wpShuttleCheck.rowCount, 0);
    assert.equal(wpShuttleCheck.hasSyntheticCode, false);
  } finally {
    if (client) client.close();
    chrome.kill('SIGKILL');
    server.close();
    await rm(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 }).catch(() => {});
  }
});
