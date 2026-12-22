import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist-prod';
const baseline = JSON.parse(fs.readFileSync('.internal/v1.0-production-baseline.json', 'utf8'));

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<code[\s\S]*?<\/code>/gi, ' ')
    .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TECH_HOSTS = new Set([
  'zuixinjichang.blog',
  'github.com',
  'apps.apple.com',
  'play.google.com',
  'cloudflare.com',
  'astro.build',
  'wiki.metacubex.one',
  'sing-box.sagernet.org',
  'www.bing.com',
  'api.indexnow.org',
]);

const htmlFiles = walkHtml(DIST);
const titles = new Map();
const descs = new Map();
const indexablePaths = new Set();
const pagefindBodyPaths = new Set();
const incomingLinks = new Map();
const brokenInternalLinks = [];
const abnormalH1 = [];
const invalidJsonLd = [];
const rawBoldPages = [];
const missingRelLinks = [];
const httpLiulianLinks = [];
const badPhrases = [];

// First pass: collect valid paths
const allHtmlPaths = new Set();
for (const file of htmlFiles) {
  const relPath = '/' + path.relative(DIST, file).replace(/\\/g, '/').replace(/index\.html$/, '');
  allHtmlPaths.add(relPath);
  if (relPath !== '/404.html' && relPath !== '/search/') {
    indexablePaths.add(relPath);
    incomingLinks.set(relPath, 0);
  }
}

for (const file of htmlFiles) {
  const relPath = '/' + path.relative(DIST, file).replace(/\\/g, '/').replace(/index\.html$/, '');
  if (relPath === '/404.html') continue;
  const html = fs.readFileSync(file, 'utf8');

  if (html.includes('data-pagefind-body')) {
    pagefindBodyPaths.add(relPath);
  }

  // Title & Description uniqueness (on indexable pages)
  if (indexablePaths.has(relPath)) {
    const title = (html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').trim();
    const desc = (html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1] || '').trim();
    if (!titles.has(title)) titles.set(title, []);
    titles.get(title).push(relPath);
    if (!descs.has(desc)) descs.set(desc, []);
    descs.get(desc).push(relPath);

    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    if (h1Count !== 1) abnormalH1.push({ page: relPath, h1Count });
  }

  // JSON-LD syntax
  for (const m of html.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      JSON.parse(m[1]);
    } catch {
      invalidJsonLd.push(relPath);
    }
  }

  // Main text checks
  const mainHtml = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] || html;
  const mainText = stripTags(mainHtml);
  if (/\*\*[^\s*][\s\S]*?\*\*/.test(mainText)) rawBoldPages.push(relPath);

  if (/#R##N#|100%\s*稳定|全解锁保证|虚假独立实测/.test(mainText)) {
    badPhrases.push(relPath);
  }

  // Links check
  for (const m of html.matchAll(/<a\s+([^>]*href=["']([^"']+)["'][^>]*)>/gi)) {
    const attrs = m[1];
    const href = m[2];
    if (href.startsWith('/')) {
      const cleanPath = href.split('#')[0].split('?')[0];
      if (!cleanPath || cleanPath === '/rss.xml' || cleanPath.endsWith('.xml')) continue;
      if (!allHtmlPaths.has(cleanPath)) {
        brokenInternalLinks.push({ from: relPath, to: cleanPath });
      } else if (incomingLinks.has(cleanPath) && cleanPath !== relPath) {
        incomingLinks.set(cleanPath, incomingLinks.get(cleanPath) + 1);
      }
    } else if (/^https?:\/\//i.test(href)) {
      if (href.includes('liulianyunaff.com')) httpLiulianLinks.push({ page: relPath, href });
      try {
        const host = new URL(href).hostname.toLowerCase();
        if (!TECH_HOSTS.has(host)) {
          const rel = attrs.match(/rel=["']([^"']+)["']/i)?.[1] || '';
          const target = attrs.match(/target=["']([^"']+)["']/i)?.[1] || '';
          if (target !== '_blank' || !rel.includes('sponsored') || !rel.includes('nofollow')) {
            missingRelLinks.push({ page: relPath, href, target, rel });
          }
        }
      } catch {}
    }
  }
}

const dupTitles = [...titles.entries()].filter(([, pages]) => pages.length > 1);
const dupDescs = [...descs.entries()].filter(([, pages]) => pages.length > 1);
const orphanPages = [...incomingLinks.entries()].filter(([p, c]) => p !== '/' && c === 0).map(([p]) => p);

// Sitemap vs Indexable vs Pagefind 3-way comparison
const s0Xml = fs.readFileSync(path.join(DIST, 'sitemap-0.xml'), 'utf8');
const sitemapPaths = new Set([...s0Xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1].trim()).pathname));
const sitemapOnlyNotInPagefind = [...sitemapPaths].filter((p) => !pagefindBodyPaths.has(p)).sort();
const pagefindOnlyNotInSitemap = [...pagefindBodyPaths].filter((p) => !sitemapPaths.has(p)).sort();
const missingBaseline = baseline.records.map((r) => r.path).filter((p) => !sitemapPaths.has(p));

// Brand affiliate URL preservation
const oldAffUrls = new Set();
for (const r of baseline.records) for (const l of r.affiliateLinks) oldAffUrls.add(l.href);
const brandTs = fs.readFileSync('src/data/brands/index.ts', 'utf8');
const curAffUrls = [...brandTs.matchAll(/officialUrl:\s*'([^']+)'/g)].map((m) => m[1]);
const missingOldAff = [...oldAffUrls].filter((u) => !curAffUrls.includes(u));

console.log('=== V1.2 20-POINT PRE-LAUNCH AUDIT ===');
console.log('1. Canonical indexable pages:', indexablePaths.size, '| Sitemap URLs:', sitemapPaths.size);
console.log('2. Baseline 51 URLs missing:', missingBaseline.length, missingBaseline);
console.log('3. Brands count:', curAffUrls.length, '| Baseline affiliate URLs altered/missing:', missingOldAff.length);
console.log('4. Commercial links missing target/sponsored/nofollow:', missingRelLinks.length);
console.log('5. Active HTTP liulianyun links:', httpLiulianLinks.length);
console.log('6. Duplicate Titles:', dupTitles.length, dupTitles);
console.log('7. Duplicate Descriptions:', dupDescs.length, dupDescs);
console.log('8. Abnormal H1:', abnormalH1.length, abnormalH1);
console.log('9. Broken internal links:', brokenInternalLinks.length, brokenInternalLinks.slice(0, 10));
console.log('10. Orphan pages:', orphanPages.length, orphanPages);
console.log('11. Invalid JSON-LD:', invalidJsonLd.length);
console.log('12. Raw ** bold pages:', rawBoldPages.length, rawBoldPages);
console.log('13. Residual bad phrases:', badPhrases.length, badPhrases);
console.log('14. Pagefind indexed pages (data-pagefind-body):', pagefindBodyPaths.size);
console.log('    In Sitemap but NOT in Pagefind (' + sitemapOnlyNotInPagefind.length + '):', sitemapOnlyNotInPagefind);
console.log('    In Pagefind but NOT in Sitemap (' + pagefindOnlyNotInSitemap.length + '):', pagefindOnlyNotInSitemap);
