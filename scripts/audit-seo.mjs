import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.argv[2] || 'dist-prod');
if (!fs.existsSync(distDir)) {
  console.error(`Directory not found: ${distDir}`);
  process.exit(1);
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(distDir, urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    const notFoundPath = path.join(distDir, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.existsSync(notFoundPath) ? fs.readFileSync(notFoundPath) : '404 Not Found');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  res.end(fs.readFileSync(filePath));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function get(p) {
  const r = await fetch(`${baseUrl}${p}`);
  return { status: r.status, type: r.headers.get('content-type') || '', body: await r.text() };
}

try {
  const robots = await get('/robots.txt');
  const smIndex = await get('/sitemap-index.xml');
  const sm0 = await get('/sitemap-0.xml');
  const rss = await get('/rss.xml');
  const home = await get('/');
  const search = await get('/search/');
  const nf = await get('/nonexistent-404-probe-url/');

  console.log(`robots.txt: status=${robots.status} type=${robots.type}`);
  console.log(`sitemap-index.xml: status=${smIndex.status} hasSitemapIndex=${smIndex.body.includes('<sitemapindex')}`);
  console.log(`sitemap-0.xml: status=${sm0.status} hasUrlset=${sm0.body.includes('<urlset')}`);
  console.log(`rss.xml: status=${rss.status} hasRss=${rss.body.includes('<rss')}`);
  console.log(`404 probe: status=${nf.status}`);
  console.log(`home robots meta: ${(home.body.match(/<meta name="robots" content="([^"]+)"/) || [])[1]}`);
  console.log(`home canonical: ${(home.body.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]}`);
  console.log(`search robots meta: ${(search.body.match(/<meta name="robots" content="([^"]+)"/) || [])[1]}`);

  // Bidirectional diff between dist-prod HTML files and sitemap-0.xml
  const locs = [...sm0.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    m[1].replace('https://zuixinjichang.blog', '')
  );

  function collectHtmlPaths(dir, prefix = '') {
    let paths = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'pagefind' || entry.name === '_astro') continue;
        paths = paths.concat(collectHtmlPaths(full, `${prefix}/${entry.name}`));
      } else if (entry.name === 'index.html') {
        paths.push(`${prefix}/`);
      }
    }
    return paths;
  }

  const htmlPaths = collectHtmlPaths(distDir).filter((p) => p !== '/search/');
  const locSet = new Set(locs);
  const htmlSet = new Set(htmlPaths);

  const missingInSitemap = htmlPaths.filter((p) => !locSet.has(p));
  const extraInSitemap = locs.filter((p) => !htmlSet.has(p));

  console.log(`Total indexable HTML pages: ${htmlPaths.length}`);
  console.log(`Total sitemap <loc> entries: ${locs.length}`);
  console.log(`Missing in sitemap: ${JSON.stringify(missingInSitemap)}`);
  console.log(`Extra in sitemap: ${JSON.stringify(extraInSitemap)}`);

  const pagefindOk = fs.existsSync(path.join(distDir, 'pagefind', 'pagefind-ui.js'));
  console.log(`Pagefind assets present: ${pagefindOk}`);

  if (
    robots.status !== 200 ||
    smIndex.status !== 200 ||
    sm0.status !== 200 ||
    rss.status !== 200 ||
    nf.status !== 404 ||
    missingInSitemap.length > 0 ||
    extraInSitemap.length > 0 ||
    !pagefindOk
  ) {
    process.exitCode = 1;
  }
} finally {
  server.close();
}
