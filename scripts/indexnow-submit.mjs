import fs from 'node:fs';
import path from 'node:path';
import { INDEXNOW_CONFIG, computeIncrementalBatch } from './indexnow-dryrun.mjs';
import { verifyLocalCandidate, verifyLiveProduction } from './indexnow-verify.mjs';

const STATUS_MEANINGS = {
  200: 'OK — 已成功提交至 IndexNow（并非已被 Bing 收录）',
  202: 'Accepted — 已接收，等待验证密钥文件',
  400: 'Bad Request — 请求格式错误',
  403: 'Forbidden — 密钥验证失败',
  422: 'Unprocessable Entity — 域名或 URL 不匹配',
  429: 'Too Many Requests — 请求过于频繁',
};

async function run() {
  const local = await verifyLocalCandidate();
  if (!local.ok) {
    console.error('ABORT: Local verification failed:', local.errors);
    process.exit(1);
  }

  const batch = computeIncrementalBatch();
  if (batch.payload.urlList.length === 0) {
    console.log('No added or modified URLs to submit. Exiting safely.');
    return;
  }

  let history = { submissions: [], lastCommittedHashes: {} };
  if (fs.existsSync(INDEXNOW_CONFIG.historyFile)) {
    history = JSON.parse(fs.readFileSync(INDEXNOW_CONFIG.historyFile, 'utf8'));
  }

  const alreadySubmitted = history.submissions.some(
    (s) => s.batchDigest === batch.batchDigest && (s.httpStatus === 200 || s.httpStatus === 202)
  );
  if (alreadySubmitted) {
    console.log(`SKIP: Identical batchDigest (${batch.batchDigest}) was already submitted. Preventing duplicate push.`);
    return;
  }

  console.log(`Running mandatory live pre-flight verification for ${batch.payload.urlList.length} URLs...`);
  const live = await verifyLiveProduction(batch);
  if (!live.ok) {
    console.error('ABORT: Live pre-flight verification failed. Submission stopped automatically:');
    for (const err of live.errors.slice(0, 20)) console.error(' -', err);
    process.exit(1);
  }

  console.log('Pre-flight checks passed. Submitting incremental batch to https://api.indexnow.org/indexnow ...');
  const res = await fetch(INDEXNOW_CONFIG.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(batch.payload),
  });
  const bodyText = await res.text();
  const meaning = STATUS_MEANINGS[res.status] || `HTTP ${res.status}`;

  const record = {
    submittedAt: new Date().toISOString(),
    batchDigest: batch.batchDigest,
    endpoint: INDEXNOW_CONFIG.endpoint,
    httpStatus: res.status,
    statusMeaning: meaning,
    responseBody: bodyText,
    counts: batch.counts,
    urlList: batch.payload.urlList,
  };

  history.submissions.push(record);
  if (res.status === 200 || res.status === 202) {
    history.lastCommittedHashes = batch.currentHashes;
  }
  fs.mkdirSync(path.dirname(INDEXNOW_CONFIG.historyFile), { recursive: true });
  fs.writeFileSync(INDEXNOW_CONFIG.historyFile, JSON.stringify(history, null, 2), 'utf8');

  console.log(`IndexNow API Response: HTTP ${res.status} (${meaning})`);
  if (res.status !== 200 && res.status !== 202) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
