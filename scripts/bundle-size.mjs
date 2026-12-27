// Checks the initial JavaScript budget. Run after `npm run build`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  BUDGET_BYTES,
  PRECACHE_BUDGET_BYTES,
  initialChunks,
  lateFiles,
  precacheUrls,
} from './bundle-size-lib.mjs';

const dist = join(process.cwd(), 'dist');
const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));

let total = 0;
for (const file of initialChunks(manifest, 'index.html')) {
  const size = gzipSync(readFileSync(join(dist, file)), { level: 9 }).length;
  total += size;
  console.log(`${String(size).padStart(9)}  ${file}`);
}
console.log(`${String(total).padStart(9)}  total gzip bytes (budget ${String(BUDGET_BYTES)})`);

if (total >= BUDGET_BYTES) {
  console.error(`Initial JavaScript is over budget by ${String(total - BUDGET_BYTES)} bytes.`);
  process.exit(1);
}

// The install cache: the files that the service worker stores at the first visit (Phase 23, Task C1).
const installed = precacheUrls(readFileSync(join(dist, 'sw.js'), 'utf8'));
const late = lateFiles(installed);
if (late.length > 0) {
  console.error(`The install cache holds files that must load on first use:\n${late.join('\n')}`);
  process.exit(1);
}
let cached = 0;
for (const file of installed) cached += gzipSync(readFileSync(join(dist, file)), { level: 9 }).length;
console.log(
  `${String(cached).padStart(9)}  install cache gzip bytes, ${String(installed.length)} files (budget ${String(PRECACHE_BUDGET_BYTES)})`,
);
if (cached >= PRECACHE_BUDGET_BYTES) {
  console.error(`The install cache is over budget by ${String(cached - PRECACHE_BUDGET_BYTES)} bytes.`);
  process.exit(1);
}
