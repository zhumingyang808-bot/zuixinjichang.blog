import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PAGE_LASTMOD } from '../src/data/lastmod.mjs';

export const INDEXNOW_CONFIG = {
  host: 'zuixinjichang.blog',
  origin: 'https://zuixinjichang.blog',
  key: '4772645cdd2679a836573a8bf2277b1d',
  keyLocation: 'https://zuixinjichang.blog/4772645cdd2679a836573a8bf2277b1d.txt',
  endpoint: 'https://api.indexnow.org/indexnow',
  distDir: 'dist-prod',
  baselineFile: '.internal/v1.0-production-baseline.json',
  historyFile: '.internal/indexnow-history.json',
  dryRunFile: '.internal/indexnow-dryrun-latest.json',
};

export function extractNormalizedMainText(html) {
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  let main = mainMatch ? mainMatch[1] : html;
  main = main
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return main;
}

export function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export function isEligibleIndexNowUrl(urlStr, htmlContent = '') {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:') return { ok: false, reason: 'non-https' };
    if (u.hostname !== INDEXNOW_CONFIG.host) return { ok: false, reason: 'foreign-or-preview-host' };
    if (u.hostname.includes('localhost') || u.hostname.includes('127.0.0.1') || u.hostname.endsWith('.pages.dev')) {
      return { ok: false, reason: 'preview-host' };
    }
    if (u.search || u.hash) return { ok: false, reason: 'query-or-hash-params' };
    if (u.pathname.startsWith('/search/') || u.pathname.includes('/404')) {
      return { ok: false, reason: 'excluded-utility-page' };
    }
    if (htmlContent) {
      if (/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(htmlContent)) {
        return { ok: false, reason: 'noindex-meta' };
      }
      const canonMatch = htmlContent.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
      if (canonMatch && canonMatch[1].trim() !== urlStr) {
        return { ok: false, reason: 'non-canonical' };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'invalid-url' };
  }
}

export function computeIncrementalBatch() {
  const sitemapPath = path.join(INDEXNOW_CONFIG.distDir, 'sitemap-0.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`Missing ${sitemapPath}. Run production build (PUBLIC_INDEXABLE=true) first.`);
  }
  const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
  const entries = [...sitemapXml.matchAll(/<url><loc>(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?<\/url>/g)].map(
    (m) => ({
      url: m[1].trim(),
      path: new URL(m[1].trim()).pathname,
      lastmod: m[2] ? m[2].slice(0, 10) : '',
    })
  );

  // Determine previous submitted baseline (or V1.0 production baseline if never submitted yet)
  let prevHashes = {};
  let prevUrls = new Set();
  if (fs.existsSync(INDEXNOW_CONFIG.historyFile)) {
    const hist = JSON.parse(fs.readFileSync(INDEXNOW_CONFIG.historyFile, 'utf8'));
    if (hist.lastCommittedHashes) {
      prevHashes = hist.lastCommittedHashes;
      prevUrls = new Set(Object.keys(prevHashes));
    }
  }
  if (prevUrls.size === 0 && fs.existsSync(INDEXNOW_CONFIG.baselineFile)) {
    const base = JSON.parse(fs.readFileSync(INDEXNOW_CONFIG.baselineFile, 'utf8'));
    for (const r of base.records) prevUrls.add(r.url);
  }

  const added = [];
  const modified = [];
  const unchanged = [];
  const rejected = [];
  const currentHashes = {};
  const seen = new Set();

  for (const e of entries) {
    if (seen.has(e.url)) {
      rejected.push({ url: e.url, reason: 'duplicate' });
      continue;
    }
    seen.add(e.url);

    const htmlFile =
      e.path === '/'
        ? path.join(INDEXNOW_CONFIG.distDir, 'index.html')
        : path.join(INDEXNOW_CONFIG.distDir, e.path.replace(/^\/|\/$/g, ''), 'index.html');
    const html = fs.existsSync(htmlFile) ? fs.readFileSync(htmlFile, 'utf8') : '';
    const check = isEligibleIndexNowUrl(e.url, html);
    if (!check.ok) {
      rejected.push({ url: e.url, reason: check.reason });
      continue;
    }

    const bodyHash = sha256(extractNormalizedMainText(html));
    currentHashes[e.url] = { hash: bodyHash, lastmod: e.lastmod || PAGE_LASTMOD[e.path] || '' };

    if (!prevUrls.has(e.url)) {
      added.push(e.url);
    } else if (prevHashes[e.url]) {
      if (prevHashes[e.url].hash !== bodyHash) {
        modified.push(e.url);
      } else {
        unchanged.push(e.url);
      }
    } else {
      // Comparing against V1.0 baseline without prior hash snapshot: rely on real lastmod > 2026-12-09
      const lm = e.lastmod || PAGE_LASTMOD[e.path] || '2026-12-09';
      if (lm > '2026-12-09') {
        modified.push(e.url);
      } else {
        unchanged.push(e.url);
      }
    }
  }

  const deleted = [...prevUrls].filter((u) => !seen.has(u));
  const urlList = [...added, ...modified];
  const batchDigest = sha256(JSON.stringify({ urlList, hashes: urlList.map((u) => currentHashes[u]?.hash) }));

  return {
    generatedAt: new Date().toISOString(),
    batchDigest,
    counts: {
      baselineUrls: prevUrls.size,
      currentUrls: seen.size,
      added: added.length,
      modified: modified.length,
      deleted: deleted.length,
      unchangedSkipped: unchanged.length,
      rejected: rejected.length,
      totalSubmitUrls: urlList.length,
    },
    payload: {
      host: INDEXNOW_CONFIG.host,
      key: INDEXNOW_CONFIG.key,
      keyLocation: INDEXNOW_CONFIG.keyLocation,
      urlList,
    },
    added,
    modified,
    deleted,
    unchangedSkipped: unchanged,
    rejected,
    currentHashes,
  };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirect) {
  const result = computeIncrementalBatch();
  fs.mkdirSync(path.dirname(INDEXNOW_CONFIG.dryRunFile), { recursive: true });
  fs.writeFileSync(
    INDEXNOW_CONFIG.dryRunFile,
    JSON.stringify({ mode: 'DRY_RUN_ONLY_NO_PUBLIC_SUBMIT', ...result }, null, 2),
    'utf8'
  );
  console.log('=== IndexNow Incremental DRY RUN (does NOT modify submission baseline) ===');
  console.log(JSON.stringify(result.counts, null, 2));
  console.log('KeyLocation:', result.payload.keyLocation);
  console.log('BatchDigest:', result.batchDigest);
  console.log('Added (' + result.added.length + '):', result.added);
  console.log('Deleted (' + result.deleted.length + '):', result.deleted);
  console.log('Rejected (' + result.rejected.length + '):', result.rejected);
  console.log('Saved DRY RUN report to:', INDEXNOW_CONFIG.dryRunFile);
}
