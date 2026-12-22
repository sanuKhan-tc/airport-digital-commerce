import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { access, readFile } from 'node:fs/promises';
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

test('mobile RTL drawer opens visibly, enforces inert when closed, and restores keyboard focus', async (t) => {
  const hasBuild = await exists(join(browserDir, 'index.html'));
  const browserPath = await findBrowser();

  if (!hasBuild || !browserPath) {
    t.skip('Skipping browser E2E test (requires built admin bundle and local Chromium/Chrome)');
    return;
  }

  const { server, port } = await startStaticServer();
  const debugPort = 9333 + Math.floor(Math.random() * 400);
  const chrome = spawn(
    browserPath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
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

    // Wait for Angular to bootstrap and render the mobile menu button + sidebar.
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

    // 1. Verify closed mobile drawer is inert and off-screen (P2).
    const closedState = await client.eval(`(() => {
      const aside = document.querySelector('aside.sidebar');
      const rect = aside.getBoundingClientRect();
      return {
        inert: aside.hasAttribute('inert'),
        ariaHidden: aside.getAttribute('aria-hidden'),
        right: Math.round(rect.right)
      };
    })()`);
    assert.equal(closedState.inert, true, 'Closed mobile drawer must have inert attribute');
    assert.equal(closedState.ariaHidden, 'true', 'Closed mobile drawer must have aria-hidden="true"');
    assert.ok(closedState.right <= 0, `Closed LTR drawer should be off-screen left, got right=${closedState.right}`);

    // 2. Verify keyboard Tab navigation skips links inside the closed inert drawer (P2).
    for (let i = 0; i < 6; i++) {
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const insideClosedDrawer = await client.eval(
        `Boolean(document.activeElement && document.querySelector('aside.sidebar')?.contains(document.activeElement))`
      );
      assert.equal(insideClosedDrawer, false, 'Keyboard focus entered closed mobile drawer');
    }

    // 3. Toggle RTL Preview and verify label + dir="rtl" + lang="en" (P2).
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

    // 4. Open mobile drawer in RTL and verify it is visibly on-screen and focused (P1 + P2).
    const rtlOpen = await client.eval(`(async () => {
      document.querySelector('button[aria-label="Open navigation menu"]').click();
      await new Promise((r) => setTimeout(r, 320));
      const aside = document.querySelector('aside.sidebar');
      const rect = aside.getBoundingClientRect();
      return {
        inert: aside.hasAttribute('inert'),
        role: aside.getAttribute('role'),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(rtlOpen.inert, false, 'Open mobile drawer must not be inert');
    assert.equal(rtlOpen.role, 'dialog', 'Open mobile drawer should expose dialog role');
    assert.ok(rtlOpen.left >= 0 && rtlOpen.right <= 390, `Open RTL drawer must be on-screen, got left=${rtlOpen.left}, right=${rtlOpen.right}`);
    assert.equal(rtlOpen.activeLabel, 'Close navigation menu', 'Opening mobile drawer must focus the close button');

    // 5. Press Escape to close drawer and verify focus returns to Open navigation menu button (P2).
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });

    const afterEscape = await client.eval(`(async () => {
      await new Promise((r) => setTimeout(r, 320));
      const aside = document.querySelector('aside.sidebar');
      const rect = aside.getBoundingClientRect();
      return {
        inert: aside.hasAttribute('inert'),
        left: Math.round(rect.left),
        activeLabel: document.activeElement?.getAttribute('aria-label') || ''
      };
    })()`);
    assert.equal(afterEscape.inert, true, 'Closed RTL drawer must be inert again');
    assert.ok(afterEscape.left >= 390, `Closed RTL drawer should slide off-screen right, got left=${afterEscape.left}`);
    assert.equal(afterEscape.activeLabel, 'Open navigation menu', 'Closing mobile drawer must restore focus to menu button');
  } finally {
    client?.close();
    chrome.kill();
    server.close();
  }
});
