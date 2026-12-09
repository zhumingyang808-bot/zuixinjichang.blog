import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const distDir = path.resolve('dist');
const outDir = path.resolve(
  'C:/Users/Lenovo/.gemini/antigravity/brain/0085b698-c3d0-46b4-9420-436ca359e139/screenshots'
);
fs.mkdirSync(outDir, { recursive: true });

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.pf_meta': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(distDir, urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    const nf = path.join(distDir, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : '404');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  res.end(fs.readFileSync(filePath));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

const userDataDir = path.resolve('.edge-cdp-tmp');
fs.rmSync(userDataDir, { recursive: true, force: true });

const edgeProc = spawn(edgePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--remote-debugging-port=9229',
  `--user-data-dir=${userDataDir}`,
  'about:blank',
]);

async function waitForCdp() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:9229/json/list');
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('CDP did not start');
}

const wsUrl = await waitForCdp();
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));

let msgId = 1;
const pending = new Map();
const consoleErrors = [];
const failedRequests = [];

ws.addEventListener('message', (ev) => {
  const data = JSON.parse(ev.data);
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(data.error.message));
    else resolve(data.result);
  } else if (data.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(data.params?.exceptionDetails?.text || 'Runtime error');
  } else if (data.method === 'Network.loadingFailed') {
    if (!data.params?.canceled) failedRequests.push(data.params?.errorText || 'Network fail');
  }
});

function cdp(method, params = {}) {
  const id = msgId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Network.enable');

async function goto(urlPath) {
  await cdp('Page.navigate', { url: `${baseUrl}${urlPath}` });
  for (let i = 0; i < 40; i++) {
    const state = await evalJs('document.readyState');
    if (state === 'complete') break;
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 250));
}

async function evalJs(expression) {
  const res = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return res.result?.value;
}

async function setViewport(width, height) {
  await cdp('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 768,
  });
  await new Promise((r) => setTimeout(r, 120));
}

async function screenshot(filename, fullPage = false) {
  const params = { format: 'png' };
  if (fullPage) {
    const metrics = await cdp('Page.getLayoutMetrics');
    const contentHeight = Math.ceil(metrics.cssContentSize?.height || metrics.contentSize?.height || 900);
    const width = Math.ceil(metrics.cssContentSize?.width || metrics.contentSize?.width || 1440);
    await cdp('Emulation.setDeviceMetricsOverride', {
      width,
      height: Math.min(contentHeight, 12000),
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
    await new Promise((r) => setTimeout(r, 150));
  }
  const { data } = await cdp('Page.captureScreenshot', params);
  fs.writeFileSync(path.join(outDir, filename), Buffer.from(data, 'base64'));
}

try {
  // 1. Capture 11 screenshots
  await setViewport(1440, 900);
  await goto('/');
  await screenshot('03-hero-desktop.png', false);
  await screenshot('01-home-desktop-full.png', true);

  await setViewport(1440, 900);
  await goto('/');
  await evalJs(`document.querySelector('.nav-item .nav-chevron')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  await screenshot('10-nav-dropdown.png', false);

  await evalJs(`
    document.querySelectorAll('.nav-item.is-open').forEach(el => el.classList.remove('is-open'));
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
  `);
  await new Promise((r) => setTimeout(r, 250));
  await screenshot('11-footer.png', false);

  await setViewport(390, 844);
  await goto('/');
  await screenshot('04-hero-mobile.png', false);
  await screenshot('02-home-mobile-full.png', true);

  await setViewport(1440, 900);
  await goto('/rankings/');
  await screenshot('05-rankings.png', false);

  await goto('/2027/');
  await screenshot('06-2027.png', false);

  await goto('/plans/');
  await screenshot('07-plans.png', false);

  await goto('/reviews/kuaili/');
  await screenshot('08-review-kuaili.png', false);

  await goto('/clients/clash-verge-rev/');
  await screenshot('09-client-clash.png', false);

  // 2. Test 12 viewports across key templates for horizontal overflow
  const viewports = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1366, 1440, 1920];
  const templates = ['/', '/rankings/', '/plans/', '/reviews/kuaili/', '/clients/clash-verge-rev/', '/search/'];
  const overflowIssues = [];

  for (const tpl of templates) {
    await goto(tpl);
    for (const w of viewports) {
      await setViewport(w, w < 768 ? 800 : 900);
      const res = await evalJs(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
      if (res.sw > res.iw + 1) {
        overflowIssues.push(`${tpl} @ ${w}px: scrollWidth=${res.sw} > innerWidth=${res.iw}`);
      }
    }
  }

  // 3. Test Pagefind search queries
  await setViewport(1280, 800);
  await goto('/search/');
  const queries = ['最新机场', '快狸', 'Clash', 'ChatGPT', '节点超时', '不存在的随机测试词xyz999'];
  const searchResults = {};
  for (const q of queries) {
    await evalJs(`
      (() => {
        const input = document.querySelector('#search input');
        if (input) {
          input.value = ${JSON.stringify(q)};
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      })()
    `);
    await new Promise((r) => setTimeout(r, 450));
    const countText = await evalJs(`document.querySelector('.pagefind-ui__message')?.textContent || ''`);
    const firstTitle = await evalJs(`document.querySelector('.pagefind-ui__result-link')?.textContent || ''`);
    searchResults[q] = { countText, firstTitle };
  }

  console.log('12-Viewport Overflow Issues:', overflowIssues.length);
  if (overflowIssues.length) console.log(overflowIssues);
  console.log('Console Errors:', consoleErrors.length, consoleErrors);
  console.log('Failed Network Requests:', failedRequests.length, failedRequests);
  console.log('Pagefind Search Verification:', JSON.stringify(searchResults, null, 2));
} finally {
  ws.close();
  edgeProc.kill();
  server.close();
  await new Promise((r) => setTimeout(r, 350));
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  } catch {}
}
