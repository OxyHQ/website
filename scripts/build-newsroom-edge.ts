#!/usr/bin/env bun
/**
 * Bundle the Newsroom edge renderer (`src/ssr/newsroomEdge.tsx`) into
 * `dist-edge/newsroom-edge.generated.js`, for `functions/_middleware.ts` to
 * import.
 *
 * The renderer is the real `<SEO>` and article components, which only resolve
 * through this project's Vite config (aliases, `?raw`, platform extensions), so
 * it is built by Vite and handed to Wrangler as a finished module. Wrangler
 * bundles `functions/` when `wrangler pages deploy` runs, after `bun run build`
 * has produced this file; a checkout that has not built it still typechecks
 * (`functions/generated-modules.d.ts`) and the middleware falls back to the
 * shell (`functions/newsroom-edge.ts`).
 *
 * The output is one module, with the per-locale dictionaries inlined and still
 * lazy: evaluated only for the locale asked for.
 */
import { build } from 'vite';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const WEBSITE_ROOT = path.resolve(import.meta.dir, '..');
export const EDGE_DIR = path.join(WEBSITE_ROOT, 'dist-edge');
export const EDGE_ENTRY = 'newsroom-edge.generated.js';

/** The bundle a Worker may carry, with room: Pages Functions allow 3 MB compressed on the free plan. */
export const EDGE_BUNDLE_BYTES_LIMIT = 6 * 1024 * 1024;

await rm(EDGE_DIR, { recursive: true, force: true });
await mkdir(EDGE_DIR, { recursive: true });

// Plugins of the application build that have nothing to do with this graph, or
// that would fail it: the docs index is virtual, the image optimizer rewrites
// `public/`, and the Scalar patch insists its two modules were built.
const UNRELATED_PLUGINS = ['vite-plugin-image-optimizer', 'oxy-scalar-landmarks'];

await build({
  configFile: path.join(WEBSITE_ROOT, 'vite.config.ts'),
  logLevel: 'error',
  plugins: [
    {
      name: 'oxy-newsroom-edge-without-docs-pages',
      enforce: 'pre' as const,
      resolveId(id: string) {
        return id === 'virtual:docs-chunks' ? '\0newsroom-edge:docs-chunks' : undefined;
      },
      load(id: string) {
        return id === '\0newsroom-edge:docs-chunks'
          ? 'export const fileBuckets = {}; export const pageChunks = {}; export const sourceChunks = {};'
          : undefined;
      },
    },
    {
      // Under the `browser` condition this package decodes entities with
      // `document.createElement`, which a Worker has no `document` for. Its
      // `index.js` is the same decoder over a table, with no environment.
      name: 'oxy-newsroom-edge-entity-decoder',
      enforce: 'pre' as const,
      async resolveId(id, importer, options) {
        if (id !== 'decode-named-character-reference') return undefined;
        const resolved = await this.resolve(id, importer, { ...options, skipSelf: true });
        return resolved
          ? { ...resolved, id: resolved.id.replace(/index\.dom\.js$/, 'index.js') }
          : null;
      },
    },
    {
      name: 'oxy-newsroom-edge-strip-plugins',
      enforce: 'pre' as const,
      configResolved(resolved) {
        const plugins = resolved.plugins as Array<{ name: string }>;
        for (let i = plugins.length - 1; i >= 0; i--) {
          if (UNRELATED_PLUGINS.includes(plugins[i]?.name ?? '')) plugins.splice(i, 1);
        }
      },
    },
  ],
  build: {
    ssr: 'src/ssr/newsroomEdge.tsx',
    outDir: EDGE_DIR,
    emptyOutDir: false,
    copyPublicDir: false,
    minify: true,
    rollupOptions: {
      // The application's vendor chunking would split this into a dozen files.
      output: { format: 'esm', entryFileNames: EDGE_ENTRY, codeSplitting: false },
    },
  },
  // The Worker reads no environment: the API origin is a constant in the middleware.
  define: { 'import.meta.env.VITE_API_URL': JSON.stringify('https://website-api.oxy.so') },
  ssr: { noExternal: true, target: 'webworker' },
});

const { size } = await stat(path.join(EDGE_DIR, EDGE_ENTRY));
console.log(`[newsroom-edge] wrote dist-edge/${EDGE_ENTRY} (${(size / 1024).toFixed(0)} kB)`);
if (size > EDGE_BUNDLE_BYTES_LIMIT) {
  throw new Error(
    `[newsroom-edge] ${size} bytes is over the ${EDGE_BUNDLE_BYTES_LIMIT} byte budget: ` +
      'the renderer is carrying more of the application than it should.',
  );
}
