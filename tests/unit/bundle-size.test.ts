import { describe, expect, test } from 'vitest';
import {
  initialChunks,
  BUDGET_BYTES,
  PRECACHE_BUDGET_BYTES,
  lateFiles,
  precacheUrls,
} from '../../scripts/bundle-size-lib.mjs';

const manifest = {
  'index.html': { file: 'assets/index.js', isEntry: true, imports: ['_a.js'], css: ['assets/index.css'] },
  '_a.js': { file: 'assets/a.js', imports: ['_b.js'], dynamicImports: ['src/lazy.ts'] },
  '_b.js': { file: 'assets/b.js', imports: ['_a.js'] },
  'src/lazy.ts': { file: 'assets/lazy.js', isDynamicEntry: true, imports: ['_b.js'] },
};

describe('initialChunks', () => {
  test('follows static imports from the entry and skips dynamic imports', () => {
    expect(initialChunks(manifest, 'index.html').sort()).toEqual([
      'assets/a.js',
      'assets/b.js',
      'assets/index.js',
    ]);
  });

  test('throws when the entry is missing', () => {
    expect(() => initialChunks(manifest, 'missing.html')).toThrow('missing.html');
  });

  test('the budget is 250,000 bytes', () => {
    expect(BUDGET_BYTES).toBe(250_000);
  });
});

describe('the install cache (Phase 23, Task C1)', () => {
  const sw =
    'e.precacheAndRoute([{url:"index.html",revision:"1"},{url:"assets/index-a1.js",revision:null},' +
    '{url:"assets/newsreader-latin-opsz-normal-b2.woff2",revision:null}])';

  test('reads the file list of the service worker', () => {
    expect(precacheUrls(sw)).toEqual([
      'index.html',
      'assets/index-a1.js',
      'assets/newsreader-latin-opsz-normal-b2.woff2',
    ]);
  });

  test('finds a font or a backdrop photo that must load on first use', () => {
    expect(lateFiles(precacheUrls(sw))).toEqual([]);
    expect(
      lateFiles(['assets/fonts/lora-latin-c3.woff2', 'assets/scene-rain-d4.webp', 'assets/atmo-sea-e5.webp']),
    ).toHaveLength(3);
  });

  test('the budget is under the 3.4 MB of before', () => {
    expect(PRECACHE_BUDGET_BYTES).toBeLessThan(3_400_000);
  });
});
