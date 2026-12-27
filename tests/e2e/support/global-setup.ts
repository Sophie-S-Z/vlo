import { fileURLToPath } from 'node:url';
import type { FullConfig } from '@playwright/test';
import { build } from 'vite';
import { SEED_BUNDLE_DIR } from './seed-bundle';

/**
 * Stops the run when the served app is not the test build. Playwright uses a server that already runs on the
 * port, and a build with the committed `.env` would send the tests to the live Supabase project.
 */
async function refuseLiveBuild(baseURL: string): Promise<void> {
  const page = await (await fetch(baseURL)).text();
  const entry = /src="(\/assets\/index-[^"]+\.js)"/.exec(page)?.[1];
  const code = entry ? await (await fetch(new URL(entry, baseURL))).text() : '';
  if (!code.includes('https://vlo-test.supabase.co'))
    throw new Error(
      `The app on ${baseURL} is not the test build. Stop that server, then run the tests again.`,
    );
}

/** Checks the served app, then builds tests/fixtures/seed-entry.ts into a script that defines `window.vloSeed`. */
export default async function globalSetup(config: FullConfig): Promise<void> {
  await refuseLiveBuild(config.projects[0]?.use.baseURL ?? 'http://localhost:4173');
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../src', import.meta.url)) } },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      outDir: SEED_BUNDLE_DIR,
      emptyOutDir: true,
      minify: false,
      lib: {
        entry: fileURLToPath(new URL('../../fixtures/seed-entry.ts', import.meta.url)),
        formats: ['iife'],
        name: 'vloSeedBundle',
        fileName: () => 'seed.js',
      },
    },
  });
}
