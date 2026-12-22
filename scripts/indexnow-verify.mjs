import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDEXNOW_CONFIG, computeIncrementalBatch, extractNormalizedMainText, sha256 } from './indexnow-dryrun.mjs';

export async function verifyLocalCandidate() {
  const errors = [];
  const keyFile = path.join(INDEXNOW_CONFIG.distDir, `${INDEXNOW_CONFIG.key}.txt`);
  if (!fs.existsSync(keyFile)) {
    errors.push(`Missing key file in ${keyFile}`);
  } else {
    const rawBuf = fs.readFileSync(keyFile);
    if (rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf) {
      errors.push('Key file has UTF-8 BOM (must be UTF-8 without BOM)');
    }
    const content = rawBuf.toString('utf8');
    if (content !== INDEXNOW_CONFIG.key) {
      errors.push(`Key file content mismatch: expected "${INDEXNOW_CONFIG.key}", got "${content}"`);
    }
  }

  const sitemapPath = path.join(INDEXNOW_CONFIG.distDir, 'sitemap-0.xml');
  if (!fs.existsSync(sitemapPath)) {
    errors.push(`Missing ${sitemapPath}`);
  } else {
    const s0 = fs.readFileSync(sitemapPath, 'utf8');
    if (s0.includes(INDEXNOW_CONFIG.key)) {
      errors.push('Key TXT file must NOT appear in sitemap-0.xml');
    }
  }

  const pfEntry = path.join(INDEXNOW_CONFIG.distDir, 'pagefind', 'pagefind-entry.json');
  if (fs.existsSync(pfEntry)) {
    const pf = fs.readFileSync(pfEntry, 'utf8');
    if (pf.includes(INDEXNOW_CONFIG.key)) {
      errors.push('Key TXT file must NOT appear in Pagefind index');
    }
  }

  return { ok: errors.length === 0, errors };
}

export async function verifyLiveProduction(batch) {
  const errors = [];

  // 1. Key file live check
  try {
    const res = await fetch(INDEXNOW_CONFIG.keyLocation, { redirect: 'manual' });
    const text = await res.text();
    if (res.status !== 200) {
      errors.push(`Live key file HTTP ${res.status} (expected 200)`);
    } else if (text.trim() !== INDEXNOW_CONFIG.key || text.includes('<html')) {
      errors.push(`Live key file content mismatch or HTML challenge/redirect returned`);
    }
  } catch (e) {
    errors.push(`Live key file fetch failed: ${e.message}`);
  }

  // 2. Live robots.txt check
  try {
    const res = await fetch(`${INDEXNOW_CONFIG.origin}/robots.txt`);
    const text = await res.text();
    if (res.status !== 200 || !text.includes('Allow: /') || /Disallow:\s*\/\s*$/m.test(text)) {
      errors.push('Live robots.txt does not allow normal crawling');
    }
  } catch (e) {
    errors.push(`Live robots.txt fetch failed: ${e.message}`);
  }

  // 3. Live sitemap matches dist-prod sitemap
  try {
    const localS0 = fs.readFileSync(path.join(INDEXNOW_CONFIG.distDir, 'sitemap-0.xml'), 'utf8');
    const localLocs = [...localS0.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim()).sort();
    const res = await fetch(`${INDEXNOW_CONFIG.origin}/sitemap-0.xml`);
    const liveS0 = await res.text();
    const liveLocs = [...liveS0.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim()).sort();
    if (res.status !== 200 || JSON.stringify(localLocs) !== JSON.stringify(liveLocs)) {
      errors.push(`Live sitemap-0.xml (${liveLocs.length} URLs) does not match dist-prod (${localLocs.length} URLs)`);
    }
  } catch (e) {
    errors.push(`Live sitemap check failed: ${e.message}`);
  }

  // 4. Verify every URL in urlList is live 200, canonical, indexable, and body matches candidate
  for (const url of batch.payload.urlList) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status !== 200) {
        errors.push(`URL ${url} returned HTTP ${res.status} (expected 200)`);
        continue;
      }
      const xRobots = res.headers.get('x-robots-tag') || '';
      if (/noindex/i.test(xRobots)) {
        errors.push(`URL ${url} has X-Robots-Tag: ${xRobots}`);
      }
      const html = await res.text();
      if (/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(html)) {
        errors.push(`URL ${url} contains meta noindex`);
      }
      const canonMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
      if (!canonMatch || canonMatch[1].trim() !== url) {
        errors.push(`URL ${url} canonical mismatch: ${canonMatch ? canonMatch[1] : 'missing'}`);
      }
      const liveHash = sha256(extractNormalizedMainText(html));
      const expectedHash = batch.currentHashes[url]?.hash;
      if (expectedHash && liveHash !== expectedHash) {
        errors.push(`URL ${url} live body differs from dist-prod candidate (not yet deployed?)`);
      }
    } catch (e) {
      errors.push(`URL ${url} fetch error: ${e.message}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirect) {
  const checkLive = process.argv.includes('--live');
  const local = await verifyLocalCandidate();
  console.log('Local dist-prod IndexNow verification:', local.ok ? 'PASS' : 'FAIL', local.errors);
  if (!local.ok) process.exit(1);

  if (checkLive) {
    const batch = computeIncrementalBatch();
    const live = await verifyLiveProduction(batch);
    console.log('Live production IndexNow pre-flight verification:', live.ok ? 'PASS' : 'FAIL');
    if (!live.ok) {
      console.error(live.errors.slice(0, 15));
      process.exit(1);
    }
  } else {
    console.log('Tip: pass --live after Cloudflare Pages deployment to run full online pre-flight checks.');
  }
}
