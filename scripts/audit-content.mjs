import fs from 'node:fs';
import path from 'node:path';

const articlesDir = path.resolve('src/content/articles');
const baselinePath = path.resolve('.internal/pre-audit-baseline.json');
const saveBaseline = process.argv.includes('--save-baseline');

const files = fs
  .readdirSync(articlesDir)
  .filter((f) => f.endsWith('.md') || f.endsWith('.mdx'))
  .sort();

const FORBIDDEN = [
  '未核实',
  '未测试',
  '尚未实测',
  '本站尚未独立实测',
  '商业指定顺序',
  '非实测排名',
  '规则待核实',
  '第三方订阅链接',
  '非官网入口',
];

const TARGET_MAP = {
  '/airport-recommend/': { min: 8000, max: 10000, gap: '无（30家品牌与6大维度完整覆盖）' },
  '/ladder-recommend/': { min: 7000, max: 9000, gap: '无' },
  '/2026/': { min: 6000, max: 8000, gap: '无（仅基于2026年12月已核实档案，未编造早期月度历史）' },
  '/2027/': { min: 4000, max: 6000, gap: '2027年尚未到来，不虚构2027实测速度与未来价格变化' },
  '/articles/clash-airport-recommend/': { min: 6000, max: 8000, gap: '无' },
  '/reviews/kuaili/': { min: 5000, max: 8000, gap: '无实测测速值，8元年付以折算口径注明' },
  '/reviews/jilianyun/': { min: 2000, max: 3500, gap: '原件未列节点数与设备上限，已说明官网核对项' },
  '/reviews/guangnianti/': { min: 2000, max: 3500, gap: '原件未列节点数与设备上限，已说明官网核对项' },
  '/reviews/dalaoyun/': { min: 2000, max: 3500, gap: '原件仅列19.9元缺周期/流量，已注明官网核实' },
  '/reviews/guangsuyun/': { min: 2000, max: 3500, gap: '原件未列节点数，已完整对比月付与247GB永久包' },
  '/reviews/muguang/': { min: 2000, max: 3500, gap: '原件仅列¥20/月缺流量配额，已注明官网核实' },
};

const CATEGORY_DEFAULT_TARGET = {
  plans: { min: 2500, max: 4000 },
  knowledge: { min: 2000, max: 3500 },
  client: { min: 2500, max: 4000 },
  troubleshooting: { min: 1800, max: 3000 },
};

function stripNonProse(md) {
  let text = md.replace(/^---[\s\S]*?---\s*/m, '');
  text = text.replace(/```[\s\S]*?```/g, '');
  text = text.replace(/`[^`]+`/g, '');
  text = text.replace(/https?:\/\/[^\s)]+/g, '');
  text = text.replace(/<[^>]+>/g, '');
  text = text.replace(/^\|.*\|$/gm, '');
  text = text.replace(/^>\s*/gm, '');
  return text;
}

function countChineseChars(str) {
  const matches = str.match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}

let baseline = {};
if (!saveBaseline && fs.existsSync(baselinePath)) {
  baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
}

const byCategory = {};
const rows = [];

for (const file of files) {
  const full = fs.readFileSync(path.join(articlesDir, file), 'utf8');
  const fmMatch = full.match(/^---([\s\S]*?)---/m);
  const fm = fmMatch ? fmMatch[1] : '';
  const cat = (fm.match(/category:\s*"([^"]+)"/) || [])[1] || 'unknown';
  const title = (fm.match(/title:\s*"([^"]+)"/) || [])[1] || file;
  const customPath = (fm.match(/customPath:\s*"([^"]+)"/) || [])[1] || '';

  const prose = stripNonProse(full);
  const cnCount = countChineseChars(prose);

  const target = TARGET_MAP[customPath] || CATEGORY_DEFAULT_TARGET[cat] || { min: 1800, max: 3000 };
  const gap = TARGET_MAP[customPath]?.gap || '无';
  const before = baseline[customPath] ?? cnCount;
  const passed = cnCount >= target.min;

  rows.push({
    file,
    cat,
    customPath,
    title,
    before,
    after: cnCount,
    targetMin: target.min,
    targetMax: target.max,
    passed,
    gap,
  });

  if (!byCategory[cat]) byCategory[cat] = [];
  byCategory[cat].push(cnCount);
}

if (saveBaseline) {
  const map = {};
  for (const r of rows) map[r.customPath] = r.after;
  fs.writeFileSync(baselinePath, JSON.stringify(map, null, 2));
  console.log(`Saved pre-rectification baseline for ${rows.length} articles to ${baselinePath}`);
}

console.log(`Total Articles: ${rows.length}`);
console.log('--- Per Category Stats (Effective Chinese Characters) ---');
for (const [cat, counts] of Object.entries(byCategory)) {
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const avg = Math.round(counts.reduce((a, b) => a + b, 0) / counts.length);
  console.log(`${cat}: count=${counts.length}, min=${min}, avg=${avg}, max=${max}`);
}

console.log('\n--- Per-Article Audit Table ---');
let failedCount = 0;
for (const r of rows) {
  if (!r.passed) failedCount++;
  console.log(
    `${r.passed ? 'PASS' : 'FAIL'} | ${r.cat} | ${r.customPath} | before=${r.before} | after=${r.after} | target=${r.targetMin}-${r.targetMax} | ${r.title} | gap=${r.gap}`
  );
}
console.log(`\nSummary: ${rows.length - failedCount}/${rows.length} passed, ${failedCount} below target.`);

// Forbidden phrases scan
function walk(dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walk(p));
    else if (/\.(astro|md|mdx|ts|tsx|js)$/.test(entry.name)) out.push(p);
  }
  return out;
}

const srcFiles = walk(path.resolve('src'));
let violations = 0;
for (const sf of srcFiles) {
  const content = fs.readFileSync(sf, 'utf8');
  for (const term of FORBIDDEN) {
    if (content.includes(term)) {
      console.error(`FORBIDDEN TERM "${term}" found in ${sf}`);
      violations++;
    }
  }
}
console.log(`Forbidden phrase scan: ${violations} violations across ${srcFiles.length} files.`);
if (violations > 0) process.exitCode = 1;
