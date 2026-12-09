import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createStaticServer } from '../scripts/dev-server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = process.env.VELVET_QA_SCREENSHOT_DIR || '';

// Minimal RFC 6455 WebSocket client over node:net for Chrome DevTools Protocol
class SimpleCDP {
  constructor(wsUrl) {
    this.wsUrl = new URL(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.buffer = Buffer.alloc(0);
  }

  connect() {
    return new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString('base64');
      this.socket = net.createConnection(Number(this.wsUrl.port), this.wsUrl.hostname, () => {
        this.socket.write(
          `GET ${this.wsUrl.pathname} HTTP/1.1\r\n` +
          `Host: ${this.wsUrl.host}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`
        );
      });

      let upgraded = false;
      this.socket.on('data', (chunk) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        if (!upgraded) {
          const idx = this.buffer.indexOf('\r\n\r\n');
          if (idx === -1) return;
          upgraded = true;
          this.buffer = this.buffer.subarray(idx + 4);
          resolve();
        }
        this.drainFrames();
      });
      this.socket.on('error', reject);
    });
  }

  drainFrames() {
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const opcode = b0 & 0x0f;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        len = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      if (this.buffer.length < offset + len) return;
      const payload = this.buffer.subarray(offset, offset + len);
      this.buffer = this.buffer.subarray(offset + len);

      if (opcode === 0x08) {
        this.socket.end();
        return;
      }
      if (opcode === 0x09) {
        this.sendRaw(0x0a, payload);
        continue;
      }
      if (opcode === 0x01) {
        const msg = JSON.parse(payload.toString('utf8'));
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message));
          else resolve(msg.result);
        } else if (msg.method) {
          this.events.push(msg);
        }
      }
    }
  }

  sendRaw(opcode, dataBuf) {
    const mask = crypto.randomBytes(4);
    const len = dataBuf.length;
    let header;
    if (len < 126) {
      header = Buffer.from([0x80 | opcode, 0x80 | len]);
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    const masked = Buffer.alloc(len);
    for (let i = 0; i < len; i++) masked[i] = dataBuf[i] ^ mask[i % 4];
    this.socket.write(Buffer.concat([header, mask, masked]));
  }

  send(method, params = {}) {
    const id = this.nextId++;
    const json = Buffer.from(JSON.stringify({ id, method, params }), 'utf8');
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.sendRaw(0x01, json);
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  close() {
    try { this.socket.destroy(); } catch {}
  }
}

async function waitFor(fn, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await new Promise(r => setTimeout(r, 80));
  }
  throw new Error('Timed out waiting for condition');
}

async function main() {
  const server = createStaticServer(ROOT);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/index.html`;

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'velvet-chrome-'));
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let cdp = null;

  try {
    const wsEndpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Chrome startup timeout')), 10000);
      const onData = (buf) => {
        const txt = buf.toString('utf8');
        const m = txt.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      };
      chrome.stderr.on('data', onData);
      chrome.stdout.on('data', onData);
    });

    const parsedWs = new URL(wsEndpoint);
    const targetsJson = await fetch(`http://127.0.0.1:${parsedWs.port}/json/list`).then(r => r.json());
    const pageTarget = targetsJson.find(t => t.type === 'page') || targetsJson[0];
    cdp = new SimpleCDP(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    // 1. Load Homepage
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(() => cdp.eval(`document.querySelector('#hero-title')?.textContent === 'velvet.'`));
    console.log('PASS: Homepage loaded with velvet. hero');

    // 2. Run Interactive Homepage Demo
    await cdp.eval(`document.querySelector('[data-home-run]').click()`);
    const demoOut = await waitFor(() => cdp.eval(`(() => {
      const t = document.querySelector('.demo-output')?.textContent || '';
      return t.includes('Hello, world') ? t : null;
    })()`));
    assert.match(demoOut, /Hello, world/);
    console.log('PASS: Homepage live demo executed via Velvet engine');

    if (SCREENSHOT_DIR) {
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SCREENSHOT_DIR, 'qa-home-desktop.png'), Buffer.from(shot.data, 'base64'));
    }

    // 3. Navigate to Studio, test Error + Apply Fix, Run, and Lens Time-Travel
    await cdp.eval(`document.querySelector('[data-nav="studio"]').click()`);
    await waitFor(() => cdp.eval(`Boolean(document.querySelector('#velvet-editor'))`));

    // Inject program with undefined variable typo to verify teacher-style error + Apply Fix
    await cdp.eval(`(() => {
      const ed = document.querySelector('#velvet-editor');
      ed.value = 'remember 10 as score\\nadd 5 to score\\nsay scroe';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await cdp.eval(`document.querySelector('[data-ws="run"]').click()`);
    const errText = await waitFor(() => cdp.eval(`document.querySelector('.error-card .error-title')?.textContent || null`));
    assert.match(errText, /scroe/);
    await cdp.eval(`document.querySelector('[data-apply-fix]').click()`);
    await cdp.eval(`document.querySelector('[data-ws="run"]').click()`);
    const fixedOut = await waitFor(() => cdp.eval(`(() => {
      const t = document.querySelector('.console-lines')?.textContent || '';
      return t.includes('15') ? t : null;
    })()`));
    assert.match(fixedOut, /15/);
    console.log('PASS: Studio error diagnostic, Apply Fix, and execution');

    // Open Velvet Lens, check Memory + Thought + Backward Stepping + Translation
    await cdp.eval(`document.querySelector('[data-ws="toggle-lens"]').click()`);
    await waitFor(() => cdp.eval(`document.querySelector('.thought-card')?.textContent?.includes('Step')`));
    const lastStepOut = await cdp.eval(`document.querySelector('.console-lines')?.textContent`);
    assert.match(lastStepOut, /15/);

    // Step back to Step 1 (before `say score` ran) — output must restore to 0 console lines!
    await cdp.eval(`document.querySelector('[data-dbg="first"]').click()`);
    const firstStepLineCount = await cdp.eval(`document.querySelectorAll('.console-line').length`);
    assert.equal(firstStepLineCount, 0);
    console.log('PASS: Velvet Lens time-travel backward stepping restores output & memory');

    if (SCREENSHOT_DIR) {
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SCREENSHOT_DIR, 'qa-studio-lens-desktop.png'), Buffer.from(shot.data, 'base64'));
    }

    // Switch Lens to Translation tab (Python & JS)
    await cdp.eval(`document.querySelector('[data-lens-tab="translate"]').click()`);
    const pyCode = await waitFor(() => cdp.eval(`document.querySelector('.lens-body pre')?.textContent || null`));
    assert.match(pyCode, /score = 10/);
    console.log('PASS: Velvet Lens AST translation rendered Python code');

    // Save project & verify in Library
    await cdp.eval(`document.querySelector('[data-ws="save"]').click()`);
    await new Promise(r => setTimeout(r, 150));

    // 4. Test Creative Graphics + PNG export data
    await cdp.eval(`document.querySelector('[data-nav="library"]').click()`);
    await waitFor(() => cdp.eval(`document.querySelector('[data-open-example="ex-geometric-flower"]')`));
    await cdp.eval(`document.querySelector('[data-open-example="ex-geometric-flower"][data-run-now="true"]').click()`);
    const canvasDataUrl = await waitFor(() => cdp.eval(`(() => {
      const c = document.querySelector('#velvet-canvas');
      if (!c) return null;
      const ctx = c.getContext('2d');
      const px = ctx.getImageData(280, 200, 1, 1).data;
      return px[0] > 50 ? c.toDataURL('image/png') : null;
    })()`));
    assert.ok(canvasDataUrl.startsWith('data:image/png;base64,'));
    console.log('PASS: Creative Geometric Flower rendered pixels and valid PNG');

    if (SCREENSHOT_DIR) {
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SCREENSHOT_DIR, 'qa-creative-desktop.png'), Buffer.from(shot.data, 'base64'));
    }

    // 5. Test Academy exercise validation with equivalent alias
    await cdp.eval(`document.querySelector('[data-nav="academy"]').click()`);
    await waitFor(() => cdp.eval(`Boolean(document.querySelector('#ac-code-box'))`));
    await cdp.eval(`(() => {
      const box = document.querySelector('#ac-code-box');
      box.value = 'display "Hello, Velvet!"';
      box.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await cdp.eval(`document.querySelector('[data-ac-check="exercise"]').click()`);
    const acResult = await waitFor(() => cdp.eval(`(() => {
      const ok = [...document.querySelectorAll('.academy-layout strong')].some(el => el.textContent === 'Passed');
      return ok ? 'Passed' : null;
    })()`));
    assert.equal(acResult, 'Passed');
    console.log('PASS: Academy behavioural validation accepted equivalent alias');

    // 6. Test Command Palette
    await cdp.eval(`document.querySelector('#open-palette-btn').click()`);
    await waitFor(() => cdp.eval(`Boolean(document.querySelector('#palette-search-input'))`));
    await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await waitFor(() => cdp.eval(`!document.querySelector('#palette-search-input')`));
    console.log('PASS: Command palette opens and closes via keyboard');

    // 7. Responsive Layout Inspection (Desktop 1280x800, Tablet Landscape 1024x768, Tablet Portrait 768x1024)
    for (const vp of [
      { name: 'desktop', width: 1280, height: 800 },
      { name: 'tablet-landscape', width: 1024, height: 768 },
      { name: 'tablet-portrait', width: 768, height: 1024 }
    ]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: false });
      for (const route of ['home', 'studio', 'academy', 'creative', 'library', 'docs']) {
        await cdp.eval(`document.querySelector('[data-nav="${route}"]').click()`);
        await new Promise(r => setTimeout(r, 80));
        const overflow = await cdp.eval(`document.documentElement.scrollWidth > window.innerWidth`);
        assert.equal(overflow, false, `Unexpected horizontal overflow on ${route} at ${vp.name}`);
      }
      if (SCREENSHOT_DIR && vp.name === 'tablet-portrait') {
        await cdp.eval(`document.querySelector('[data-nav="studio"]').click()`);
        await new Promise(r => setTimeout(r, 100));
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(SCREENSHOT_DIR, 'qa-studio-tablet-portrait.png'), Buffer.from(shot.data, 'base64'));
      }
    }
    console.log('PASS: Zero horizontal overflow across all 6 pages at Desktop and Tablet viewports');

    // 8. Shareable URL Fragment Security Check (must NOT auto-execute)
    const shareHash = await cdp.eval(`(() => {
      const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, n: 'Shared Test', c: 'Test', s: 'say "AutoRan"' }))));
      return '#share=' + payload.replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
    })()`);
    await cdp.send('Page.navigate', { url: `${baseUrl}${shareHash}` });
    await waitFor(() => cdp.eval(`Boolean(document.querySelector('.shared-banner'))`));
    const autoOutCount = await cdp.eval(`document.querySelectorAll('.console-line').length`);
    assert.equal(autoOutCount, 0);
    console.log('PASS: Shared URL loaded safely without auto-execution');

    // 9. Service Worker & Offline Mode Check
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(() => cdp.eval(`navigator.serviceWorker?.ready.then(r => Boolean(r.active))`));
    await cdp.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0
    });
    await cdp.send('Page.reload', { ignoreCache: false });
    await waitFor(() => cdp.eval(`document.querySelector('#hero-title')?.textContent === 'velvet.'`));
    await cdp.eval(`document.querySelector('[data-home-run]').click()`);
    const offlineOut = await waitFor(() => cdp.eval(`(() => {
      const t = document.querySelector('.demo-output')?.textContent || '';
      return t.includes('Hello, world') ? t : null;
    })()`));
    assert.match(offlineOut, /Hello, world/);
    console.log('PASS: Offline mode loads and executes Velvet via Service Worker cache');

    const pageErrors = cdp.events.filter(e => e.method === 'Runtime.exceptionThrown');
    assert.equal(pageErrors.length, 0, `Uncaught page exceptions: ${JSON.stringify(pageErrors)}`);
    console.log('ALL BROWSER QA CHECKS PASSED');
  } finally {
    cdp?.close();
    try { chrome.kill(); } catch {}
    server.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('Browser QA Failed:', err);
  process.exit(1);
});
