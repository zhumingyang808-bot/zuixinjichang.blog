import fs from 'node:fs';
import path from 'node:path';

const dir = 'src/content/articles';
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();

let boldFixes = 0;
const report = { oldPrice: {}, kuailiClient: {}, credibility: {} };

for (const f of files) {
  const full = path.join(dir, f);
  const raw = fs.readFileSync(full, 'utf8');
  const lines = raw.split(/\r?\n/);

  let inFrontmatter = false;
  let fmCount = 0;
  let inCode = false;
  let changed = false;

  const newLines = lines.map((line, idx) => {
    const ln = idx + 1;
    if (line.trim() === '---' && fmCount < 2) {
      fmCount++;
      inFrontmatter = fmCount === 1;
      return line;
    }
    if (inFrontmatter) return line;
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      return line;
    }
    if (inCode) return line;

    // Scan issues
    if (/快狸.{0,45}(12\s*元|¥\s*12\b|100GB\/月|0\.120)|小狸月付包|0\.120\s*元\/GB|12\s*元\/月\s*100GB/.test(line)) {
      (report.oldPrice[f] ||= []).push(`L${ln}: ${line.slice(0, 120)}`);
    }
    if (/快狸.{0,60}(Clash|Shadowrocket|小火箭|v2rayNG|订阅|通用)/.test(line)) {
      (report.kuailiClient[f] ||= []).push(`L${ln}: ${line.slice(0, 120)}`);
    }
    if (/站长实测|AI\s*全解锁|流媒体与\s*AI\s*全解锁|全解锁/.test(line)) {
      (report.credibility[f] ||= []).push(`L${ln}: ${line.slice(0, 120)}`);
    }

    // Fix **...** adjacent to CJK punctuation outside inline code
    const parts = line.split(/(`[^`]*`)/g);
    let lineModified = false;
    const fixedParts = parts.map((part) => {
      if (part.startsWith('`') && part.endsWith('`')) return part;
      return part.replace(/\*\*([^\s*](?:[^*]*[^\s*])?)\*\*/g, (match, inner) => {
        if (/^[「“‘（《【『]|[\u3000-\u303F\uFF00-\uFFEF「」“”‘’（）《》【】『』]$/.test(inner)) {
          boldFixes++;
          lineModified = true;
          return `<strong>${inner}</strong>`;
        }
        return match;
      });
    });

    if (lineModified) {
      changed = true;
      return fixedParts.join('');
    }
    return line;
  });

  if (changed) {
    fs.writeFileSync(full, newLines.join('\n'), 'utf8');
  }
}

console.log('Semantic <strong> conversions applied:', boldFixes);
console.log('\n=== OLD KUAILI PRICE ===');
for (const [k, v] of Object.entries(report.oldPrice)) {
  console.log(k, `(${v.length}):`, v.join(' | '));
}
console.log('\n=== KUAILI CLIENT MENTIONS ===');
for (const [k, v] of Object.entries(report.kuailiClient)) {
  console.log(k, `(${v.length}):`, v.join(' | '));
}
console.log('\n=== CREDIBILITY / UNLOCK MENTIONS ===');
for (const [k, v] of Object.entries(report.credibility)) {
  console.log(k, `(${v.length}):`, v.join(' | '));
}
