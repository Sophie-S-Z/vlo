import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

interface VercelHeaders {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

/**
 * The headers that Vercel sends on every path, so `vite preview` runs under the production CSP. A build
 * with a Supabase project that vercel.json does not list yet, such as the fake project of the browser
 * tests, adds its origin to connect-src, as vercel.json does for the real project (plan Task E1).
 */
function productionHeaders(supabase: string): Record<string, string> {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as VercelHeaders;
  const all = config.headers.find((h) => h.source === '/(.*)');
  const headers = Object.fromEntries((all?.headers ?? []).map((h) => [h.key, h.value]));
  const csp = headers['Content-Security-Policy'];
  let origin = '';
  try {
    const url = new URL(supabase);
    if (url.protocol === 'https:') origin = url.origin;
  } catch {
    origin = '';
  }
  if (csp && origin !== '' && !csp.includes(origin))
    headers['Content-Security-Policy'] = csp.replace('connect-src ', `connect-src ${origin} `);
  return headers;
}

/**
 * The interface fonts that the service worker installs: the Latin and Latin Extended files of Newsreader,
 * Familjen Grotesk and IBM Plex Mono, as `styles/index.css` imports them. Every other font file loads on first
 * use and goes under assets/fonts/: the writing fonts, the other alphabets of the interface fonts (the browser
 * asks for them only for a character in their range) and MathLive's KaTeX fonts (Phase 23, Task C1).
 */
const INSTALLED_FONT = /^(newsreader|familjen-grotesk|ibm-plex-mono)-latin(-ext)?-/;

function isLateFont(name: string): boolean {
  return /\.(woff2?)$/.test(name) && !INSTALLED_FONT.test(name);
}

/** The app version from package.json, for the usage report (plan Task E5). */
const VERSION = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
).version;

export default defineConfig({
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(VERSION) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      strategies: 'generateSW',
      injectRegister: false,
      includeAssets: ['icons/favicon-48.png', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Vlo',
        short_name: 'Vlo',
        description: 'Write in flow. A free, local-first writing app for novelists, memoirists and poets.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#0b0e14',
        background_color: '#0b0e14',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Quick capture (F48): the app icon's shortcut and the share sheet open the quick note screen.
        shortcuts: [{ name: 'Quick note', url: '/capture' }],
        share_target: {
          action: '/capture',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
      },
      workbox: {
        navigateFallback: '/index.html',
        // The WordPress.com sign-in comes back to its own page, never to the app (Phase 17 Publish).
        navigateFallbackDenylist: [/^\/wpcom-callback\.html/],
        globPatterns: ['**/*.{js,css,html,png,woff2,webmanifest}'],
        // The fonts under assets/fonts/ are not in the install cache. Each one is cached the first time it loads.
        // The pronouncing dictionary of the Craft labels (about 1 MB gzip) is not in the install cache
        // either (plan decision D2). It is cached the first time a poet turns the labels on. The in-browser
        // AI engine (about 2 MB gzip, Phase 4 plan decision P3) is cached the first time a writer picks it.
        // The speech-to-text worker and its ONNX Runtime file (about 7 MB gzip, Phase 11 plan Task K9) are
        // cached the first time a writer turns speech into text. The worker of the natural voices is cached
        // the first time a writer reads with one, and it runs the same ONNX Runtime file. The PDF reader's
        // worker (about 400 KB gzip) is cached the first time a writer imports a PDF. The spelling and grammar
        // check (Harper, about 8.5 MB gzip with its dictionary) is cached the first time a writer turns it on.
        // The thesaurus (WordNet, about 1.8 MB gzip) is cached the first time a writer opens it, and the
        // parts-of-speech tagger the first time a writer shows the parts of speech.
        globIgnores: [
          'assets/fonts/**',
          'assets/craft/**',
          'assets/ai-model/**',
          'assets/transcribe.worker-*',
          'assets/speak.worker-*',
          'assets/pdf.worker-*',
          'assets/grammar.worker-*',
          'assets/grammar/**',
          'assets/thesaurus/**',
          'assets/pos/**',
        ],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/craft\/[^/]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-craft-dictionary',
              // The file name carries a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /\/assets\/ai-model\/[^/]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-ai-engine',
              // The file name carries a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          // Each cache name is in src/features/voice, whose Delete buttons free them.
          ...(
            [
              [/\/assets\/transcribe\.worker-[^/]+\.js$/, 'vlo-speech-engine'],
              [/\/assets\/speak\.worker-[^/]+\.js$/, 'vlo-voice-engine'],
              [/\/assets\/ort-wasm-[^/]+\.wasm$/, 'vlo-onnx-runtime'],
            ] as const
          ).map(([urlPattern, cacheName]) => ({
            urlPattern,
            handler: 'CacheFirst' as const,
            options: {
              cacheName,
              // The file names carry a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          })),
          {
            urlPattern: /\/assets\/(?:grammar\.worker-[^/]+\.js|grammar\/[^/]+\.js|harper_wasm_[^/]+\.wasm)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-grammar-check',
              // The file names carry a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 8 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /\/assets\/(?:thesaurus|pos)\/[^/]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-word-data',
              // The file names carry a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 12 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /\/assets\/pdf\.worker-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-pdf-reader',
              // The file name carries a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // The photographs of the scenes and atmospheres are not in the install cache either. Each one is
            // cached the first time it shows.
            urlPattern: /\/assets\/(?:scene|atmo)-[^/]+\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-backdrops',
              // File names carry a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 40 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /\/assets\/fonts\/[^/]+\.woff2?$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vlo-writing-fonts',
              // File names carry a content hash, so a cached file never goes stale.
              expiration: { maxEntries: 400 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // The TrueType files that PDF and EPUB exports embed. Their names carry no hash, so the cached
            // copy serves the export at once and a changed file replaces it in the background.
            urlPattern: /\/fonts\/[^/]+\/[^/]+\.ttf$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'vlo-export-fonts',
              expiration: { maxEntries: 120 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Module workers, so the export worker loads each format's code only when the writer picks it.
  worker: {
    format: 'es',
    rolldownOptions: {
      output: {
        // The pronouncing dictionary goes under assets/craft/, Harper under assets/grammar/, WordNet under
        // assets/thesaurus/ and the tagger under assets/pos/, so the install leaves them out.
        chunkFileNames: (chunk) => {
          const has = (name: string) => chunk.moduleIds.some((id) => id.includes(name));
          if (has('cmu-pronouncing-dictionary')) return 'assets/craft/[name]-[hash].js';
          if (has('harper.js')) return 'assets/grammar/[name]-[hash].js';
          if (has('thesaurus.json')) return 'assets/thesaurus/[name]-[hash].js';
          if (has('/wink-')) return 'assets/pos/[name]-[hash].js';
          return 'assets/[name]-[hash].js';
        },
      },
    },
  },
  build: {
    manifest: true,
    sourcemap: true,
    // Fonts stay as files: the CSP allows fonts only from 'self', not from data: URLs.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    rolldownOptions: {
      output: {
        // The writing fonts go under assets/fonts/, so the service worker can leave them out of its install.
        // The WebLLM library goes under assets/ai-model/, so the install leaves it out.
        chunkFileNames: (chunk) =>
          chunk.moduleIds.some((id) => id.includes('@mlc-ai/web-llm'))
            ? 'assets/ai-model/[name]-[hash].js'
            : 'assets/[name]-[hash].js',
        assetFileNames: (asset) =>
          isLateFont(asset.names[0] ?? '')
            ? 'assets/fonts/[name]-[hash][extname]'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
  preview: {
    headers: productionHeaders(
      process.env.VITE_SUPABASE_URL ?? loadEnv('production', process.cwd(), 'VITE_').VITE_SUPABASE_URL ?? '',
    ),
  },
});
