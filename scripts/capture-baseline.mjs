import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://zuixinjichang.blog';
const OUT_FILE = path.resolve('.internal/v1.0-production-baseline.json');

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : '';
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countChinese(text) {
  const matches = text.match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}

function extractMain(html) {
  const m = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  return m ? m[1] : html;
}

function extractAffiliateLinks(html) {
  const links = [];
  const regex = /<a\s+([^>]*href=["'](https?:\/\/[^"']+)["'][^>]*)>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const attrs = m[1];
    const href = m[2];
    if (
      href.includes('zuixinjichang.blog') ||
      href.includes('github.com') ||
      href.includes('apps.apple.com') ||
      href.includes('cloudflare.com') ||
      href.includes('astro.build')
    ) {
      continue;
    }
    const relMatch = attrs.match(/rel=["']([^"']+)["']/i);
    links.push({ href, rel: relMatch ? relMatch[1] : '' });
  }
  return links;
}

function countInternalLinks(html) {
  const regex = /<a\s+[^>]*href=["'](\/[^"']*|https:\/\/zuixinjichang\.blog[^"']*)["'][^>]*>/gi;
  let count = 0;
  while (regex.exec(html) !== null) count++;
  return count;
}

function extractJsonLdTypes(html) {
  const types = [];
  const regex = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item['@type']) types.push(item['@type']);
        }
      } else if (parsed['@graph']) {
        for (const item of parsed['@graph']) {
          if (item['@type']) types.push(item['@type']);
        }
      } else if (parsed['@type']) {
        types.push(parsed['@type']);
      }
    } catch {
      types.push('INVALID_JSON');
    }
  }
  return types;
}

async function run() {
  const idxRes = await fetch(`${BASE}/sitemap-index.xml`);
  const idxXml = await idxRes.text();
  const s0Res = await fetch(`${BASE}/sitemap-0.xml`);
  const s0Xml = await s0Res.text();
  const urls = [...s0Xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());

  console.log(`Live sitemap-index status=${idxRes.status}, sitemap-0 status=${s0Res.status}, urls=${urls.length}`);

  const records = [];
  for (const url of urls) {
    const res = await fetch(url);
    const html = await res.text();
    const mainHtml = extractMain(html);
    const mainText = stripTags(mainHtml);
    const title = extractTag(html, /<title>([\s\S]*?)<\/title>/i);
    const description = extractTag(html, /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
    const h1Raw = extractTag(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const h1 = h1Raw.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const canonical = extractTag(html, /<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i);
    const robots = extractTag(html, /<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i);
    const datePublished = extractTag(html, /"datePublished"\s*:\s*"([^"]+)"/);
    const dateModified = extractTag(html, /"dateModified"\s*:\s*"([^"]+)"/);
    const affiliateLinks = extractAffiliateLinks(html);
    const missingRelAffiliate = affiliateLinks.filter(
      (l) => !l.rel.includes('sponsored') || !l.rel.includes('nofollow')
    );
    const hasRawBold = /\*\*[^\s*][\s\S]*?\*\*/.test(mainText);
    const hasKuailiOldPrice = /快狸[\s\S]{0,60}(12\s*元|¥\s*12\b|0\.120)/.test(mainText);

    records.push({
      url,
      path: new URL(url).pathname,
      httpStatus: res.status,
      title,
      description,
      h1,
      canonical,
      robots,
      effectiveChineseChars: countChinese(mainText),
      datePublished,
      dateModified,
      affiliateLinkCount: affiliateLinks.length,
      missingRelAffiliateCount: missingRelAffiliate.length,
      affiliateLinks,
      internalLinkCount: countInternalLinks(html),
      jsonLdTypes: extractJsonLdTypes(html),
      hasRawBold,
      hasKuailiOldPrice,
    });
  }

  const summary = {
    capturedAt: new Date().toISOString(),
    gitCommit: '649ae58',
    totalUrls: records.length,
    totalAffiliateLinks: records.reduce((s, r) => s + r.affiliateLinkCount, 0),
    totalMissingRelAffiliate: records.reduce((s, r) => s + r.missingRelAffiliateCount, 0),
    pagesWithRawBold: records.filter((r) => r.hasRawBold).map((r) => r.path),
    pagesWithKuailiOldPrice: records.filter((r) => r.hasKuailiOldPrice).map((r) => r.path),
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify({ summary, records }, null, 2), 'utf8');
  console.log('Baseline Summary:', JSON.stringify(summary, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
