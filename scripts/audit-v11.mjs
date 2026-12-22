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
let rawBoldPages = [];
let missingRelLinks = [];
let httpLiulianLinks = [];
let kuailiOldPriceActivePages = [];
let totalAffiliate = 0;

for (const file of htmlFiles) {
  const relPath = '/' + path.relative(DIST, file).replace(/\\/g, '/').replace(/index\.html$/, '');
  if (relPath === '/404.html') continue;
  const html = fs.readFileSync(file, 'utf8');
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const mainHtml = mainMatch ? mainMatch[1] : html;
  const mainText = stripTags(mainHtml);

  if (/\*\*[^\s*][\s\S]*?\*\*/.test(mainText)) {
    rawBoldPages.push(relPath);
  }

  // Check active old Kuaili price (ignoring explicit historical price-change notes)
  const sanitized = mainText
    .replace(/清除已失效的快狸\s*12\s*元\/100GB\s*旧口径/g, '')
    .replace(/旧版\s*12\s*元\/100GB/g, '')
    .replace(/早年\s*12\s*元\/100GB/g, '')
    .replace(/早期\s*12\s*元\/100GB/g, '')
    .replace(/12\s*元\/100GB\s*调整为/g, '')
    .replace(/¥12\/月\s*·\s*100GB/g, '')
    .replace(/¥12\s*\/\s*月\s*·\s*100GB\s*→\s*每\s*GB\s*约\s*¥0\.120/g, '');
  if (/快狸[\s\S]{0,45}(12\s*元|¥\s*12\b|0\.120)|小狸月付包/.test(sanitized)) {
    kuailiOldPriceActivePages.push(relPath);
  }

  // Check all <a> tags
  const aRegex = /<a\s+([^>]*href=["'](https?:\/\/[^"']+)["'][^>]*)>/gi;
  let m;
  while ((m = aRegex.exec(html)) !== null) {
    const attrs = m[1];
    const href = m[2];
    if (href.includes('liulianyunaff.com')) {
      httpLiulianLinks.push({ page: relPath, href });
    }
    try {
      const host = new URL(href).hostname.toLowerCase();
      if (!TECH_HOSTS.has(host)) {
        totalAffiliate++;
        const relMatch = attrs.match(/rel=["']([^"']+)["']/i);
        const rel = relMatch ? relMatch[1] : '';
        if (!rel.includes('sponsored') || !rel.includes('nofollow')) {
          missingRelLinks.push({ page: relPath, href, rel });
        }
      }
    } catch {}
  }
}

// Check 51 baseline URLs preserved in sitemap-0.xml
const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap-0.xml'), 'utf8');
const sitemapUrls = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
const sitemapSet = new Set(sitemapUrls);
const missingBaseline = baseline.records.map((r) => r.url).filter((u) => !sitemapSet.has(u));
const lastmodMatches = [...sitemapXml.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map((m) => m[1].slice(0, 10));
const lastmodCounts = {};
for (const d of lastmodMatches) lastmodCounts[d] = (lastmodCounts[d] || 0) + 1;

// Check new 7 articles effective Chinese chars
const newArticleFiles = [
  '35-review-wuguijiasu.md',
  '36-dedicated-client-airports.md',
  '37-clash-vs-dedicated-client.md',
  '38-airport-price-increase-guide.md',
  '39-2027-renewal-checklist.md',
  '40-airport-promo-code-invalid.md',
  '41-multi-device-airport-guide.md',
];
const newArticleStats = newArticleFiles.map((f) => {
  const raw = fs.readFileSync(path.join('src/content/articles', f), 'utf8');
  const body = raw.replace(/^---[\s\S]*?---/, '').replace(/```[\s\S]*?```/g, '');
  const chars = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  return { file: f, effectiveChineseChars: chars };
});

console.log('=== V1.1 PRODUCTION CANDIDATE AUDIT ===');
console.log('Sitemap total URLs:', sitemapUrls.length);
console.log('Baseline 51 URLs missing:', missingBaseline.length, missingBaseline);
console.log('Sitemap lastmod breakdown:', lastmodCounts);
console.log('Pages with raw ** bold markers:', rawBoldPages.length, rawBoldPages);
console.log('Pages with active old Kuaili 12元 price:', kuailiOldPriceActivePages.length, kuailiOldPriceActivePages);
console.log('Total commercial affiliate links:', totalAffiliate);
console.log('Affiliate links missing sponsored/nofollow:', missingRelLinks.length, missingRelLinks);
console.log('Active HTTP liulianyun links in HTML:', httpLiulianLinks.length, httpLiulianLinks);
console.log('New 7 articles effective Chinese chars:', newArticleStats);
