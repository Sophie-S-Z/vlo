// Builds the Vlo browser extension (design 8.5) into dist-extension/, and dist-extension.zip for a store.
// Each script is one classic file with no imports, as content scripts need. Run: npm run extension, or
// npm run extension -- --dev for a build that also runs on a local Vlo.
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}dist-extension/`;
const ENTRIES = ['counter', 'bridge', 'background', 'popup'];

await rm(out, { recursive: true, force: true });
for (const entry of ENTRIES) {
  await build({
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    resolve: { alias: { '@': `${root}src` } },
    build: {
      outDir: out,
      emptyOutDir: false,
      target: 'es2022',
      lib: {
        entry: `${root}extension/${entry}.ts`,
        formats: ['iife'],
        name: entry,
        fileName: () => `${entry}.js`,
      },
    },
  });
}
for (const file of ['popup.html', 'popup.css']) await copyFile(`${root}extension/${file}`, out + file);
// The store build trusts only Vlo's own site. `--dev` also trusts a Vlo on this computer (any port of
// localhost), for the browser test and a local preview.
const manifest = JSON.parse(await readFile(`${root}extension/manifest.json`, 'utf8'));
if (!process.argv.includes('--dev'))
  for (const script of manifest.content_scripts)
    for (const key of ['matches', 'exclude_matches'])
      if (script[key]) script[key] = script[key].filter((match) => !match.startsWith('http://localhost'));
await writeFile(`${out}manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
await mkdir(`${out}icons`);
await copyFile(`${root}public/icons/favicon-48.png`, `${out}icons/icon-48.png`);
await copyFile(`${root}public/icons/icon-192.png`, `${out}icons/icon-192.png`);

const zip = new JSZip();
for (const name of await readdir(out, { recursive: true, withFileTypes: true })) {
  if (!name.isFile()) continue;
  const path = `${name.parentPath}/${name.name}`.slice(out.length).replace(/^\//, '');
  zip.file(path, await readFile(out + path));
}
await writeFile(`${root}dist-extension.zip`, await zip.generateAsync({ type: 'uint8array' }));
console.log(
  `The extension is in dist-extension/ (${String(ENTRIES.length)} scripts) and dist-extension.zip.`,
);
