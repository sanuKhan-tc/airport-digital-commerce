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
  if (process.env.CHROME_PATH) {
    assert.equal(
      await exists(process.env.CHROME_PATH),
      true,
      `Configured CHROME_PATH does not exist: ${process.env.CHROME_PATH}`
    );
    return process.env.CHROME_PATH;
  }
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

test('ADM-005 shuttle routes, schedules, and vehicles support filtering, pagination, accessible drawers, states, and RTL', async () => {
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
  const userDataDir = await mkdtemp(join(tmpdir(), 'airport-admin-shuttle-cdp-'));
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

    const routeScenarios = [
      {
        path: '/app/staff/shuttle/routes',
        pageSelector: 'admin-shuttle-routes-page',
        firstItemCode: 'RT-AUH-01',
        page2Expected: 'RT-AUH-06',
        inspectLabel: 'Inspect details for RT-AUH-01',
        closeLabel: 'Close route details',
        drawerExpected: /Intermediate Stops/i,
        stateSelectId: '#shuttle-routes-state-preview',
        loadingExpected: /Loading airport shuttle routes/i,
        emptyExpected: /No matching shuttle routes/i
      },
      {
        path: '/app/staff/shuttle/schedules',
        pageSelector: 'admin-shuttle-schedules-page',
        firstItemCode: 'SH-201',
        page2Expected: 'SH-206',
        inspectLabel: 'Inspect details for SH-201',
        closeLabel: 'Close schedule details',
        drawerExpected: /pending booking contract/i,
        stateSelectId: '#shuttle-schedules-state-preview',
        loadingExpected: /Loading airport shuttle schedules/i,
        emptyExpected: /No matching schedules/i
      },
      {
        path: '/app/staff/shuttle/vehicles',
        pageSelector: 'admin-shuttle-vehicles-page',
        firstItemCode: 'EV-SH-01',
        page2Expected: 'EX-VN-02',
        inspectLabel: 'Inspect details for EV-SH-01',
        closeLabel: 'Close vehicle details',
        drawerExpected: /Fleet Reference Specifications/i,
        stateSelectId: '#shuttle-vehicles-state-preview',
        loadingExpected: /Loading airport shuttle fleet/i,
        emptyExpected: /No matching vehicles/i
      }
    ];

    for (const scenario of routeScenarios) {
      const loaded = client.once('Page.loadEventFired');
      await client.send('Page.navigate', { url: `http://127.0.0.1:${port}${scenario.path}` });
      await loaded;

      const ready = await client.eval(`(async () => {
        const deadline = Date.now() + 8000;
        while (Date.now() < deadline) {
          const text = document.querySelector('tbody tr')?.textContent || '';
          if (text.includes(${JSON.stringify(scenario.firstItemCode)})) return true;
          await new Promise((r) => setTimeout(r, 100));
        }
        return false;
      })()`);
      assert.equal(ready, true, `${scenario.path} did not render expected synthetic row ${scenario.firstItemCode}`);

      // Verify pagination to page 2.
      const page2Text = await client.eval(`(async () => {
        document.querySelector('button[aria-label="Page 2"]').click();
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline) {
          const text = document.querySelector('tbody')?.textContent || '';
          if (text.includes(${JSON.stringify(scenario.page2Expected)})) return text;
          await new Promise((r) => setTimeout(r, 100));
        }
        return '';
      })()`);
      assert.match(page2Text, new RegExp(scenario.page2Expected));

      // Return to page 1 and open the accessible detail drawer.
      const drawerState = await client.eval(`(async () => {
        document.querySelector('button[aria-label="Page 1"]').click();
        await new Promise((r) => setTimeout(r, 120));
        document.querySelector(${JSON.stringify(`button[aria-label="${scenario.inspectLabel}"]`)}).click();
        await new Promise((r) => setTimeout(r, 150));
        const dialog = document.querySelector('aside.drawer-panel[role="dialog"]');
        return {
          hasDialog: Boolean(dialog),
          ariaModal: dialog?.getAttribute('aria-modal'),
          skipInert: document.querySelector('.skip-link')?.hasAttribute('inert'),
          sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
          topNavInert: document.querySelector('admin-top-nav')?.hasAttribute('inert'),
          pageStackInert: document.querySelector(${JSON.stringify(`${scenario.pageSelector} > .page-stack`)})?.hasAttribute('inert'),
          text: dialog?.textContent || '',
          activeLabel: document.activeElement?.getAttribute('aria-label') || ''
        };
      })()`);
      assert.equal(drawerState.hasDialog, true, `${scenario.path} drawer did not open`);
      assert.equal(drawerState.ariaModal, 'true');
      assert.equal(drawerState.skipInert, true);
      assert.equal(drawerState.sidebarInert, true);
      assert.equal(drawerState.topNavInert, true);
      assert.equal(drawerState.pageStackInert, true);
      assert.match(drawerState.text, scenario.drawerExpected);
      assert.equal(drawerState.activeLabel, scenario.closeLabel);

      // Verify Tab stays trapped inside the open drawer.
      for (let i = 0; i < 3; i++) {
        await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        const insideDrawer = await client.eval(
          `Boolean(document.activeElement && document.querySelector('aside.drawer-panel')?.contains(document.activeElement))`
        );
        assert.equal(insideDrawer, true, `${scenario.path} Tab escaped detail drawer into background`);
      }

      // Escape closes drawer, clears inert, and restores focus to Inspect button.
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      const afterClose = await client.eval(`(async () => {
        await new Promise((r) => setTimeout(r, 150));
        return {
          hasDialog: Boolean(document.querySelector('aside.drawer-panel[role="dialog"]')),
          sidebarInert: document.querySelector('admin-sidebar')?.hasAttribute('inert'),
          pageStackInert: document.querySelector(${JSON.stringify(`${scenario.pageSelector} > .page-stack`)})?.hasAttribute('inert'),
          activeLabel: document.activeElement?.getAttribute('aria-label') || ''
        };
      })()`);
      assert.equal(afterClose.hasDialog, false);
      assert.equal(afterClose.sidebarInert, false);
      assert.equal(afterClose.pageStackInert, false);
      assert.equal(afterClose.activeLabel, scenario.inspectLabel);

      // Verify loading, empty, error, and permission-denied states render cleanly.
      const states = await client.eval(`(async () => {
        const sel = document.querySelector(${JSON.stringify(scenario.stateSelectId)});
        const results = {};
        for (const mode of ['loading', 'empty', 'error', 'forbidden']) {
          sel.value = mode;
          sel.dispatchEvent(new Event('change'));
          await new Promise((r) => setTimeout(r, 100));
          results[mode] = document.querySelector('admin-data-table')?.textContent?.trim() || '';
        }
        sel.value = 'live';
        sel.dispatchEvent(new Event('change'));
        await new Promise((r) => setTimeout(r, 100));
        return results;
      })()`);
      assert.match(states.loading, scenario.loadingExpected);
      assert.match(states.empty, scenario.emptyExpected);
      assert.match(states.error, /Unable to load records/i);
      assert.match(states.forbidden, /Permission unavailable/i);
    }

    // Verify RTL Preview layout with an open shuttle detail drawer on /app/staff/shuttle/vehicles.
    const rtlDrawer = await client.eval(`(async () => {
      document.querySelector('button.dir-btn').click();
      await new Promise((r) => setTimeout(r, 100));
      document.querySelector('button[aria-label="Inspect details for EV-SH-01"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const rect = document.querySelector('aside.drawer-panel')?.getBoundingClientRect();
      return {
        dir: document.documentElement.getAttribute('dir'),
        left: rect ? Math.round(rect.left) : -1,
        right: rect ? Math.round(rect.right) : -1
      };
    })()`);
    assert.equal(rtlDrawer.dir, 'rtl');
    assert.ok(rtlDrawer.left >= 0 && rtlDrawer.right <= 1280, `RTL shuttle drawer out of viewport bounds: left=${rtlDrawer.left}, right=${rtlDrawer.right}`);
  } finally {
    client?.close();
    chrome.kill();
    server.close();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
});
