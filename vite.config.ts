import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { defineConfig, type Plugin } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import mdx from '@mdx-js/rollup';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import rehypeSlug from 'rehype-slug';
import mdxHeadings from './scripts/vite-mdx-headings';
import statementDrafts from './scripts/vite-statement-drafts';
import docsChunks from './scripts/vite-docs-chunks';
import oxyosReleasesFeed from './scripts/vite-oxyos-releases-feed';
import { scalarLandmarks } from './scripts/vite-scalar-landmarks';
import reactNativeWeb from 'vite-plugin-react-native-web';
import { visualizer } from 'rollup-plugin-visualizer';

const require = createRequire(import.meta.url);
const emptyModule = path.resolve(import.meta.dirname, 'src/lib/empty-module.js');

// Bloom / services ship `'worklet'` directives but not the Babel-plugin
// `__workletHash` metadata. Reanimated's `useHandler` (used by
// `useAnimatedScrollHandler` in Bloom's BottomSheet) rejects plain functions
// even on web, so we must run `react-native-reanimated/plugin` over those
// packages.
const oxySoWorkletPath = /[/\\]node_modules[/\\]@oxy\.so[/\\](?:bloom|services)[/\\]/;

/**
 * Transform `@oxy.so/bloom` / `@oxy.so/services` with the Reanimated Babel
 * plugin. Implemented as a dedicated Vite plugin (not `@rolldown/plugin-babel`)
 * so we can strip Vite's `?v=` query from `filename` — Reanimated's plugin
 * `fs.readFileSync`s the filename and ENOENTs on query-suffixed paths.
 */
function oxySoReanimatedWorklets() {
  // Lazy-require so config evaluation doesn't pay the Babel cost until first
  // transform, and so CJS `react-native-reanimated/plugin` loads cleanly.
  let babelTransform: typeof import('@babel/core').transformSync | undefined;
  let reanimatedPlugin: import('@babel/core').PluginTarget | undefined;

  return {
    name: 'oxy-so-reanimated-worklets',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      const file = id.split('?', 1)[0];
      if (!oxySoWorkletPath.test(file)) return null;
      if (!/\.[cm]?[jt]sx?$/.test(file)) return null;

      if (!babelTransform) {
        babelTransform = require('@babel/core').transformSync;
        reanimatedPlugin = require('react-native-reanimated/plugin');
      }
      if (!babelTransform || !reanimatedPlugin) return null;

      const result = babelTransform(code, {
        filename: file,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        // Bloom/services may resolve to `.tsx` / JSX source (react-native
        // export condition or monorepo). Babel does not enable those parsers
        // by default — without this, transformSync throws a syntax error.
        parserOpts: {
          plugins: ['jsx', 'typescript'],
        },
        // `substituteWebPlatformChecks` folds `isWeb()` / `shouldBeUseWeb()`
        // to `true` at transform time for the web target.
        plugins: [[reanimatedPlugin, { substituteWebPlatformChecks: true }]],
      });
      if (!result?.code) return null;
      return { code: result.code, map: result.map };
    },
  };
}

/**
 * `@mdx-js/rollup` drops the query before matching, so a `?raw` import of a
 * doc (the docs "Copy as Markdown" source) would be compiled to JavaScript
 * too. Leave those to Vite, which serves them as the file's text.
 */
function mdxExceptRaw(options: Parameters<typeof mdx>[0]): Plugin {
  const plugin = mdx(options);
  return {
    ...plugin,
    enforce: 'pre',
    transform(code, id) {
      if (/[?&]raw\b/.test(id)) return null;
      return plugin.transform.call(this, code, id);
    },
  };
}

/**
 * The vendor chunk a `node_modules` module belongs to, by package. See
 * `codeSplitting` below for how the names are used.
 */
function vendorChunk(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined;
  const inPkg = (...names: string[]) => names.some((name) => id.includes(`node_modules/${name}/`));

  // Wallet stack — only ever needed on FairCoin routes. Keeping it in
  // one chunk means oxy.so never fetches any of it.
  if (inPkg('wagmi', '@wagmi', 'viem', '@walletconnect', '@coinbase', 'ox', 'abitype')) {
    return 'vendor-wallet';
  }
  // 3D globe — one lazy component on /ai uses it.
  if (inPkg('three', '@react-three')) return 'vendor-three';
  // The app shell: the Oxy SDK, Bloom, and the react-native-web stack
  // they are built on. One chunk because it is one unit in practice —
  // every route mounts OxyProvider + BloomThemeProvider, and rolldown
  // merges the rnw modules in here anyway since Bloom is their only
  // consumer. Confirmed with `bun run analyze`.
  if (
    inPkg(
      '@oxy.so',
      'react-native-web',
      'react-native-reanimated',
      'react-native-gesture-handler',
      'react-native-svg',
      '@expo/vector-icons',
      'expo-modules-core',
    )
  ) {
    return 'vendor-oxy';
  }
  if (inPkg('framer-motion', 'motion-dom', 'motion-utils')) return 'vendor-motion';
  if (inPkg('swiper')) return 'vendor-carousel';
  // Keep Scalar's default import boundaries. Grouping all of @scalar puts the
  // REST viewer in the initial chunk through Zod, which public content also uses.
  if (inPkg('react', 'react-dom', 'react-router', 'react-router-dom', 'scheduler')) {
    return 'vendor-react';
  }
  if (inPkg('@tanstack')) return 'vendor-query';
  return undefined;
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    docsChunks(),
    oxyosReleasesFeed(),
    reactNativeWeb(),
    tailwindcss(),
    svgr(),
    // MDX runs before React so JSX in synced docs becomes valid React.
    // `remarkFrontmatter` parses `---` YAML blocks as data (so they can
    // include angle brackets without parser errors). `remarkMdxFrontmatter`
    // then exposes that data as `export const frontmatter = {...}` on the
    // compiled module — loaders read it via `module.frontmatter` instead of
    // re-parsing the raw source (which `enforce: 'pre'` would also transform).
    // Adds `export const headings` to every MDX module, before the compiler
    // turns the document into JavaScript.
    statementDrafts(),
    scalarLandmarks(),
    mdxHeadings(),
    mdxExceptRaw({
      remarkPlugins: [remarkFrontmatter, remarkMdxFrontmatter, remarkGfm],
      rehypePlugins: [rehypeSlug],
      providerImportSource: '@mdx-js/react',
    }),
    // `react-native-reanimated` ships `lib/module/*.js` files that contain
    // untransformed JSX (e.g. `component/LayoutAnimationConfig.js`). Vite 8 /
    // rolldown defaults to treating `.js` files as plain JavaScript — JSX
    // parsing is disabled. Those files produce `[PARSE_ERROR] Unexpected JSX
    // expression` / `[builtin:vite-transform] Unexpected JSX expression` during
    // the production build.
    //
    // The fix: intercept those files in a `load` hook and return them with
    // `moduleType: 'jsx'`. Rolldown's `ModuleType` union includes `'jsx'`,
    // which instructs the bundler (and the OXC transform wired by
    // `@vitejs/plugin-react`) to parse and transform the file as JSX rather
    // than plain JS.
    {
      name: 'reanimated-jsx',
      enforce: 'pre',
      load(id) {
        if (
          id.includes('node_modules/react-native-reanimated') &&
          id.endsWith('.js') &&
          !id.includes('\0')
        ) {
          return { code: fs.readFileSync(id, 'utf-8'), moduleType: 'jsx' };
        }
        return undefined;
      },
    },
    // Workletize Bloom/services before other transforms see them.
    oxySoReanimatedWorklets(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    ViteImageOptimizer({
      // Keep Kaana's byte-pinned SVG and the final, already optimized share
      // JPEGs intact. Re-encoding the illustrations introduces color fringes.
      exclude: /(?:kaana\.svg|images\/social\/[\w-]+\.jpg)$/,
      jpg: { quality: 80, progressive: true },
      jpeg: { quality: 80, progressive: true },
      png: { quality: 80, effort: 4 },
      webp: { quality: 80, effort: 4 },
      avif: { quality: 65, effort: 4 },
      svg: {
        plugins: ['preset-default', 'sortAttrs', 'removeEmptyAttrs'],
      },
      includePublic: true,
      logStats: true,
    }),
    // Bundle treemap, opt-in via ANALYZE=1. The chunking strategy in
    // `build.rollupOptions` is only defensible if it can be checked; without
    // this, "which package is in the entry graph" is guesswork.
    // Writes outside dist/ so an analysis run never ships to Cloudflare.
    process.env.ANALYZE
      ? visualizer({
          filename: 'node_modules/.tmp/bundle-stats.html',
          template: 'treemap',
          gzipSize: true,
          brotliSize: true,
        })
      : null,
  ],
  resolve: {
    // Prefer `.web.js` platform variants over `.js` — react-native-gesture-handler
    // ships `.web.js` stubs for files (e.g. `getShadowNodeFromRef.web.js`) that
    // contain dynamic `require()` calls to Flow-typed react-native internals in
    // their native counterpart. Without this ordering Vite resolves the native
    // version and rolldown tries to statically parse those Flow files, producing
    // `[PARSE_ERROR] Flow is not supported`. Order mirrors Metro's default.
    extensions: [
      '.web.js',
      '.web.ts',
      '.web.tsx',
      '.mjs',
      '.js',
      '.mts',
      '.ts',
      '.jsx',
      '.tsx',
      '.json',
    ],
    tsconfigPaths: true,
    alias: [
      { find: /^react-native\/Libraries\/.*/, replacement: emptyModule },
      {
        find: 'react-native-screens',
        replacement: path.resolve(import.meta.dirname, 'src/lib/shims/react-native-screens.js'),
      },
      {
        find: '@react-native/assets-registry/registry',
        replacement: 'react-native-web/dist/modules/AssetRegistry',
      },
      { find: 'expo-web-browser', replacement: emptyModule },
      { find: 'expo-image-manipulator', replacement: emptyModule },
      // Native-only spec helper that `react-native-svg` and Bloom's
      // `BottomSheet` pull in transitively. `react-native-web` doesn't ship
      // this path, so we resolve it to a noop shim — see
      // `src/lib/codegenNativeComponentShim.ts`. The alias must precede the
      // bare `react-native` mapping below so it matches first.
      {
        find: /^react-native\/Libraries\/Utilities\/codegenNativeComponent$/,
        replacement: path.resolve(import.meta.dirname, 'src/lib/codegenNativeComponentShim.ts'),
      },
      // `react-native-svg` eagerly imports its Fabric (new-architecture)
      // native modules even on web. Those modules call
      // `TurboModuleRegistry.getEnforcing(...)` which `react-native-web`
      // doesn't export, so we redirect them to a noop default export — the
      // SVG primitives that read these modules are gated on
      // `Platform.OS === 'ios' | 'android'`, so the web bundle never reaches
      // them at runtime.
      {
        find: /^react-native-svg\/lib\/module\/fabric\/.+$/,
        replacement: path.resolve(import.meta.dirname, 'src/lib/nativeSvgFabricShim.ts'),
      },
      // Route `from 'react-native'` to a thin shim that re-exports
      // `react-native-web` and adds the legacy native-only exports
      // (`TurboModuleRegistry`) that some RN packages — namely
      // `react-native-svg` — eagerly import on the web target. Without
      // the shim, those imports throw `MISSING_EXPORT` at bundle time even
      // though the runtime code paths are gated on `Platform.OS`.
      {
        find: /^react-native$/,
        replacement: path.resolve(import.meta.dirname, 'src/lib/reactNativeWebExtended.ts'),
      },
    ],
  },
  build: {
    // Emit build output under a versioned directory so every asset URL is new.
    //
    // A `_redirects` misconfiguration previously served `/index.html` with
    // status 200 for missing files, and `_headers` marks everything under
    // `/assets/*` as `immutable, max-age=31536000`. Browsers that requested a
    // hashed bundle before it existed therefore cached HTML under a `.js` URL
    // for a year and now refuse it ("Expected a JavaScript-or-Wasm module
    // script but the server responded with MIME type text/html"), leaving the
    // whole app blank. Filenames are content-hashed, so an unchanged chunk
    // keeps its poisoned URL — only a new path escapes it, and we cannot purge
    // a visitor's browser cache from here.
    //
    // Bump this suffix if the same class of poisoning ever happens again.
    assetsDir: 'assets/v4',
    // The largest chunks here (`vendor-scalar`, `vendor-three`) are lazy and
    // legitimately big, so a low ceiling would warn on every build and train
    // everyone to ignore the warning. What actually matters is which chunks the
    // entry graph pulls in, and that is what `bun run analyze` shows.
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        bloomPreview: path.resolve(import.meta.dirname, 'bloom-preview.html'),
      },
      output: {
        /**
         * Split the heavy vendors out of the entry graph.
         *
         * Without this there is no chunking strategy at all: rolldown emits one
         * chunk per module boundary it happens to find, Vite emits a
         * `modulepreload` for every one of them reachable from the entry, and
         * the homepage ended up preloading 66 files / ~1.3 MB compressed before
         * first paint.
         *
         * Grouped by lifecycle, not by size: things that change together and
         * are needed together belong in one cacheable file. Each group is
         * matched on a `node_modules/<pkg>/` path so a package that merely
         * mentions another one's name can't fall into the wrong bucket.
         * (`codeSplitting` rather than the deprecated `manualChunks`, which
         * cannot tell a statically imported module from a lazy one.)
         */
        codeSplitting: {
          groups: [
            {
              name: (id: string) => {
                const chunk = vendorChunk(id);
                return chunk === 'vendor-oxy' ? null : chunk;
              },
            },
            /**
             * The app shell, but only what an entry imports statically
             * (`$initial`). A name match alone moves a module here even when
             * it is reached only through `import()`, and every route preloads
             * this chunk: that put @oxy.so/services' account screens (which
             * OxyProvider loads with `import()` since 12.2.0) and the Bloom
             * parts only they use in every page's first paint. What the shell
             * loads lazily now stays in lazy chunks. Measured on the homepage:
             * this chunk 7.29 MB → 2.11 MB raw, first-paint JS 2.98 MB → 1.41 MB
             * gzip, with the same 32 preloads.
             */
            {
              name: 'vendor-oxy',
              test: (id: string) => vendorChunk(id) === 'vendor-oxy',
              tags: ['$initial'],
            },
          ],
        },
      },
    },
  },
  define: {
    __DEV__: JSON.stringify(mode !== 'production'),
    'process.env.NODE_ENV': JSON.stringify(mode === 'review' ? 'development' : mode),
    // Always use the same-origin read-only proxy in the local review session.
    ...(mode === 'review' ? { 'import.meta.env.VITE_API_URL': JSON.stringify('') } : {}),
  },
  optimizeDeps: {
    // `react-native-svg` ships CommonJS files inside its ESM build
    // (`lib/module/.../transform.js`, `transformToRn.js`, …) and its own ESM
    // modules import *named* exports from them. In source mode (excluded) Vite
    // can't resolve those named exports across the CJS↔ESM boundary, which
    // breaks any page that renders an SVG transform (e.g. the docs shell).
    // Pre-bundling the package bundles those files together so the interop is
    // resolved. The native Fabric paths it eagerly imports are redirected by
    // the `resolve.alias` entries above, which the optimizer honours.
    //
    // `react-native-reanimated` and `react-native-gesture-handler` are
    // pre-bundled here so esbuild resolves their cross-CJS/ESM interop during
    // dev mode. For the production build the `oxc` override above handles
    // the JSX in reanimated's `lib/module/` files directly via rolldown.
    //
    // `debug`, `expo-modules-core` and `color` are CJS-only
    // packages reached through the excluded `@oxy.so/services` subtree below.
    // `exclude` stops Vite prebundling that subtree, so in dev they are served
    // unbundled and `import x from 'cjs-pkg'` fails with "does not provide an
    // export named 'default'". Listing them lets esbuild resolve the interop up
    // front. Production is unaffected — rolldown bundles the whole graph.
    //
    // `@expo/vector-icons` and `react-native-qrcode-svg` are required peers of
    // `@oxy.so/services` that ship untransformed JSX in `.js` files. Served
    // unbundled they fail Vite's import-analysis parse ("invalid JS syntax").
    // Prebundling them here transforms the JSX up front, scoped to these two
    // packages (not a global loader), so their CJS interop stays intact.
    include: [
      'd3-geo',
      'debug',
      'color',
      'expo-modules-core',
      'expo-image',
      '@expo/vector-icons',
      // The SDK imports the icon families by subpath. `include` only covers the
      // specifier it is given, so without these two the family files are served
      // unbundled and their JSX fails Vite's import analysis — which takes the
      // whole app down, not just the icon.
      '@expo/vector-icons/Ionicons',
      '@expo/vector-icons/MaterialCommunityIcons',
      'react-native-qrcode-svg',
      // `@oxy.so/core`'s crypto polyfill default-imports `buffer`, which is CJS.
      'buffer',
      // Depends on zod 3 while the site uses zod 4. Served unbundled, its bare
      // `zod` import resolves to the one prebundled copy — the site's zod 4 —
      // and `.innerType()` (zod 3 only) throws at module load. Prebundled, it
      // carries its own zod.
      '@oxy.so/contracts',
      'react-native-svg',
      'react-native-reanimated',
      'react-native-gesture-handler',
    ],
    // Keep Bloom/services out of the dep optimizer so the Reanimated Babel
    // plugin (above) can attach `__workletHash` to their `'worklet'` callbacks.
    // Prebundling would ship the untransformed JS and throw
    // "Passed a function that is not a worklet" from `useHandler`.
    exclude: [
      '@react-native-async-storage/async-storage',
      'react-native-safe-area-context',
      '@oxy.so/bloom',
      '@oxy.so/services',
    ],
  },
  server: {
    host: true,
    forwardConsole: true,
    proxy: {
      '/api':
        mode === 'review'
          ? {
              target: 'https://website-api.oxy.so',
              changeOrigin: true,
              // Only anonymous reads leave this machine. Avoid forwarding
              // session cookies, bearer tokens or other local request headers.
              bypass(request) {
                if (request.method !== 'GET' && request.method !== 'HEAD') return false;
                request.headers = { accept: 'application/json' };
              },
              configure(proxy) {
                proxy.on('proxyRes', (response) => {
                  delete response.headers['set-cookie'];
                });
              },
            }
          : 'http://localhost:4000',
    },
  },
}));
