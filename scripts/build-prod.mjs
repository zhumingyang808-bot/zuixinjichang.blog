import { execSync } from 'node:child_process';
import fs from 'node:fs';

fs.rmSync('dist-prod', { recursive: true, force: true });

execSync('npx.cmd astro build --outDir dist-prod', {
  stdio: 'inherit',
  env: { ...process.env, PUBLIC_INDEXABLE: 'true' },
});

execSync('npx.cmd pagefind --site dist-prod', {
  stdio: 'inherit',
});

console.log('Production candidate build complete in dist-prod/');
