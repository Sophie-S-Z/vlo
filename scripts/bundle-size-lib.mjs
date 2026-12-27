/** Initial JavaScript budget, gzip, without lazy chunks (spec section 12). */
export const BUDGET_BYTES = 250_000;

/**
 * Lists the JavaScript files that load before first render: the entry and every static import,
 * followed through the Vite manifest. Dynamic imports (lazy chunks) are left out.
 */
export function initialChunks(manifest, entry) {
  if (!(entry in manifest)) throw new Error(`Entry ${entry} is not in the Vite manifest.`);
  const seen = new Set();
  const files = [];
  const stack = [entry];
  while (stack.length > 0) {
    const key = stack.pop();
    if (seen.has(key)) continue;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) continue;
    if (chunk.file.endsWith('.js')) files.push(chunk.file);
    for (const next of chunk.imports ?? []) stack.push(next);
  }
  return files;
}

/**
 * The install cache budget, gzip (Phase 23, Task C1). The service worker installed about 3.4 MB before the
 * KaTeX fonts and the other alphabets of the interface fonts moved to first use, and about 3.0 MB after.
 */
export const PRECACHE_BUDGET_BYTES = 3_300_000;

/** Files that load on first use, never at install: the fonts under assets/fonts/ and the backdrop photos. */
const LATE = /^assets\/(?:fonts\/|(?:scene|atmo)-)/;

/** The files that the built service worker installs, from its precache list. */
export function precacheUrls(sw) {
  return [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1]);
}

/** The files of the list that must load on first use. */
export function lateFiles(urls) {
  return urls.filter((url) => LATE.test(url));
}
