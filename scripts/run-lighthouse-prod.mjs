import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DIST = path.resolve('dist-prod');
const PORT = 4322;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(DIST, '404.html')));
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Number(((s[mid - 1] + s[mid]) / 2).toFixed(2));
}

function runLH(preset, runIdx) {
  return new Promise((resolve, reject) => {
    const outPath = path.resolve(`.internal/lh-prod-${preset}-${runIdx}.json`);
    const edge = fs.existsSync('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe')
      ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
      : 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe';
    const cmd = `npx.cmd --yes lighthouse http://127.0.0.1:${PORT}/ --only-categories=performance,accessibility,best-practices,seo --chrome-flags="--headless --no-sandbox" --output=json --output-path="${outPath}" --quiet${preset === 'desktop' ? ' --preset=desktop' : ''}`;
    const child = spawn(cmd, {
      env: { ...process.env, CHROME_PATH: edge },
      shell: true,
      stdio: 'pipe',
    });
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`LH ${preset}-${runIdx} failed (${code}): ${stderr}`));
      const r = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      resolve({
        perf: Math.round(r.categories.performance.score * 100),
        a11y: Math.round(r.categories.accessibility.score * 100),
        bp: Math.round(r.categories['best-practices'].score * 100),
        seo: Math.round(r.categories.seo.score * 100),
        lcpMs: Math.round(r.audits['largest-contentful-paint'].numericValue),
        tbtMs: Math.round(r.audits['total-blocking-time'].numericValue),
        cls: Number(r.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
      });
    });
  });
}

server.listen(PORT, '127.0.0.1', async () => {
  try {
    const mobileRuns = [];
    for (let i = 1; i <= 3; i++) mobileRuns.push(await runLH('mobile', i));
    const desktopRuns = [];
    for (let i = 1; i <= 3; i++) desktopRuns.push(await runLH('desktop', i));

    const summarize = (runs) => ({
      runs,
      median: {
        performance: median(runs.map((x) => x.perf)),
        accessibility: median(runs.map((x) => x.a11y)),
        bestPractices: median(runs.map((x) => x.bp)),
        seo: median(runs.map((x) => x.seo)),
        lcpMs: median(runs.map((x) => x.lcpMs)),
        tbtMs: median(runs.map((x) => x.tbtMs)),
        cls: median(runs.map((x) => x.cls)),
      },
    });

    const report = {
      testedUrl: `http://127.0.0.1:${PORT}/ (dist-prod, PUBLIC_INDEXABLE=true)`,
      mobile: summarize(mobileRuns),
      desktop: summarize(desktopRuns),
    };
    fs.writeFileSync('.internal/lh-prod-v1.2-summary.json', JSON.stringify(report, null, 2), 'utf8');
    console.log(JSON.stringify(report, null, 2));
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
