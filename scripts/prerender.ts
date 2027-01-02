#!/usr/bin/env bun
/**
 * prerender.ts — build-time static SEO prerendering.
 *
 * The website is a Vite + React SPA on Cloudflare Pages. Out of the box,
 * every URL returns the same `dist/index.html`, so social crawlers (Open
 * Graph, X / Twitter, LinkedIn, Mention, Slack) only ever see the home
 * page's `<title>`, description, and OG image — every newsroom post,
 * docs page, help article, and academy lesson shares the same generic
 * meta. This script fixes that.
 *
 * Pipeline
 * --------
 *   1. Build the SSR bundle from `src/entry-build.ts`. It exports
 *      `renderSEO(props)`, which mounts the actual `<SEO>` component and
 *      returns the serialized `<head>` fragment, and `renderPage(url)`, which
 *      renders a route with the app's own component tree.
 *   2. Enumerate every prerenderable route:
 *        • Hand-curated static marketing routes (home, pricing, company…)
 *        • Help articles — walked from `src/content/help/**\/*.mdx` with
 *          per-article title + description pulled from MDX frontmatter.
 *        • Academy lessons — walked from `src/content/academy/**\/*.mdx`
 *          with per-lesson metadata from MDX frontmatter.
 *        • Newsroom posts — fetched from the live website API
 *          (`https://website-api.oxy.so/api/newsroom`).
 *        • Careers — Oxy's open roles from `/api/jobs`, which reads Clarity
 *          Jobs (skipped gracefully if it is unreachable).
 *        • Docs — every `(package, version, slug)` from
 *          `src/content/_synced/index.json`, using the page's title and
 *          description from the synced metadata.
 *   3. For each route, derive per-route SEO props from the data above
 *      (or from i18n dictionaries for static pages), call `renderSEO`,
 *      and write `dist/<path>/index.html` by splicing the head into the
 *      original `dist/index.html` shell and the page's content into `#root`:
 *      its prose where it is a document, its server-rendered tree otherwise.
 *   4. Authenticated and dynamic surfaces (`/admin/*`, `/dashboard`,
 *      `/settings`, `/u/:username`) are deliberately left untouched —
 *      they stay client-rendered behind Cloudflare's SPA fallback.
 *
 * Every prerendered file is served as-is by Cloudflare Pages, with the SPA
 * taking over after the requested route is ready to paint.
 */

import { readFile, writeFile, mkdir, stat, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build as viteBuild } from 'vite';
import { fetchPrerender } from './prerender-fetch';
import {
  MAX_PROSE_CHARS,
  appShellDocument,
  applyHtmlLang,
  firstPaintFooter,
  firstPaintHeader,
  injectFirstPaint,
  injectHead,
  limitProse,
  stripExistingMeta,
  withStaticFallback,
} from './prerender-document';
import { documentDesign } from '../src/components/transparency/documentDesign';
import {
  renderNewsroomFirstPaintTheme,
  renderNewsroomCardFirstPaintThemes,
} from './newsroom-first-paint-theme';
import { NEWSROOM_FIRST_PAINT_LOGO } from './newsroom-first-paint-logo';
import { parseFrontmatter, stripFrontmatter } from './mdx-frontmatter';
import { buildHelpArticleRoute, type HelpArticleRoute } from './help-prerender';
import { renderHelpArticleDocument } from './help-document';
import { HELP_ARTICLE_SLUG, type HelpCmsArticle } from '../src/lib/helpCms';
import { buildStatementRoutes, readStatementFiles } from './statements-routes';
import { renderFaircoinParticipation } from './faircoin-participation-prerender';
import { faircoinParticipationRoute } from '../src/lib/faircoin-participation-routes';
import { FAIRCOIN_APP_SEO } from '../src/lib/faircoin-app-seo';
import { FAIRCOIN_APP_DOCUMENT_PAGES } from '../src/lib/faircoin-routes';
import { localizedSeoCopy } from './localized-seo';
import { faircoinCopy } from '../src/components/faircoin/copy/dictionaries';
import { appSeoDescription } from '../src/data/productSites';
import {
  assertDeploymentFileBudget,
  countDeploymentFiles,
  CF_PAGES_FILE_LIMIT,
  FILE_BUDGET,
} from './deployment-file-budget';
import type { SyncedIndex } from './types.ts';
import {
  buildSitemapIndexXml,
  buildSitemapXml,
  classifyRoute,
  SITEMAP_CHILDREN,
  toW3CDate,
  type SitemapEntry,
} from './sitemap.ts';
import { createSourceDates } from './route-sources.ts';
import { splitPageHtml } from './page-html.ts';
import { loadPageStyles } from './page-styles.ts';
import { buildLlmsFull, LLMS_PRODUCT_PATHS, type LlmsPage } from './llms-full.ts';
import { withDocumentTrailingSlash } from '../src/lib/seoUrl';
import { MENTION_DESCRIPTION, MENTION_TITLE } from '../src/components/mention/copy';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { newsroomThemeFor } from '../src/lib/newsroom-theme';
import { INITIAL_NEWSROOM_ARTICLE_COUNT, orderNewsroomSummaries } from '../src/lib/newsroom-index';
import { buildRedirectsFile } from './redirects.ts';
import {
  ACCOUNT_DELETION_PAGE,
  CHILD_SAFETY_PAGE,
  COUNTER_NOTICE_PAGE,
  hasLegalTranslation,
  LEGAL_DOCUMENTS,
  REPORT_CONTENT_PAGE,
  TRANSLATED_LEGAL_SLUGS,
  TRANSPARENCY_DOCUMENTS,
} from '../src/lib/transparency';
import { readLegalPublication, renderLegalPublication } from './legal-prerender';
import { escapeHtml } from './escape-html';
import type { SeoData } from '../src/lib/seo';
import type { SEOLocaleSeed } from '../src/entry-server';
import type { RenderedPage } from '../src/entry-pages';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, interpolate, type Locale } from '../src/lib/i18n/types';
import en, { type Translations } from '../src/lib/i18n/locales/en';
import { HOME_HERO_POSTER_SIZES, HOME_HERO_POSTER_SRCSET } from '../src/lib/homeFirstPaint';
import { HORIZON_SEO } from '../src/data/ecosystem/map';
import { INITIATIVE_SEO } from '../src/data/initiative';
import { marketingCanvasClass } from '../src/lib/marketingCanvas';
import { BLOOM_SEO } from '../src/content/bloom-landing';
import { featureRequestDescription, featureRequestPath } from '../src/lib/featureRequest';
import { ACADEMY_COURSES } from '../src/content/academy-courses';
import { bloomComponentRoutes } from './bloom-component-routes.ts';
import { BUILD_SNAPSHOT } from '../src/lib/ai/snapshot';
import { modelPath } from '../src/lib/ai/modelId';
import { publisherName } from '../src/lib/ai/catalog';
import { APP_CARD_IMAGES } from '../src/data/appCardImages';
import { publicAppListing } from '../src/data/publicAppListing';
import { isRetiredAssistantProduct } from '../src/lib/retired-routes';
import { appSocialImage } from '../src/data/appSocialImages';
import { isConsolidatedApp } from '../src/data/consolidatedApps';
import { docsPageTitle } from '../src/content/docs-titles';
import { withDocsIntro } from '../src/content/docs-intro';
import { helpSocialImage } from '../src/data/helpSocialImages';
import { OXY_STORE_ID } from '../src/data/store-config';
import { createMercariaClient } from '@mercaria.co/sdk';
import { readMercariaCatalog } from '../src/lib/mercaria-store';

const storeProducts = (await readMercariaCatalog(createMercariaClient(), OXY_STORE_ID)).products;
import { brandConfig } from '../src/lib/seo';
import type { NewsroomPost, NewsroomPostSummary } from '../src/data/newsroom';
import {
  type NewsroomApiPost,
  buildNewsroomRoutes,
  normalizeNewsroomPost,
  renderNewsroomBootstrapTemplate,
  renderNewsroomIndexBootstrapTemplate,
} from './newsroom-prerender';
import { buildNewsroomRss } from './newsroom-feed';
import { renderNewsroomPostDocument } from './newsroom-document';
import { buildNewsroomCollectionStructuredData } from '../src/lib/newsroomSeo';
import {
  careerEmploymentLabel,
  careerJobMarkdown,
  careerJobPath,
  careerLocationLabel,
  careerSeoDescription,
  careerTeam,
  type CareerJob,
} from '../src/lib/careers';

// React 19.2's development JSX runtime expects a development renderer
// dispatcher. This script imports a production SSR bundle into Bun, so make
// the runtime mode explicit before that dynamic import; mixing the development
// JSX runtime with the production server renderer crashes on `getOwner()`.
process.env.NODE_ENV = 'production';

/** Course metadata by slug, so academy titles match what the SPA renders. */
const COURSE_BY_SLUG = new Map(ACADEMY_COURSES.map((course) => [course.slug, course]));
const courseTitle = (slug: string): string => COURSE_BY_SLUG.get(slug)?.title ?? prettifySlug(slug);

/**
 * The Academy's chrome strings, read from the English dictionary the SPA's
 * `t()` resolves for the default locale — so a prerendered academy `<title>`
 * is the one the SPA renders, and a copy edit to the dictionary cannot leave
 * the prerendered head behind.
 */
const ACADEMY_EN = en.academy;

const WEBSITE_ROOT = path.resolve(import.meta.dir, '..');
const DIST_DIR = path.join(WEBSITE_ROOT, 'dist');
const SOURCE_DATES = createSourceDates(WEBSITE_ROOT);
const SYNCED_LASTMOD = path.join(WEBSITE_ROOT, 'src', 'content', '_synced', 'lastmod.json');
const CHANGELOG_INDEX = path.join(WEBSITE_ROOT, 'src', 'content', '_changelog', 'index.json');
const SSR_DIR = path.join(WEBSITE_ROOT, 'dist-ssr');
const SYNCED_INDEX = path.join(WEBSITE_ROOT, 'src', 'content', '_synced', 'index.json');
const SYNCED_DIR = path.join(WEBSITE_ROOT, 'src', 'content', '_synced');
const HELP_DIR = path.join(WEBSITE_ROOT, 'src', 'content', 'help');
const ACADEMY_DIR = path.join(WEBSITE_ROOT, 'src', 'content', 'academy');
const COMPANY_DIR = path.join(WEBSITE_ROOT, 'src', 'content', 'company');
const STATEMENTS_DIR = path.join(WEBSITE_ROOT, 'src', 'content', 'statements');
/**
 * Backend origin for the CMS-driven content baked into the prerendered HTML.
 * Reads the same `VITE_API_URL` the SPA does (`src/api/client.ts`) so a staging
 * build prerenders staging content instead of silently baking in production;
 * the fallbacks are the production values used when the var is unset.
 */
const API_BASE = process.env.VITE_API_URL || 'https://website-api.oxy.so';
// Prerender needs article Markdown and editorial SEO fields. The public list is
// intentionally lightweight; `view=full` is the explicit build-time contract.
const NEWSROOM_API = `${API_BASE}/api/newsroom?view=full`;
const JOBS_API = `${API_BASE}/api/jobs`;
/** The help list caps `limit` at this many articles a page. */
const HELP_PAGE_SIZE = 50;
const HELP_API = `${API_BASE}/api/help`;
const PRODUCTS_API = `${API_BASE}/api/products`;
const FEATURES_API = `${API_BASE}/api/features`;
/** The features list caps `limit` server-side; asking for more returns this many. */
const FEATURE_PRERENDER_PAGE_SIZE = 50;
const SEO_API = `${API_BASE}/api/seo`;
const LOCALES_API = `${API_BASE}/api/locales`;

/** Canonical public origin, used to absolutise OG image URLs. */
const SITE_URL = 'https://oxy.so';

/** Per-route SEO contract. Mirrors `<SEO>`'s prop interface. */
interface SEOProps {
  title: string;
  description: string;
  canonicalPath: string;
  ogImage?: string;
  ogType?: string;
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  noIndex?: boolean;
  /** Absolute canonical for a page whose content is published on another site. */
  canonicalUrl?: string;
  /** The locales a Newsroom article is really translated into; see `<SEO>`. */
  translatedLocales?: readonly string[];
}

/** Renders a page's markdown with the app's own article components. */
type RenderMarkdownFn = (markdown: string) => string;
type RenderStructuredDataFn = (data: Record<string, unknown>) => string;

interface SsrRenderers {
  renderSEO: RenderSEOFn;
  renderMarkdownBody: RenderMarkdownFn;
  /** A CMS help article's prose, with its links in the article's language. */
  renderHelpMarkdown: (markdown: string, locale?: Locale) => string;
  renderNewsroomBody: (post: NewsroomPost, markdown: string, locale?: Locale) => string;
  renderNewsroomIndex: (
    posts: NewsroomPostSummary[],
    copy: Translations['newsroom'],
    locale?: Locale,
  ) => { body: string; head: string };
  renderStructuredData: RenderStructuredDataFn;
  renderPage: (url: string, locales?: SEOLocaleSeed[]) => Promise<RenderedPage>;
}

type RenderSEOFn = (
  input: SEOProps,
  seoData: SeoData | null,
  options?: { locale?: string; locales?: SEOLocaleSeed[] },
) => { head: string };

/* ── SSR bundle build ─────────────────────────────────────────────── */

async function buildSsrBundle(): Promise<SsrRenderers> {
  if (existsSync(SSR_DIR)) {
    await rm(SSR_DIR, { recursive: true });
  }

  console.log('[prerender] building SSR bundle…');
  await viteBuild({
    configFile: path.join(WEBSITE_ROOT, 'vite.config.ts'),
    logLevel: 'error',
    plugins: [
      // The synced docs are thousands of MDX modules, and their routes are
      // written from the markdown itself (`renderMarkdownBody`).
      {
        name: 'oxy-prerender-without-docs-pages',
        enforce: 'pre' as const,
        resolveId(id: string) {
          return id === 'virtual:docs-chunks' ? '\0prerender:docs-chunks' : undefined;
        },
        load(id: string) {
          return id === '\0prerender:docs-chunks'
            ? 'export const fileBuckets = {}; export const pageChunks = {}; export const sourceChunks = {};'
            : undefined;
        },
      },
      // The image optimizer plugin re-processes every public asset whenever
      // it sees a `dist/` outDir. For the SSR build we don't ship any
      // assets — we only need the JS bundle — and the dupe processing
      // costs a noisy minute on every prerender run. Strip the plugin.
      {
        name: 'oxy-prerender-strip-image-optimizer',
        enforce: 'pre' as const,
        configResolved(resolved) {
          const plugins = resolved.plugins as Array<{ name: string }>;
          // Splice in place — there's no immutable variant.
          for (let i = plugins.length - 1; i >= 0; i--) {
            if (plugins[i]?.name === 'vite-plugin-image-optimizer') {
              plugins.splice(i, 1);
            }
          }
        },
      },
    ],
    build: {
      ssr: 'src/entry-build.ts',
      outDir: SSR_DIR,
      emptyOutDir: true,
      rollupOptions: {
        output: { format: 'esm', entryFileNames: 'entry-build.js' },
      },
      // Server bundle is throwaway; skip minification + asset duplication.
      minify: false,
      copyPublicDir: false,
    },
    // Build-time page reads go to the same API the browser bundle was built for.
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify(API_BASE) },
    ssr: {
      // Bundle everything: the page tree is react-native-web code that only
      // resolves through this config's aliases, platform extensions and
      // worklet transform, none of which Node's resolver applies.
      noExternal: true,
    },
  });

  const ssrEntry = path.join(SSR_DIR, 'entry-build.js');
  const mod = (await import(`file://${ssrEntry}`)) as Partial<SsrRenderers>;
  if (typeof mod.renderSEO !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderSEO()');
  }
  if (typeof mod.renderMarkdownBody !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderMarkdownBody()');
  }
  if (typeof mod.renderHelpMarkdown !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderHelpMarkdown()');
  }
  if (typeof mod.renderNewsroomBody !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderNewsroomBody()');
  }
  if (typeof mod.renderNewsroomIndex !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderNewsroomIndex()');
  }
  if (typeof mod.renderStructuredData !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderStructuredData()');
  }
  if (typeof mod.renderPage !== 'function') {
    throw new Error('[prerender] SSR bundle did not export renderPage()');
  }
  return {
    renderSEO: mod.renderSEO,
    renderMarkdownBody: mod.renderMarkdownBody,
    renderHelpMarkdown: mod.renderHelpMarkdown,
    renderNewsroomBody: mod.renderNewsroomBody,
    renderNewsroomIndex: mod.renderNewsroomIndex,
    renderStructuredData: mod.renderStructuredData,
    renderPage: mod.renderPage,
  };
}

/* ── Newsroom edge renderer ───────────────────────────────────────── */

const NEWSROOM_EDGE_BUNDLE = path.join(WEBSITE_ROOT, 'dist-edge', 'newsroom-edge.generated.js');

type NewsroomEdgeBundle = {
  renderNewsroomPostPage: (request: {
    appShell: string;
    post: NewsroomApiPost;
    locale?: Locale;
    localeSeed: SEOLocaleSeed[];
    seoData: SeoData | null;
  }) => Promise<string>;
  renderHelpArticlePage: (request: {
    appShell: string;
    article: HelpCmsArticle;
    locale?: Locale;
    localeSeed: SEOLocaleSeed[];
    seoData: SeoData | null;
  }) => Promise<string>;
};

let newsroomEdgeBundle: Promise<NewsroomEdgeBundle> | undefined;
let edgeMatches = 0;
let edgeHelpMatches = 0;

/**
 * The bundle `functions/_middleware.ts` renders a post published after this
 * deploy with. Missing is a failed build: deploying without it would not fail
 * (Wrangler bundles the middleware from it, and would stop at its absence) but
 * a stale copy would quietly serve documents this build no longer writes.
 */
function loadNewsroomEdgeBundle(): Promise<NewsroomEdgeBundle> {
  newsroomEdgeBundle ??= (async () => {
    if (!existsSync(NEWSROOM_EDGE_BUNDLE)) {
      throw new Error(
        '[prerender] dist-edge/newsroom-edge.generated.js is missing — run `bun scripts/build-newsroom-edge.ts` first',
      );
    }
    return (await import(pathToFileURL(NEWSROOM_EDGE_BUNDLE).href)) as NewsroomEdgeBundle;
  })();
  return newsroomEdgeBundle;
}

/**
 * Prove, for every Newsroom document this build writes, that the edge renderer
 * writes the same bytes from the same post. A post published tomorrow is served
 * from that bundle, so a build whose bundle drifted from its own output (a
 * dependency resolved differently in the Worker build, say) fails here and not
 * in front of a crawler.
 */
async function assertEdgeRendersSameDocument(
  job: RenderJob,
  html: string,
  shell: string,
  localeSeed: SEOLocaleSeed[],
  seoData: SeoData | null,
): Promise<void> {
  const slug = job.seo.canonicalPath.slice('/newsroom/'.length);
  const post = newsroomSources.get(`${job.locale ?? ''}:${slug}`);
  // A mirror the API did not serve a post for has no source to compare.
  if (!post) return;
  const edge = await loadNewsroomEdgeBundle();
  const fromEdge = await edge.renderNewsroomPostPage({
    appShell: appShellDocument(shell),
    post,
    locale: job.locale,
    localeSeed,
    seoData,
  });
  if (fromEdge === html) {
    edgeMatches++;
    return;
  }
  let at = 0;
  while (at < html.length && html[at] === fromEdge[at]) at++;
  throw new Error(
    `the edge renderer writes a different document for ${job.url} (first difference at ${at}):\n` +
      `  build: ${JSON.stringify(html.slice(Math.max(0, at - 40), at + 80))}\n` +
      `  edge:  ${JSON.stringify(fromEdge.slice(Math.max(0, at - 40), at + 80))}`,
  );
}

/** The same proof for a CMS help article: the edge must write the build's bytes. */
async function assertEdgeRendersSameHelpDocument(
  job: RenderJob,
  html: string,
  shell: string,
  localeSeed: SEOLocaleSeed[],
  seoData: SeoData | null,
): Promise<void> {
  const article = job.helpArticle?.article;
  if (!article) return;
  const source = helpSources.get(`${job.locale ?? ''}:${article.slug}`);
  if (!source) return;
  const edge = await loadNewsroomEdgeBundle();
  const fromEdge = await edge.renderHelpArticlePage({
    appShell: appShellDocument(shell),
    article: source,
    locale: job.locale,
    localeSeed,
    seoData,
  });
  if (fromEdge === html) {
    edgeHelpMatches++;
    return;
  }
  let at = 0;
  while (at < html.length && html[at] === fromEdge[at]) at++;
  throw new Error(
    `the edge renderer writes a different document for ${job.url} (first difference at ${at}):\n` +
      `  build: ${JSON.stringify(html.slice(Math.max(0, at - 40), at + 80))}\n` +
      `  edge:  ${JSON.stringify(fromEdge.slice(Math.max(0, at - 40), at + 80))}`,
  );
}

/* ── Static route SEO props ───────────────────────────────────────── */

/**
 * Each static marketing route declares its SEO props inline. The strings
 * mirror the values the pages would pass to `<SEO>` at runtime (resolved
 * from i18n dictionaries) — keeping them in sync is a one-line PR if a
 * page changes its title.
 *
 * This list intentionally excludes auth-gated routes (`/admin`,
 * `/dashboard`, `/settings`), user-profile pages (`/u/:username`), and
 * the FairCoin dApp's interactive sub-routes (which need a wallet to
 * make sense). Those routes stay client-rendered behind Cloudflare's
 * SPA fallback.
 */
const STATIC_ROUTE_SEO: Record<string, SEOProps> = {
  '/bloom': BLOOM_SEO,
  '/': { title: en.home.seoTitle, description: en.home.seoDescription, canonicalPath: '/' },
  '/old': {
    title: 'Oxy — Previous homepage',
    description: 'The previous Oxy homepage, preserved for reference.',
    canonicalPath: '/old/',
    noIndex: true,
  },
  '/pricing': {
    title: en.pricingHub.pricingPageSeoTitle,
    description: en.pricingHub.description,
    canonicalPath: '/pricing',
  },
  '/store': { title: en.store.title, description: en.store.description, canonicalPath: '/store' },
  ...Object.fromEntries(
    storeProducts.map((product) => [
      `/store/p/${encodeURIComponent(product.id)}`,
      {
        title: product.units > 1 ? `${product.name} · ${en.store.pair}` : product.name,
        description: en.store.description,
        canonicalPath: `/store/p/${encodeURIComponent(product.id)}/`,
        ogImage: product.image,
      },
    ]),
  ),
  '/one': {
    title: en.pricing.oneSeoTitle,
    description: en.one.seoDescription,
    canonicalPath: '/one',
  },
  '/apps': {
    title: en.appsPage.seoTitle,
    description: en.appsPage.seoDescription,
    canonicalPath: '/apps',
  },
  '/commons': {
    title: 'Commons, your Oxy ID on your phone',
    description:
      'Use Commons to sign in to Oxy apps, review requests and manage recovery from your phone.',
    canonicalPath: '/commons',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/commons']}`,
  },
  '/faqs': {
    title: 'Frequently asked questions',
    description:
      'Short answers about Oxy: what it is, what it costs, how the apps fit together, how your data is handled and how to build on the platform.',
    canonicalPath: '/faqs',
  },
  '/peable': {
    title: 'Peable',
    description:
      'Explore Peable, the payments platform for Oxy. See how payment links, checkout and Orbit work together in a sample order.',
    canonicalPath: '/peable',
  },
  '/peable/payments': {
    title: 'Peable Payments',
    description:
      'Explore Peable checkout, payment links and in-person payments in a test example. Check how to prepare for live payments.',
    canonicalPath: '/peable/payments/',
  },
  '/payments': {
    title: 'Peable Payments',
    description:
      'Explore Peable checkout, payment links and in-person payments in a test example. Check how to prepare for live payments.',
    canonicalPath: '/peable/payments/',
  },
  '/mention': {
    title: MENTION_TITLE,
    description: MENTION_DESCRIPTION,
    canonicalPath: '/mention',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/mention']}`,
  },
  '/homiio': {
    title: 'Homiio, renting made transparent',
    description:
      'Transparent listings, values-based matching, an Oxy-powered trust signal and an assistant that knows tenant rights.',
    canonicalPath: '/homiio',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/homiio']}`,
  },
  '/press': { title: en.press.title, description: en.press.description, canonicalPath: '/press' },
  '/brand': {
    title: 'Oxy brand guidelines',
    description:
      'The Oxy identity: principles, Bloom colour recipes, typography, motion, voice, imagery and social communication.',
    canonicalPath: '/brand',
  },
  '/inbox': {
    title: 'Inbosh, email with room to think',
    description:
      'Read, organise and reply to email with Inbosh by Oxy on the web and Android. Try a sample mailbox and explore labels, snoozing and scheduled replies.',
    canonicalPath: '/inbox',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/inbox']}`,
  },
  '/ai': {
    title: 'Oxy AI',
    description: 'Chat with Gemies, or connect your own app to AI models through Oxy Inference.',
    canonicalPath: '/ai',
  },
  '/ai/inference': {
    title: 'Oxy Inference',
    description:
      'One OpenAI-compatible API for every model Oxy is approved to serve, with routing, revision pinning, usage receipts and per-application attribution.',
    canonicalPath: '/ai/inference',
  },
  '/ai/models': {
    title: 'AI models',
    description:
      'Learn how to identify a model, choose a revision and understand which provider serves your request.',
    canonicalPath: '/ai/models',
  },
  '/ai/pricing': {
    title: 'Oxy Inference pricing',
    description:
      'Your cost depends on the model you choose and how much you use it. Input and output tokens can have different rates.',
    canonicalPath: '/ai/pricing',
  },
  '/ai/enterprise': {
    title: 'Oxy AI for organizations',
    description:
      'Compare routing, managed deployments and dedicated endpoints for your organization. Discuss capacity, data handling and billing with Oxy.',
    canonicalPath: '/ai/enterprise',
  },
  '/ai/trust': {
    title: 'Oxy AI — data and policy',
    description:
      'See how Oxy handles inference requests, what depends on the provider and which terms you agree in your contract.',
    canonicalPath: '/ai/trust',
  },
  '/enterprise': {
    title: 'Oxy for organizations',
    description:
      'See how a team works with Oxy apps and explore Oxy ID, developer tools and inference for your organization.',
    canonicalPath: '/enterprise',
  },
  '/contact/sales': {
    title: 'Talk to Oxy sales',
    description:
      'Request a scoped answer about Oxy AI, managed or dedicated inference, or the Oxy platform for your organization.',
    canonicalPath: '/contact/sales',
  },
  '/os': {
    title: 'Oxy OS',
    description:
      'OxyOS is a new operating system built in the open: its own compositor, apps drawn natively with Bloom, and your Oxy account at the login.',
    canonicalPath: '/os',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/os']}`,
  },
  '/os/downloads': {
    title: 'Download Oxy OS',
    description: 'Download Oxy OS: every release, its architecture and where to get the ISO image.',
    canonicalPath: '/os/downloads',
  },
  '/astro': {
    title: 'Astro Browser',
    description:
      'Astro is a Chromium browser for Mac with a sidebar, split view, separate profiles and built-in content blocking.',
    canonicalPath: '/astro',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/astro']}`,
  },
  '/mercaria': {
    title: 'Mercaria',
    description:
      'A marketplace for new goods from shops and secondhand items from people, with the same identity and trust you already have across Oxy.',
    canonicalPath: '/mercaria',
    ogImage: `${SITE_URL}${APP_CARD_IMAGES['/mercaria']}`,
  },
  '/tnp': {
    title: 'TNP, The Network Protocol',
    description:
      'Register a .ox name with your Oxy account, manage DNS records and visit TNP addresses on your devices.',
    canonicalPath: '/tnp',
  },
  '/tnp/install': {
    title: 'Install TNP',
    description: 'Set up the TNP resolver on macOS, Linux or Windows to visit .ox addresses.',
    canonicalPath: '/tnp/install',
  },
  '/status': {
    title: 'Status',
    description:
      'Check Oxy service availability, explore daily uptime and follow incident updates.',
    canonicalPath: '/status',
  },
  '/partners': {
    title: 'Partners',
    description:
      'Explore Oxy partner programs for developers, communities, educators and startups. Find a program and share your project with the team.',
    canonicalPath: '/partners',
  },
  '/referrals': {
    title: 'Referrals',
    description:
      'Refer people to Oxy and earn rewards. Get a personal referral link from your dashboard.',
    canonicalPath: '/referrals',
  },
  '/initiative': INITIATIVE_SEO,
  '/sustain': {
    title: en.sustain.seoTitle,
    description: en.sustain.seoDescription,
    canonicalPath: '/sustain',
  },
  '/horizon': HORIZON_SEO,
  '/company': {
    title: 'Company',
    description:
      'Who builds Oxy and why: an open ecosystem of ethical technology, the people behind it and the commitments it runs on.',
    canonicalPath: '/company',
  },
  '/company/team': {
    title: 'Team',
    description: 'The people building Oxy across engineering, design, community and operations.',
    canonicalPath: '/company/team',
  },
  '/transparency': {
    title: 'Transparency Center',
    description:
      'Our principles, policies and decisions, in one place. Read what we commit to and follow the work behind it.',
    canonicalPath: '/transparency',
  },
  ...Object.fromEntries(
    TRANSPARENCY_DOCUMENTS.map(({ path, title, description }) => [
      path,
      { title, description, canonicalPath: path },
    ]),
  ),
  '/company/careers': {
    title: 'Careers',
    description: 'See open roles at Oxy, explore the products we build and find out how to apply.',
    canonicalPath: '/company/careers',
  },
  '/company/news': {
    title: 'Company news',
    description:
      'News from the Oxy team about what we’re building, how we work and the decisions behind our products.',
    canonicalPath: '/company/news',
  },
  '/newsroom': {
    // The dictionary entries the mounted page and every locale mirror read.
    title: en.newsroom.seoTitle,
    description: en.newsroom.seoDescription,
    canonicalPath: '/newsroom',
  },
  '/academy': {
    title: ACADEMY_EN.title,
    description: ACADEMY_EN.seoDescription,
    canonicalPath: '/academy',
  },
  '/help': {
    title: 'Help Center',
    description:
      'Guides and answers for every Oxy product: accounts, identity, billing, privacy controls and the developer console.',
    canonicalPath: '/help',
  },
  '/changelog': {
    title: 'Changelog',
    description:
      'Every notable change across the Oxy ecosystem, including the ones that remove something.',
    canonicalPath: '/changelog',
  },
  '/developers': {
    title: 'Developers',
    description:
      'Start building with Oxy. Set up sign-in, explore Bloom components, make an API request or learn about Oxy Inference.',
    canonicalPath: '/developers',
  },
  '/developers/docs': {
    title: 'Documentation',
    description:
      'Guides, API references and SDK docs for the Oxy platform, from authentication to federation.',
    canonicalPath: '/developers/docs',
  },
  '/developers/docs/api': {
    title: 'API reference',
    description:
      'Every Oxy API endpoint, versioned, with request and response shapes and the auth each one expects.',
    canonicalPath: '/developers/docs/api',
  },
  '/developers/docs/bloom/color-system': {
    title: 'Bloom color system playground',
    description: 'Compare every Bloom color combination across light and dark Mention interfaces.',
    canonicalPath: '/developers/docs/bloom/color-system',
  },
  '/features': {
    title: 'Feature requests',
    description:
      'What people are asking for across the Oxy apps, what is planned and what already shipped.',
    canonicalPath: '/features',
  },
  '/transparency/legal': {
    title: 'Legal documents',
    description: 'The policies and terms that shape your relationship with Oxy.',
    canonicalPath: '/transparency/legal',
  },
  ...Object.fromEntries(
    LEGAL_DOCUMENTS.map(({ slug, title, description }) => [
      `/transparency/legal/${slug}`,
      { title, description, canonicalPath: `/transparency/legal/${slug}` },
    ]),
  ),
  [REPORT_CONTENT_PAGE.path]: {
    title: REPORT_CONTENT_PAGE.title,
    description: REPORT_CONTENT_PAGE.description,
    canonicalPath: REPORT_CONTENT_PAGE.path,
  },
  [COUNTER_NOTICE_PAGE.path]: {
    title: COUNTER_NOTICE_PAGE.title,
    description: COUNTER_NOTICE_PAGE.description,
    canonicalPath: COUNTER_NOTICE_PAGE.path,
  },
  [CHILD_SAFETY_PAGE.path]: {
    title: CHILD_SAFETY_PAGE.title,
    description: CHILD_SAFETY_PAGE.description,
    canonicalPath: CHILD_SAFETY_PAGE.path,
  },
  [ACCOUNT_DELETION_PAGE.path]: {
    title: ACCOUNT_DELETION_PAGE.title,
    description: ACCOUNT_DELETION_PAGE.description,
    canonicalPath: ACCOUNT_DELETION_PAGE.path,
  },
  '/faircoin': {
    title: faircoinCopy('en').seo.landingTitle,
    description: faircoinCopy('en').seo.landingDescription,
    canonicalPath: '/faircoin',
  },
  '/faircoin/participate': {
    title: en.faircoinParticipation.participateTitle,
    description: en.faircoinParticipation.participateDescription,
    canonicalPath: '/faircoin/participate',
  },
  '/faircoin/pilot': {
    title: en.faircoinParticipation.pilotTitle,
    description: en.faircoinParticipation.pilotDescription,
    canonicalPath: '/faircoin/pilot',
  },
  '/faircoin/buy': FAIRCOIN_APP_SEO.buy,
  '/faircoin/unwrap': FAIRCOIN_APP_SEO.unwrap,
  '/faircoin/bridge': FAIRCOIN_APP_SEO.bridge,
  '/faircoin/bridge/deposit': FAIRCOIN_APP_SEO['bridge/deposit'],
  '/faircoin/wallet': {
    title: faircoinCopy('en').seo.walletTitle,
    description: faircoinCopy('en').seo.walletDescription,
    canonicalPath: '/faircoin/wallet',
  },
};

/* ── Dynamic route resolvers ──────────────────────────────────────── */

interface NewsroomApiResponse {
  posts: NewsroomApiPost[];
  pages?: number;
}

/**
 * The posts exactly as the API served them, by locale and slug: what the edge
 * renderer is given for the same post, to prove it writes the same document.
 */
const newsroomSources = new Map<string, NewsroomApiPost>();

/** The API serves at most this many posts a page, whatever `limit` asks for. */
const NEWSROOM_PAGE_SIZE = 50;

async function fetchNewsroomPosts(locale?: Locale): Promise<NewsroomApiPost[]> {
  try {
    const posts: NewsroomApiPost[] = [];
    // `limit` is capped server-side (`parsePagination`), so one request is the
    // newest 50 posts and nothing more: an archive past that was silently cut.
    for (let page = 1; ; page += 1) {
      const url = `${NEWSROOM_API}&limit=${NEWSROOM_PAGE_SIZE}&page=${page}${locale ? `&locale=${locale}` : ''}`;
      const res = await fetchPrerender(url);
      if (!res.ok) {
        console.warn(`[prerender] newsroom API returned ${res.status}`);
        return [];
      }
      const data = (await res.json()) as NewsroomApiResponse;
      posts.push(...data.posts);
      if (page >= (data.pages ?? 1) || data.posts.length === 0) break;
    }
    const published = posts.filter((p) => (p.status ?? 'published') === 'published' && p.slug);
    for (const post of published) newsroomSources.set(`${locale ?? ''}:${post.slug}`, post);
    return published;
  } catch (err) {
    console.warn('[prerender] newsroom fetch failed:', (err as Error).message);
    return [];
  }
}

/**
 * Subset of `/api/features` used for SEO. Mirrors `FeatureRequestData` in
 * `src/api/hooks.ts`.
 */
interface FeatureApiEntry {
  number: number;
  title: string;
  description: string;
  owner: string;
  repoName: string;
  createdAt: string;
  updatedAt: string;
  author: string;
}

interface FeatureApiResponse {
  items: FeatureApiEntry[];
}

/**
 * Feature requests worth prerendering a `<head>` for.
 *
 * Two pages, not one: the most voted are the ones people link to, and the
 * newest are the ones their author has just shared. Both are capped by the
 * API's own page size, which keeps the file budget bounded no matter how large
 * the board grows. Anything outside them still works, it just falls back to the
 * generic shell in a crawler's preview until the next build.
 */
async function fetchFeatureRequests(): Promise<FeatureApiEntry[]> {
  const byUrl = new Map<string, FeatureApiEntry>();

  for (const query of ['sort=votes', 'sort=newest']) {
    try {
      const res = await fetchPrerender(
        `${FEATURES_API}?${query}&limit=${FEATURE_PRERENDER_PAGE_SIZE}`,
      );
      if (!res.ok) {
        console.warn(`[prerender] features API returned ${res.status} for ${query}`);
        continue;
      }
      const data = (await res.json()) as FeatureApiResponse;
      for (const item of data.items ?? []) {
        // Skip anything that cannot produce a title or a valid path rather than
        // interpolating `undefined` into a <title> or a URL.
        if (!item.title || !item.owner || !item.repoName || !item.number) continue;
        byUrl.set(`/features/${item.owner}/${item.repoName}/${item.number}`, item);
      }
    } catch (err) {
      console.warn(`[prerender] features fetch failed (${query}):`, (err as Error).message);
    }
  }

  return Array.from(byUrl.values());
}

interface ProductApiEntry {
  productId: string;
  showOnProducts: boolean;
  name: string;
  tagline?: string;
  description?: string;
  category?: { label?: string } | string | null;
  updatedAt?: string;
}

async function fetchProducts(): Promise<ProductApiEntry[]> {
  try {
    const res = await fetchPrerender(PRODUCTS_API);
    if (!res.ok) return [];
    const products = (await res.json()) as ProductApiEntry[];
    // Without an id there is no URL to emit, and without a name there is no
    // title — skip rather than interpolating `undefined` into either.
    // A public detail can exist outside the /apps listing (e.g. Accounts).
    // Its share artwork belongs in that detail's initial HTML as well.
    return products.filter(
      (product) =>
        product.productId &&
        // Retired, whether or not the API has hidden the row yet: no page, no sitemap entry.
        !isRetiredAssistantProduct(product.productId) &&
        product.name &&
        // Its page is the product page; `/apps/<id>/` redirects there.
        !isConsolidatedApp(product.productId) &&
        (product.showOnProducts || appSocialImage(`/apps/${product.productId}`)),
    );
  } catch (err) {
    console.warn('[prerender] products fetch failed:', (err as Error).message);
    return [];
  }
}

/** The route returns a bare array of Oxy's active openings. */
async function fetchJobs(): Promise<CareerJob[]> {
  try {
    const res = await fetchPrerender(JOBS_API);
    if (!res.ok) return [];
    const jobs = (await res.json()) as CareerJob[];
    // Skip malformed entries rather than interpolating `undefined` into a
    // <title>; every field below is required to build the SEO props.
    return jobs.filter((job) => job.id && job.title && job.canonicalUrl);
  } catch (err) {
    console.warn('[prerender] jobs fetch failed:', (err as Error).message);
    return [];
  }
}

/**
 * Walk a content tree and collect MDX entries: `(slug, frontmatter)`.
 * Strips the `.{locale}.mdx` suffix so each canonical slug is captured
 * once. We use the default-locale variant for SEO meta — translated
 * variants share the same URL.
 */
interface MdxEntry {
  slug: string;
  /** The default-locale source's, or the first translation's where there is no default. */
  frontmatter: Record<string, unknown>;
  lastmod: string;
  /** Every language the entry is written in, with that source's own frontmatter. */
  translations: Map<string, Record<string, unknown>>;
}

async function walkMdxEntries(rootDir: string): Promise<MdxEntry[]> {
  if (!existsSync(rootDir)) return [];
  const result: Array<{
    slug: string;
    frontmatter: Record<string, unknown>;
    isDefaultLocale: boolean;
    locale: string;
    file: string;
  }> = [];

  async function recurse(dir: string, prefix: string): Promise<void> {
    const entries = await readdir(dir);
    for (const entry of entries) {
      const full = path.join(dir, entry);
      const stats = await stat(full);
      if (stats.isDirectory()) {
        await recurse(full, prefix ? `${prefix}/${entry}` : entry);
      } else if (entry.endsWith('.mdx')) {
        const stripped = entry.replace(/\.mdx$/, '');
        // Distinguish `welcome.mdx` (default) from `welcome.es.mdx`.
        const localeMatch = stripped.match(/\.([a-z]{2,3})$/);
        const isDefaultLocale = !localeMatch;
        const slugBase = localeMatch ? stripped.replace(/\.[a-z]{2,3}$/, '') : stripped;
        const slug = prefix ? `${prefix}/${slugBase}` : slugBase;
        const mdxRaw = await readFile(full, 'utf8');
        const frontmatter = parseFrontmatter(mdxRaw);
        result.push({
          slug,
          frontmatter,
          isDefaultLocale,
          locale: localeMatch?.[1] ?? DEFAULT_LOCALE,
          file: full,
        });
      }
    }
  }
  await recurse(rootDir, '');

  // Prefer the default-locale entry per slug; only fall back to a
  // localized version when no default exists.
  const bySlug = new Map<string, MdxEntry>();
  for (const e of result) {
    const lastmod = SOURCE_DATES.file(path.relative(WEBSITE_ROOT, e.file));
    const entry = bySlug.get(e.slug) ?? {
      slug: e.slug,
      frontmatter: e.frontmatter,
      lastmod,
      translations: new Map<string, Record<string, unknown>>(),
    };
    entry.translations.set(e.locale, e.frontmatter);
    if (e.isDefaultLocale) {
      entry.frontmatter = e.frontmatter;
      entry.lastmod = lastmod;
    }
    bySlug.set(e.slug, entry);
  }
  return Array.from(bySlug.values());
}

interface DocsPageMeta {
  slug: string;
  title: string;
  description?: string;
  file: string;
  section?: 'guides' | 'api';
}

/**
 * For each `(package, version, slug)` from the synced index, build the
 * URL plus its SEO props. Versioned packages always carry their version
 * in the URL; non-versioned packages skip the version segment (the
 * `defaultVersion` is implicit).
 *
 * We also read each page's MDX frontmatter to pull a `description` when
 * the synced metadata doesn't already carry one — this mirrors how
 * `DocsPage` resolves the page meta at runtime.
 */
async function enumerateDocsRoutes(): Promise<RouteEntry[]> {
  if (!existsSync(SYNCED_INDEX)) return [];
  const raw = await readFile(SYNCED_INDEX, 'utf8');
  const index = JSON.parse(raw) as SyncedIndex;
  // Written by sync-docs from each source repository's history.
  const pageDates = JSON.parse(await readFile(SYNCED_LASTMOD, 'utf8')) as Record<string, string>;
  const out = new Map<string, RouteEntry>();

  for (const pkg of index.packages) {
    const versioned = pkg.versioned === true;
    // Package landing URL — emit at least one entry per package.
    const landingUrl = versioned
      ? `/developers/docs/${pkg.shortName}/${pkg.latestVersion}`
      : `/developers/docs/${pkg.shortName}`;
    out.set(landingUrl, {
      url: landingUrl,
      seo: {
        title: `${pkg.displayName}, Oxy Docs`,
        description:
          pkg.description ?? `Documentation for ${pkg.displayName}, part of the Oxy ecosystem.`,
        canonicalPath: landingUrl,
      },
    });

    // The unversioned landing, for a versioned package, is a real route
    // (`developers/docs/:package`) that the SPA redirects to the latest
    // version — and synced docs link to it across packages
    // (`](/developers/docs/core)` from the services tree). Without a document
    // those links 404 now that `_redirects` no longer rewrites the docs tree.
    // It canonicalises to the versioned landing, so the sitemap filter drops
    // it and it competes with nothing.
    if (versioned) {
      const unversioned = `/developers/docs/${pkg.shortName}`;
      out.set(unversioned, {
        url: unversioned,
        seo: {
          title: `${pkg.displayName}, Oxy Docs`,
          description:
            pkg.description ?? `Documentation for ${pkg.displayName}, part of the Oxy ecosystem.`,
          canonicalPath: landingUrl,
        },
      });
    }

    for (const version of pkg.versions) {
      for (const page of version.pages as DocsPageMeta[]) {
        // Resolve the URL for this (package, version, slug) tuple.
        let url: string;
        if (versioned) {
          url = page.slug
            ? `/developers/docs/${pkg.shortName}/${version.version}/${page.slug}`
            : `/developers/docs/${pkg.shortName}/${version.version}`;
        } else {
          url = page.slug
            ? `/developers/docs/${pkg.shortName}/${page.slug}`
            : `/developers/docs/${pkg.shortName}`;
        }

        // The file on disk answers two questions at once: what the page's
        // description is, and what its prose says. It is read once for both.
        let description =
          page.description ?? pkg.description ?? `Documentation for ${pkg.displayName}.`;
        let markdown: string | undefined;
        const mdxPath = page.file ? path.join(SYNCED_DIR, page.file) : null;
        if (mdxPath && existsSync(mdxPath)) {
          const source = await readFile(mdxPath, 'utf8');
          const fm = parseFrontmatter(source);
          if (typeof fm.description === 'string' && fm.description.length > 0) {
            description = fm.description;
          }
          markdown = stripFrontmatter(source);
        }

        // Canonical points at the latest version — matches how DocsPage
        // resolves its canonical at runtime so older versions don't
        // dilute the latest version's search ranking.
        const canonicalPath = versioned
          ? page.slug
            ? `/developers/docs/${pkg.shortName}/${pkg.latestVersion}/${page.slug}`
            : `/developers/docs/${pkg.shortName}/${pkg.latestVersion}`
          : url;

        out.set(url, {
          url,
          seo: {
            title: docsPageTitle(page.title, pkg),
            description,
            canonicalPath,
          },
          body: markdown
            ? {
                heading: page.title,
                meta: pkg.displayName,
                // The index page opens with a link to the product itself.
                markdown: page.slug === '' ? withDocsIntro(pkg.shortName, markdown) : markdown,
              }
            : undefined,
          lastmod: pageDates[page.file],
        });
      }
    }

    // A package landing with no page of its own, and the unversioned alias of a
    // versioned one, show what the latest version's first page does.
    const latest = pkg.versions.find((version) => version.version === pkg.latestVersion);
    const first = latest?.pages[0] as DocsPageMeta | undefined;
    const firstUrl = first?.slug ? `${landingUrl}/${first.slug}` : landingUrl;
    const content = out.get(firstUrl)?.body;
    for (const url of [landingUrl, `/developers/docs/${pkg.shortName}`]) {
      const entry = out.get(url);
      if (!entry || entry.body) continue;
      entry.body = content;
      entry.lastmod ??= first ? pageDates[first.file] : undefined;
    }
  }

  return Array.from(out.values());
}

/**
 * The browser compiles these files as MDX and replaces the article components
 * with their interactive equivalents. The no-JavaScript document only needs
 * the surrounding prose: omit self-contained visual blocks, remove citation
 * markers, and keep the markdown inside the Takeaways wrapper.
 */
function companyMdxToPrerenderMarkdown(source: string): string {
  return stripFrontmatter(source)
    .replace(/<ArticleCitation\b[^>]*>[\s\S]*?<\/ArticleCitation>/g, '')
    .replace(/<Article[A-Z][A-Za-z0-9]*\b[\s\S]*?\/>/g, '')
    .replace(/<\/?Takeaways>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Long-form company documents whose source of truth is local MDX. */
async function enumerateCompanyArticleRoutes(): Promise<RouteEntry[]> {
  const routes: RouteEntry[] = [];

  for (const { slug, path: url } of TRANSPARENCY_DOCUMENTS) {
    const fallbackSeo = STATIC_ROUTE_SEO[url];
    const file = path.join(COMPANY_DIR, `${slug}.mdx`);
    if (!fallbackSeo || !existsSync(file)) continue;

    const source = await readFile(file, 'utf8');
    const frontmatter = parseFrontmatter(source);
    const title = typeof frontmatter.title === 'string' ? frontmatter.title : fallbackSeo.title;
    const description =
      typeof frontmatter.description === 'string'
        ? frontmatter.description
        : fallbackSeo.description;
    const date = typeof frontmatter.date === 'string' ? frontmatter.date : undefined;
    const readingTime =
      typeof frontmatter.readingTime === 'string' ? frontmatter.readingTime : undefined;
    const ogImage =
      typeof frontmatter.ogImage === 'string' ? frontmatter.ogImage : fallbackSeo.ogImage;

    routes.push({
      url,
      lastmod: SOURCE_DATES.file(`src/content/company/${slug}.mdx`),
      seo: { ...fallbackSeo, title, description, ogImage },
      body: {
        heading: title,
        meta: [date, readingTime].filter(Boolean).join(' · ') || undefined,
        standfirst: description,
        markdown: companyMdxToPrerenderMarkdown(source),
      },
    });
  }

  return routes;
}

/**
 * The CMS help articles exactly as the API served them, by locale and slug: what
 * the edge renderer is given for the same article, to prove it writes the same
 * document.
 */
const helpSources = new Map<string, HelpCmsArticle>();

/**
 * Every published help article the CMS has, in one language: the public list is
 * paged, and an article past the first page is no less public. A failure is a
 * failed build, not an empty help centre: an article this build does not know
 * is served, from the next request on, by the edge.
 */
async function fetchHelpCmsArticles(locale?: Locale): Promise<HelpCmsArticle[]> {
  const articles: HelpCmsArticle[] = [];
  for (let page = 1; ; page++) {
    const url = `${HELP_API}?limit=${HELP_PAGE_SIZE}&page=${page}${locale ? `&locale=${locale}` : ''}`;
    const res = await fetchPrerender(url);
    if (!res.ok) throw new Error(`[prerender] help API answered ${res.status} for ${url}`);
    const data = (await res.json()) as { articles: HelpCmsArticle[]; pages: number };
    for (const article of data.articles) {
      if (article.status === 'draft') continue;
      if (!HELP_ARTICLE_SLUG.test(article.slug) || typeof article.content !== 'string') {
        console.warn(`[prerender] help article "${article.slug}" has no public address, skipped`);
        continue;
      }
      helpSources.set(`${locale ?? ''}:${article.slug}`, article);
      articles.push(article);
    }
    if (page >= data.pages) return articles;
  }
}

async function enumerateHelpRoutes(): Promise<RouteEntry[]> {
  const entries = await walkMdxEntries(HELP_DIR);
  const files = new Set(entries.map((entry) => entry.slug));
  const fromFiles = entries.map(({ slug, frontmatter, lastmod, translations }): RouteEntry => {
    const title = typeof frontmatter.title === 'string' ? frontmatter.title : slug;
    const description =
      typeof frontmatter.description === 'string'
        ? frontmatter.description
        : `Help article: ${title}.`;
    const localizedSeo: NonNullable<RouteEntry['localizedSeo']> = {};
    for (const [code, source] of translations) {
      if (code === DEFAULT_LOCALE || !SUPPORTED_LOCALES.includes(code as Locale)) continue;
      if (typeof source.title !== 'string' || typeof source.description !== 'string') continue;
      localizedSeo[code as Locale] = { title: source.title, description: source.description };
    }
    return {
      url: `/help/${slug}`,
      lastmod,
      localizedSeo,
      seo: {
        title,
        description,
        canonicalPath: `/help/${slug}`,
        ogImage: helpSocialImage(frontmatter.category, frontmatter.coverImage),
        ogType: 'article',
        // The languages there is a source file for: the only ones whose mirror says anything new.
        translatedLocales: [DEFAULT_LOCALE, ...Object.keys(localizedSeo)],
      },
    };
  });
  const fromCms: RouteEntry[] = [];
  for (const article of await fetchHelpCmsArticles()) {
    // A source file at the same address is the article: it is what the app shows.
    if (files.has(article.slug)) {
      console.warn(
        `[prerender] help article "${article.slug}" is also a source file; the file wins`,
      );
      continue;
    }
    const route = buildHelpArticleRoute(article);
    fromCms.push({
      url: route.url,
      lastmod: route.lastmod,
      seo: route.seo,
      body: route.body,
      structuredData: route.structuredData,
      helpArticle: route,
      prerenderKind: 'help-article',
    });
  }
  return [...fromFiles, ...fromCms];
}

async function enumerateAcademyRoutes(): Promise<RouteEntry[]> {
  const entries = await walkMdxEntries(ACADEMY_DIR);
  // A course changed when the newest of its lessons did.
  const courses = new Map<string, string>();
  const lessons: RouteEntry[] = [];
  for (const { slug, frontmatter, lastmod } of entries) {
    const slash = slug.indexOf('/');
    if (slash < 0) continue;
    const course = slug.slice(0, slash);
    const newest = courses.get(course);
    if (!newest || Date.parse(lastmod) > Date.parse(newest)) courses.set(course, lastmod);
    const title = typeof frontmatter.title === 'string' ? frontmatter.title : slug;
    const description =
      typeof frontmatter.description === 'string'
        ? frontmatter.description
        : `Academy lesson: ${title}.`;
    lessons.push({
      url: `/academy/${slug}`,
      lastmod,
      seo: {
        // Mirrors `LessonPage`'s `<SEO title>`; the course title comes from the
        // same `ACADEMY_COURSES` catalog the SPA reads.
        title: interpolate(ACADEMY_EN.seoLessonTitle, {
          lesson: title,
          course: courseTitle(course),
        }),
        description,
        canonicalPath: `/academy/${slug}`,
      },
    });
  }
  const courseRoutes = Array.from(courses).map<RouteEntry>(([course, lastmod]) => {
    const meta = COURSE_BY_SLUG.get(course);
    return {
      url: `/academy/${course}`,
      lastmod,
      seo: {
        // `CourseDetailPage` renders the bare `course.title`; match it exactly.
        title: meta?.title ?? prettifySlug(course),
        // `CourseDetailPage`'s fallback sentence, from the same dictionary key.
        description:
          meta?.summary ||
          interpolate(ACADEMY_EN.seoCourseDescription, {
            course: meta?.title ?? prettifySlug(course),
          }),
        canonicalPath: `/academy/${course}`,
        ogImage: meta?.coverImage ? new URL(meta.coverImage, SITE_URL).href : undefined,
        ogType: 'article',
      },
    };
  });
  return [...courseRoutes, ...lessons];
}

function prettifySlug(slug: string): string {
  return slug
    .split('-')
    .map((part) => (part ? part[0]?.toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

function newsroomSummary(post: NewsroomApiPost): NewsroomPostSummary {
  const normalized = normalizeNewsroomPost(post);
  return {
    _id: normalized._id,
    slug: normalized.slug,
    title: normalized.title,
    resume: normalized.resume,
    coverImage: normalized.coverImage,
    coverImageSrcSet: normalized.coverImageSrcSet,
    imageAlt: normalized.imageAlt,
    categories: normalized.categories,
    featured: normalized.featured,
    themePreset: normalized.themePreset,
    publishedAt: normalized.publishedAt,
  };
}

function buildFeatureRoutes(features: FeatureApiEntry[]): Array<{ url: string; seo: SEOProps }> {
  return features.map((feature) => ({
    url: featureRequestPath(feature.owner, feature.repoName, feature.number),
    seo: {
      // Mirrors `FeatureRequestPage`'s `<SEO>` props, through the same helpers,
      // so the baked <head> and the client-rendered one cannot disagree.
      title: feature.title,
      description: featureRequestDescription(feature.description ?? '', feature.title),
      canonicalPath: featureRequestPath(feature.owner, feature.repoName, feature.number),
      ogType: 'article',
      publishedTime: feature.createdAt,
      modifiedTime: feature.updatedAt,
      author: feature.author,
    },
  }));
}

function buildAppRoutes(products: ProductApiEntry[]): RouteEntry[] {
  return products.map((entry) => {
    const product = publicAppListing(entry);
    const category =
      typeof product.category === 'object' && product.category
        ? (product.category.label ?? '')
        : '';
    return {
      url: `/apps/${product.productId}`,
      lastmod: product.updatedAt,
      seo: {
        // Mirrors `AppDetailContent`'s `<SEO>` props verbatim so the
        // prerendered <head> matches the client-rendered one.
        title: `${product.name}, ${category || 'Oxy'}`,
        description: appSeoDescription(product),
        canonicalPath: `/apps/${product.productId}`,
        ogImage: APP_CARD_IMAGES[`/apps/${product.productId}`]
          ? `${SITE_URL}${APP_CARD_IMAGES[`/apps/${product.productId}`]}`
          : undefined,
      },
    };
  });
}

/**
 * One document per open role. The role is published in Mention, so its canonical
 * points there, it carries no JobPosting schema of its own (the publisher's page
 * does), and it stays out of the sitemap and the locale mirrors.
 */
function buildJobRoutes(jobs: CareerJob[]): RouteEntry[] {
  return jobs.map((job) => {
    const url = careerJobPath(job);
    const markdown = careerJobMarkdown(job);
    return {
      url,
      seo: {
        // Mirrors `CareerDetailPage` through the same shared builders.
        title: `${job.title}, ${careerTeam(job)}`,
        description: careerSeoDescription(job),
        canonicalPath: url,
        canonicalUrl: job.canonicalUrl,
        publishedTime: job.publishedAt,
      },
      body: markdown
        ? {
            heading: job.title,
            meta:
              [careerLocationLabel(job), careerEmploymentLabel(job)].filter(Boolean).join(' · ') ||
              undefined,
            markdown,
          }
        : undefined,
    };
  });
}

/* ── All routes ───────────────────────────────────────────────────── */

/**
 * Locales whose `/<code>/…` mirror we prerender.
 *
 * Filters on `translationReady` and NOTHING else. That flag is computed
 * server-side (`server/utils/localeReadiness.ts`) from the same helper the
 * sitemap uses, so the sitemap and this build can never advertise different
 * locale sets. Re-deriving readiness here from `translationCount` would let the
 * two silently drift, which is the one outcome we're trying to avoid.
 *
 * `enabled` is deliberately NOT a proxy: it defaults to true the moment a
 * locale row is created, long before any translation exists.
 *
 * Returns `[]` on any failure or when nothing qualifies. That is a correct,
 * non-fatal outcome — it just means no locale-prefixed pages get emitted.
 */
async function fetchTranslationReadyLocales(): Promise<{
  locales: Locale[];
  seed: SEOLocaleSeed[];
  /**
   * False when the API did not answer. `locales` is `[]` either way, but the
   * two cases mean opposite things to `_redirects`: "no locale has pages" is a
   * reason to 301 `/es/…` onto the bare path, and "we could not find out" very
   * much is not. See `RedirectsOptions.localeReadinessKnown`.
   */
  known: boolean;
}> {
  let entries: SEOLocaleSeed[];
  try {
    const res = await fetchPrerender(LOCALES_API);
    if (!res.ok) {
      console.warn(`[prerender] locales API returned ${res.status} — no locale-prefixed pages.`);
      return { locales: [], seed: [], known: false };
    }
    entries = (await res.json()) as SEOLocaleSeed[];
  } catch (err) {
    console.warn(
      '[prerender] locales fetch failed — no locale-prefixed pages:',
      (err as Error).message,
    );
    return { locales: [], seed: [], known: false };
  }

  const locales: Locale[] = [];
  for (const entry of entries) {
    if (entry.translationReady !== true) continue;
    const code = entry.code as Locale;
    if (!SUPPORTED_LOCALES.includes(code)) continue;
    // The default locale is served ONLY at the bare path, so it never gets a
    // prefixed mirror. Keyed on the STATIC `DEFAULT_LOCALE` rather than the
    // CMS `isDefault`, matching `App.tsx` / `SEO.tsx` / `locale-context.tsx`:
    // the URL shape must not shift when someone flips a CMS toggle.
    if (code === DEFAULT_LOCALE) continue;
    if (!locales.includes(code)) locales.push(code);
  }
  return { locales, seed: entries, known: true };
}

/**
 * Mirror every base route under each translation-ready locale. The base
 * (default-locale) routes keep their bare paths; translated marketing metadata
 * uses the same dictionary keys as the mounted pages. `canonicalPath` stays
 * bare — `<SEO>` derives the localized
 * canonical, hreflang and x-default from it plus the active locale.
 */
async function expandRoutesForLocales(
  base: RenderJob[],
  locales: readonly Locale[],
): Promise<RenderJob[]> {
  if (locales.length === 0) return base;
  const expanded: RenderJob[] = [...base];
  // A route is mirrored only where a mirror would say something new. Synced
  // developer docs have no translated source (`hasLocalizedVariants`), and a
  // superseded docs version already canonicalizes to the current one — a
  // `/es/…/0.6.8/…` document is then a duplicate of a duplicate.
  const mirrorable = base.filter(
    (job) => job.seo.canonicalPath === job.url && !job.seo.canonicalUrl,
  );
  for (const locale of locales) {
    const { default: dictionary } = await import(`../src/lib/i18n/locales/${locale}.ts`);
    // A Newsroom mirror carries the article as the API serves it in this
    // locale, which is what the mounted page reads too.
    const articles = new Map(
      buildNewsroomRoutes(await fetchNewsroomPosts(locale), locale).map((route) => [
        route.url,
        route,
      ]),
    );
    // A help article's mirror carries the article as the API serves it in this
    // language, for the ones the CMS holds a translation of.
    const helpArticles = new Map(
      (await fetchHelpCmsArticles(locale)).map((article) => [
        article.slug,
        buildHelpArticleRoute(article, locale),
      ]),
    );
    for (const job of mirrorable) {
      if (!hasLocalizedVariants(job.url, locale)) continue;
      // A help article exists in the languages it is written in, and only those:
      // in any other a mirror is the English page under another address.
      if (job.url.startsWith('/help/') && job.seo.translatedLocales?.includes(locale) === false) {
        continue;
      }
      const helpArticle = job.helpArticle ? helpArticles.get(job.helpArticle.article.slug) : null;
      if (job.helpArticle && !helpArticle) continue;
      const legalSlug = legalSlugOf(job.url);
      const legal =
        legalSlug && hasLegalTranslation(legalSlug, locale)
          ? await readLegalPublication(legalSlug, locale)
          : null;
      const article = articles.get(job.url);
      expanded.push({
        body: helpArticle?.body ?? article?.body,
        structuredData: helpArticle?.structuredData ?? article?.structuredData,
        helpArticle: helpArticle ?? undefined,
        url: job.url === '/' ? `/${locale}` : `/${locale}${job.url}`,
        seo: {
          ...job.seo,
          ...localizedSeoCopy(job.seo.canonicalPath, dictionary, locale),
          ...(legal && { title: legal.title, description: legal.description }),
          ...job.localizedSeo?.[locale],
          ...(helpArticle && { ...helpArticle.seo, canonicalPath: job.seo.canonicalPath }),
          ...article?.seo,
        },
        locale,
        prerenderKind: job.prerenderKind,
      });
    }
  }
  return expanded;
}

/** One document per public catalogue entry. Empty while the catalogue is unpublished. */
function buildModelRoutes(): Array<{ url: string; seo: SEOProps }> {
  const routes: Array<{ url: string; seo: SEOProps }> = [];
  for (const entry of BUILD_SNAPSHOT.entries) {
    const url = modelPath(entry.id);
    if (!url) continue;
    routes.push({
      url,
      seo: {
        title: `${entry.name} — ${publisherName(BUILD_SNAPSHOT, entry.publisherId)}`,
        description: entry.description.slice(0, 300),
        canonicalPath: url,
      },
    });
  }
  return routes;
}

async function readChangelog(): Promise<{ entries: { date?: string }[] }> {
  return JSON.parse(await readFile(CHANGELOG_INDEX, 'utf8'));
}

async function enumerateAllRoutes(): Promise<RouteEntry[]> {
  const result = new Map<string, RouteEntry>();

  for (const [url, seo] of Object.entries(STATIC_ROUTE_SEO)) {
    result.set(url, { url, seo });
  }

  const [news, jobs, apps, features, helpRoutes, academyRoutes, companyRoutes, docsRoutes] =
    await Promise.all([
      fetchNewsroomPosts(),
      fetchJobs(),
      fetchProducts(),
      fetchFeatureRequests(),
      enumerateHelpRoutes(),
      enumerateAcademyRoutes(),
      enumerateCompanyArticleRoutes(),
      enumerateDocsRoutes(),
    ]);
  // Empty until a statement is published: the area has no documents before that.
  const statementRoutes = buildStatementRoutes(await readStatementFiles(STATEMENTS_DIR));

  for (const entry of buildNewsroomRoutes(news)) result.set(entry.url, entry);
  const newsroomIndex = result.get('/newsroom');
  if (newsroomIndex) {
    const brand = brandConfig();
    newsroomIndex.newsroomIndexPosts = orderNewsroomSummaries(news.map(newsroomSummary)).slice(
      0,
      50,
    );
    newsroomIndex.structuredData = buildNewsroomCollectionStructuredData(
      news.map(normalizeNewsroomPost),
      brand,
      newsroomIndex.seo.title,
      newsroomIndex.seo.description,
    );
  }
  for (const entry of buildJobRoutes(jobs)) result.set(entry.url, entry);
  for (const entry of buildAppRoutes(apps)) result.set(entry.url, entry);
  for (const { url, seo } of buildFeatureRoutes(features)) result.set(url, { url, seo });
  for (const entry of helpRoutes) result.set(entry.url, entry);
  for (const entry of academyRoutes) result.set(entry.url, entry);
  for (const entry of companyRoutes) result.set(entry.url, entry);
  for (const entry of docsRoutes) result.set(entry.url, entry);
  for (const entry of statementRoutes) result.set(entry.url, entry);
  // A listing changed when the newest thing it lists did.
  const newestOf = (dates: ReadonlyArray<string | undefined>): string | undefined =>
    dates
      .filter((date): date is string => Boolean(date))
      .sort((a, b) => Date.parse(a) - Date.parse(b))
      .at(-1);
  const listings: Array<[string, string | undefined]> = [
    ['/newsroom', newestOf(news.map((post) => post.updatedAt ?? post.publishedAt))],
    ['/features', newestOf(features.map((feature) => feature.updatedAt))],
    ['/apps', newestOf(apps.map((app) => app.updatedAt))],
    ['/changelog', newestOf((await readChangelog()).entries.map((entry) => entry.date))],
  ];
  for (const [url, lastmod] of listings) {
    const entry = result.get(url);
    if (entry) entry.lastmod = lastmod;
  }

  // The public model catalogue. Every customer-safe entry in the committed
  // snapshot gets a document, so a model page is in the HTML before any
  // JavaScript runs and is in the sitemap. `internal_only` objects were already
  // dropped by `toCustomerSafeCatalog` on the way in, so nothing filtered here
  // can reach this loop — which is the point: the filter lives at the schema
  // boundary, not in the emitter.
  for (const { url, seo } of buildModelRoutes()) result.set(url, { url, seo });

  // A SEVENTH source. Bloom's component hub and its per-surface pages come from
  // `bloomIndex` rather than from a hand-written list, so a surface added
  // upstream is prerendered the day it ships. `validate:bloom-catalog` fails if
  // one ever is not.
  for (const { url, seo } of bloomComponentRoutes()) result.set(url, { url, seo });

  return Array.from(result.values());
}

/* ── HTML emission ────────────────────────────────────────────────── */

async function loadShellHtml(): Promise<string> {
  return readFile(path.join(DIST_DIR, 'index.html'), 'utf8');
}

/**
 * Every capped page is reported at the end of the build — a bound nothing
 * announces reads as full coverage to whoever looks next. The cut itself is
 * `limitProse`, shared with the edge.
 */
const cappedRoutes: Array<{ url: string; chars: number }> = [];

function capProse(markdown: string, url: string): string {
  const { text, capped } = limitProse(markdown);
  if (capped) cappedRoutes.push({ url, chars: markdown.length });
  return text;
}

/** The slug of a legal document with a source in `content/legal/`, from its bare path. */
function legalSlugOf(barePath: string): string | undefined {
  const slug = /^\/transparency\/legal\/([^/]+)\/?$/.exec(barePath)?.[1];
  return slug && TRANSLATED_LEGAL_SLUGS.includes(slug) ? slug : undefined;
}

const HOME_IMAGE_PRELOAD = `<link rel="preload" as="image" href="/images/landing/hero-bg-800.avif" imagesrcset="${HOME_HERO_POSTER_SRCSET}" imagesizes="${HOME_HERO_POSTER_SIZES}" fetchpriority="high">`;

function renderBody(body: PageBody, url: string, renderMarkdownBody: RenderMarkdownFn): string {
  const parts = [
    `<h1 class="text-heading-responsive-lg text-text">${escapeHtml(body.heading)}</h1>`,
    body.meta ? `<p class="mt-4 text-sm text-text-secondary">${escapeHtml(body.meta)}</p>` : '',
    body.standfirst ? `<p class="mt-6 text-lg text-text">${escapeHtml(body.standfirst)}</p>` : '',
    // The page's title is already the h1; a document that opens by repeating it
    // as `# …` would ship two.
    `<div class="mt-10">${renderMarkdownBody(capProse(body.markdown.replace(/^\s*# .*\n/, ''), url))}</div>`,
  ];
  return `<main><article class="mx-auto w-full max-w-[46rem] px-4 py-16">${parts.join('')}</article></main>`;
}

function assertSafeRoutePath(routePath: string): string {
  if (!routePath.startsWith('/')) {
    throw new Error(`route path must be absolute: ${routePath}`);
  }
  if (
    routePath.includes('\\') ||
    routePath.includes('\0') ||
    routePath.includes('?') ||
    routePath.includes('#')
  ) {
    throw new Error(`route path contains unsupported characters: ${routePath}`);
  }

  const normalized = path.posix.normalize(routePath);
  if (normalized !== routePath.replace(/\/+$/, '') && !(routePath === '/' && normalized === '/')) {
    throw new Error(`route path is not normalized: ${routePath}`);
  }

  for (const segment of normalized.split('/')) {
    if (segment === '..' || segment === '.') {
      throw new Error(`route path contains traversal segment: ${routePath}`);
    }
  }

  return normalized;
}

function assertInsideDist(filePath: string): string {
  const resolvedDist = path.resolve(DIST_DIR);
  const resolvedFile = path.resolve(filePath);
  const relative = path.relative(resolvedDist, resolvedFile);
  if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    return resolvedFile;
  }
  throw new Error(`refusing to write outside dist: ${resolvedFile}`);
}

function pathToFile(routePath: string): string {
  const safeRoutePath = assertSafeRoutePath(routePath);
  if (safeRoutePath === '/') return assertInsideDist(path.join(DIST_DIR, 'index.html'));
  const clean = safeRoutePath.replace(/^\/+/, '').replace(/\/+$/, '');
  return assertInsideDist(path.join(DIST_DIR, clean, 'index.html'));
}

/**
 * The prose of a route that is a document: newsroom posts, long-form company
 * documents and synced documentation. Every other route is server-rendered
 * from its components.
 */
interface PageBody {
  /** The page's own H1. */
  heading: string;
  /** A dateline, a package name — whatever the page shows under its title. */
  meta?: string;
  /** The standfirst, where the page has one. */
  standfirst?: string;
  /** The page's body, in markdown. */
  markdown: string;
  /** Full default-locale row used to seed the detail query before React mounts. */
  newsroomPost?: NewsroomPost;
}

/** A route the build will write, with the prose it can serve if it has any. */
interface RouteEntry {
  url: string;
  seo: SEOProps;
  body?: PageBody;
  /** Route-specific JSON-LD. Site identity is emitted by the shared SEO component. */
  structuredData?: Record<string, unknown>;
  /** Default-locale list data used before the client can fetch the CMS. */
  newsroomIndexPosts?: NewsroomPostSummary[];
  /** Stable marker read by the Pages middleware before considering an API fallback. */
  prerenderKind?: 'newsroom-post' | 'help-article';
  /** A CMS help article, as the API served it, with the route built from it. */
  helpArticle?: HelpArticleRoute;
  /** What a locale mirror says of the route where the route's own source is translated. */
  localizedSeo?: Partial<Record<Locale, { title: string; description: string }>>;
  /** When the content changed, where the route knows better than its component. */
  lastmod?: string;
}

interface RenderJob {
  url: string;
  /** Always the bare-path SEO props; the locale prefix lives in `url`. */
  seo: SEOProps;
  /** Set only for locale-prefixed mirrors; absent means the default locale. */
  locale?: Locale;
  /** Absent for routes with no markdown of their own. */
  body?: PageBody;
  /** On a locale mirror, only what was built for that locale. */
  structuredData?: Record<string, unknown>;
  newsroomIndexPosts?: NewsroomPostSummary[];
  prerenderKind?: 'newsroom-post' | 'help-article';
  helpArticle?: HelpArticleRoute;
  /** What a locale mirror says of the route where the route's own source is translated. */
  localizedSeo?: Partial<Record<Locale, { title: string; description: string }>>;
}

/**
 * Fetch the CMS-managed SEO for one route. Best-effort: if the API is unseeded
 * or unreachable, returns null and that route falls back to its enumerated
 * props, so the build never breaks on a missing backend.
 */
async function fetchSeoData(routePath: string): Promise<SeoData | null> {
  try {
    const url = new URL(SEO_API);
    url.searchParams.set('brand', 'oxy');
    url.searchParams.set('path', routePath);
    const res = await fetchPrerender(url.toString());
    if (!res.ok) return null;
    return (await res.json()) as SeoData;
  } catch (err) {
    console.warn('[prerender] SEO CMS fetch failed, using fallback meta:', (err as Error).message);
    return null;
  }
}

/**
 * Docs package routes render MDX the SSR bundle leaves out; they carry their
 * prose instead.
 */
function rendersAsPage(url: string): boolean {
  return !/^\/developers\/docs\/(?!api(?:\/|$)|bloom\/(?:components|color-system)(?:\/|$))/.test(
    url,
  );
}

/** The FairCoin documents the edge also serves on the fairco.in apex. */
const APEX_SHARED_PAGES = new Set([
  '/faircoin',
  ...FAIRCOIN_APP_DOCUMENT_PAGES.map((page) => `/faircoin/${page}`),
]);

interface RenderContext {
  localeSeed: SEOLocaleSeed[];
  mirroredLocales: readonly Locale[];
  stylesFor: (markup: string) => string;
  /** Filled with the product pages `llms-full.txt` expands. */
  llmsPages: Map<string, LlmsPage>;
}

async function writeRoute(
  ssr: SsrRenderers,
  shell: string,
  job: RenderJob,
  { localeSeed, mirroredLocales, stylesFor, llmsPages }: RenderContext,
): Promise<boolean> {
  try {
    // CMS SEO is keyed on the bare canonical path — a locale mirror shares the
    // same entry rather than looking up a `/es/...` key that does not exist.
    const seoData = await fetchSeoData(job.seo.canonicalPath);
    if (job.prerenderKind === 'newsroom-post') {
      // The one document builder the Pages edge also calls for a post published
      // after this deploy; see `newsroom-document.ts`.
      const { html, capped } = renderNewsroomPostDocument({
        appShell: appShellDocument(shell),
        route: job,
        locale: job.locale,
        copy:
          job.locale && job.locale !== DEFAULT_LOCALE
            ? (await import(`../src/lib/i18n/locales/${job.locale}.ts`)).default
            : en,
        localeSeed,
        seoData,
        logo: NEWSROOM_FIRST_PAINT_LOGO,
        renderers: ssr,
      });
      if (capped) {
        cappedRoutes.push({ url: job.url, chars: job.body?.markdown.length ?? 0 });
      }
      await assertEdgeRendersSameDocument(job, html, shell, localeSeed, seoData);
      const outFile = pathToFile(job.url);
      await mkdir(path.dirname(outFile), { recursive: true });
      await writeFile(outFile, html, 'utf8');
      return true;
    }
    if (job.prerenderKind === 'help-article' && job.helpArticle) {
      // The one document builder the Pages edge also calls for an article
      // published after this deploy; see `help-document.ts`.
      const { html, capped } = renderHelpArticleDocument({
        appShell: appShellDocument(shell),
        route: job.helpArticle,
        locale: job.locale,
        copy:
          job.locale && job.locale !== DEFAULT_LOCALE
            ? (await import(`../src/lib/i18n/locales/${job.locale}.ts`)).default
            : en,
        localeSeed,
        seoData,
        renderers: {
          renderSEO: ssr.renderSEO,
          renderMarkdownBody: ssr.renderHelpMarkdown,
          renderStructuredData: ssr.renderStructuredData,
        },
      });
      if (capped) {
        cappedRoutes.push({ url: job.url, chars: job.helpArticle.body.markdown.length });
      }
      await assertEdgeRendersSameHelpDocument(job, html, shell, localeSeed, seoData);
      const outFile = pathToFile(job.url);
      await mkdir(path.dirname(outFile), { recursive: true });
      await writeFile(outFile, html, 'utf8');
      return true;
    }
    const { head } = ssr.renderSEO(job.seo, seoData, { locale: job.locale, locales: localeSeed });
    if (!head) {
      console.warn(`[prerender] empty head for ${job.url}`);
    }
    let localized = job.locale ? applyHtmlLang(shell, job.locale) : shell;
    // Keep the opening surface through static HTML and the lazy route fallback,
    // without leaving a page theme on <body> after client-side navigation.
    const marketingCanvas = marketingCanvasClass(job.seo.canonicalPath);
    const participation = faircoinParticipationRoute(job.url);
    const legalSlug = legalSlugOf(job.seo.canonicalPath);
    const copy: Translations =
      job.locale && job.locale !== DEFAULT_LOCALE
        ? (await import(`../src/lib/i18n/locales/${job.locale}.ts`)).default
        : en;
    const isHome = job.seo.canonicalPath === '/';
    const newsroomTheme = job.body?.newsroomPost
      ? newsroomThemeFor(job.body.newsroomPost)
      : undefined;
    let firstPaint = '';
    let firstPaintHead = '';
    let pageData = '';
    let assets = '';
    if (legalSlug) {
      const locale = job.locale ?? DEFAULT_LOCALE;
      firstPaint =
        firstPaintHeader(copy, undefined, locale) +
        renderLegalPublication({
          publication: await readLegalPublication(legalSlug, locale),
          slug: legalSlug,
          locale,
          mirroredLocales,
          copy: copy.legalDocument,
        }) +
        firstPaintFooter(copy, locale);
    } else if (job.body) {
      firstPaint =
        firstPaintHeader(
          copy,
          newsroomTheme ? NEWSROOM_FIRST_PAINT_LOGO : undefined,
          job.locale ?? DEFAULT_LOCALE,
        ) +
        (job.body.newsroomPost
          ? ssr.renderNewsroomBody(
              job.body.newsroomPost,
              capProse(job.body.markdown, job.url),
              job.locale,
            )
          : renderBody(job.body, job.url, ssr.renderMarkdownBody)) +
        firstPaintFooter(copy, job.locale ?? DEFAULT_LOCALE);
      if (!job.body.newsroomPost) {
        // The generic markdown column has neither the reader's navigation
        // nor the article cover. Keep it for non-scripted visits only.
        const theme = documentDesign(job.seo.canonicalPath)?.theme;
        firstPaint = withStaticFallback(firstPaint, theme && `${theme} bg-background`);
      }
    } else if (participation) {
      firstPaint = withStaticFallback(
        renderFaircoinParticipation(participation.page, copy.faircoinParticipation, job.locale),
        marketingCanvas,
      );
    } else if (job.newsroomIndexPosts) {
      const initialPosts = job.newsroomIndexPosts
        .slice(0, INITIAL_NEWSROOM_ARTICLE_COUNT)
        .map((post) => ({ ...post, themePreset: newsroomThemeFor(post) }));
      const index = ssr.renderNewsroomIndex(initialPosts, copy.newsroom, job.locale);
      firstPaint =
        firstPaintHeader(copy, NEWSROOM_FIRST_PAINT_LOGO, job.locale ?? DEFAULT_LOCALE) +
        index.body +
        firstPaintFooter(copy, job.locale ?? DEFAULT_LOCALE);
      firstPaintHead =
        index.head +
        renderNewsroomCardFirstPaintThemes(initialPosts.map((post) => post.themePreset));
    } else if (rendersAsPage(job.url)) {
      const rendered = await ssr.renderPage(withDocumentTrailingSlash(job.url), localeSeed);
      const page = await splitPageHtml(rendered.html);
      if (isHome) {
        // Discover the hero typeface before the entry graph and the blocking CSS.
        localized = localized.replace(
          /<meta charset=[^>]+>/i,
          (charset) => `${charset}\n    ${rendered.displayPreloads}`,
        );
      }
      // fairco.in serves these two documents as its own, so they carry the
      // page without Oxy's navigation around it, and the edge rewrites their links.
      const view = APEX_SHARED_PAGES.has(job.seo.canonicalPath)
        ? `<div data-faircoin-participation>${/<main\b[\s\S]*<\/main>/.exec(page.body)?.[0] ?? ''}</div>`
        : page.body;
      // The server cannot know the visitor's motion preference or measure
      // a scroll scene. Never paint its static controls ahead of the animation.
      firstPaint =
        page.componentStyles + (marketingCanvas ? withStaticFallback(view, marketingCanvas) : view);
      pageData = page.structuredData
        .map((json) => `<script type="application/ld+json">${json}</script>`)
        .join('\n    ');
      assets = [
        stylesFor(view),
        `<style id="${rendered.styles.id}">${rendered.styles.textContent}</style>`,
      ]
        .filter(Boolean)
        .join('\n    ');
      if (!job.locale && (LLMS_PRODUCT_PATHS as readonly string[]).includes(job.url)) {
        llmsPages.set(job.url, {
          url: job.url,
          description: job.seo.description,
          markup: page.body,
          structuredData: page.structuredData,
        });
      }
    }
    const bootstrap = job.newsroomIndexPosts?.length
      ? renderNewsroomIndexBootstrapTemplate(job.newsroomIndexPosts)
      : job.body?.newsroomPost
        ? renderNewsroomBootstrapTemplate(job.body.newsroomPost, job.locale)
        : '';
    const stripped = stripExistingMeta(
      injectFirstPaint(localized, firstPaint, bootstrap, isHome, newsroomTheme),
    );
    const structuredData = job.structuredData ? ssr.renderStructuredData(job.structuredData) : '';
    const newsroomFeed =
      job.seo.canonicalPath === '/newsroom' || job.seo.canonicalPath.startsWith('/newsroom/')
        ? `<link rel="alternate" type="application/rss+xml" title="Oxy Newsroom" href="${SITE_URL}/newsroom.xml">`
        : '';
    const html = injectHead(
      stripped,
      [
        head,
        structuredData,
        pageData,
        newsroomFeed,
        firstPaintHead,
        newsroomTheme ? renderNewsroomFirstPaintTheme(newsroomTheme) : '',
        isHome ? HOME_IMAGE_PRELOAD : '',
      ]
        .filter(Boolean)
        .join('\n    '),
      assets,
    );
    const outFile = pathToFile(job.url);
    await mkdir(path.dirname(outFile), { recursive: true });
    await writeFile(outFile, html, 'utf8');
    return true;
  } catch (err) {
    console.error(`[prerender] failed for ${job.url}:`, (err as Error).message);
    return false;
  }
}

/**
 * Count everything under `dist/` that is NOT a route document, i.e. the assets
 * `vite build` emitted. Every `index.html` is excluded because those are this
 * script's own output: counting them would double-count on a re-run (the
 * previous run's pages plus the pages we are about to write) and could fail a
 * local build that CI, which always starts from a fresh `dist/`, would pass.
 */
async function countNonRouteFiles(dir: string): Promise<number> {
  if (!existsSync(dir)) return 0;
  // Search stubs disappear after Pagefind. Its final output is counted again
  // by run-pagefind.ts, together with every route and asset that will ship.
  return countDeploymentFiles(dir, {
    excludeRouteDocuments: true,
    excludeIndexStubs: true,
  });
}

/**
 * Deploy audit trail: what this build actually emitted.
 *
 * NOT a consumed input. `SEO.tsx` advertises hreflang from `translationReady`
 * on the live `/api/locales`, and `localeReadiness.ts` stays the single
 * authority shared with the sitemap — this file must never become a second
 * source those two have to be kept in sync with. It exists so a shipped
 * `dist/` can be inspected after the fact ("which locales does this deploy
 * contain?") without re-querying an API whose answer may have moved since.
 */
/**
 * Emit `dist/sitemap.xml` and its children from the same route list that was
 * just rendered.
 *
 * Written from `baseRoutes` (bare paths) rather than the locale-expanded jobs:
 * each locale is an `xhtml:link` alternate on its canonical `<url>`, not a
 * separate entry. `noIndex` routes are excluded — advertising a page that tells
 * crawlers not to index it is a contradiction Search Console reports as an
 * error.
 */
async function writeSitemap(
  routes: readonly RouteEntry[],
  locales: readonly Locale[],
): Promise<void> {
  const entries: SitemapEntry[] = routes
    .filter((route) => !route.seo.noIndex)
    // A superseded docs version canonicalizes to the latest one. Listing it
    // here anyway told Google "index this URL" while the page itself said
    // "index that other one" — a contradiction Search Console reports as
    // "Alternate page with proper canonical tag". The canonical target is in
    // the sitemap under its own entry; this URL does not belong in it.
    .filter((route) => route.seo.canonicalPath === route.url)
    // A page whose canonical is on another site (an open role published in
    // Mention) is that site's to advertise.
    .filter((route) => !route.seo.canonicalUrl)
    .map((route) => ({
      path: route.url,
      lastmod: toW3CDate(
        route.lastmod ??
          route.seo.modifiedTime ??
          route.seo.publishedTime ??
          SOURCE_DATES.route(route.url),
      ),
      translatedLocales: route.seo.translatedLocales,
      ...classifyRoute(route.url),
    }))
    .sort((a, b) => b.priority - a.priority || a.path.localeCompare(b.path));

  const options = { siteUrl: SITE_URL, defaultLocale: DEFAULT_LOCALE, localeCodes: locales };
  const children = SITEMAP_CHILDREN.map(({ file, includes }) => ({
    file,
    entries: entries.filter((entry) => includes(entry.path)),
  }));
  await Promise.all(
    children.map((child) =>
      writeFile(path.join(DIST_DIR, child.file), buildSitemapXml(child.entries, options), 'utf8'),
    ),
  );
  await writeFile(
    path.join(DIST_DIR, 'sitemap.xml'),
    buildSitemapIndexXml(children, SITE_URL),
    'utf8',
  );
  const faircoinEntries = entries
    .filter((entry) => entry.path === '/faircoin' || entry.path.startsWith('/faircoin/'))
    .map((entry) => ({ ...entry, path: entry.path.slice('/faircoin'.length) || '/' }));
  await writeFile(
    path.join(DIST_DIR, 'faircoin-sitemap.xml'),
    buildSitemapXml(faircoinEntries, {
      ...options,
      siteUrl: 'https://fairco.in',
      appRoute: (route) => (route === '/' ? '/faircoin' : `/faircoin${route}`),
      listTranslations: true,
    }),
    'utf8',
  );
  console.log(
    `[prerender] wrote sitemap.xml (${children
      .map((child) => `${child.file}: ${child.entries.length} urls`)
      .join(', ')}; ${locales.length} alternate locales)`,
  );
}

async function writeLlmsFull(pages: ReadonlyMap<string, LlmsPage>): Promise<void> {
  const missing = LLMS_PRODUCT_PATHS.filter((url) => !pages.has(url));
  if (missing.length > 0) {
    throw new Error(`[prerender] llms-full.txt has no rendered page for ${missing.join(', ')}`);
  }
  const llms = await readFile(path.join(DIST_DIR, 'llms.txt'), 'utf8');
  await writeFile(
    path.join(DIST_DIR, 'llms-full.txt'),
    await buildLlmsFull(
      llms,
      LLMS_PRODUCT_PATHS.flatMap((url) => pages.get(url) ?? []),
      (url) => `${SITE_URL}${withDocumentTrailingSlash(url)}`,
    ),
    'utf8',
  );
  console.log(`[prerender] wrote llms-full.txt (${pages.size} product pages)`);
}

async function writeNewsroomFeed(routes: readonly RouteEntry[]): Promise<void> {
  const newsroom = routes.find((route) => route.url === '/newsroom');
  const posts = routes
    .map((route) => route.body?.newsroomPost)
    .filter((post): post is NewsroomPost => Boolean(post));
  const xml = buildNewsroomRss(posts, {
    siteUrl: SITE_URL,
    title: newsroom?.seo.title ?? 'Oxy Newsroom',
    description: newsroom?.seo.description ?? 'News and updates from Oxy.',
  });
  await writeFile(path.join(DIST_DIR, 'newsroom.xml'), xml, 'utf8');
  console.log(`[prerender] wrote newsroom.xml (${posts.length} articles)`);
}

/**
 * Two documents that are not routes: the shell the SPA falls back to, and the
 * one Cloudflare serves with a real 404.
 *
 * Until now `_redirects` answered every unmatched path with `/index.html` — the
 * *homepage document*, complete with `<title>Oxy, an ecosystem of ethical technology`
 * and `<link rel="canonical" href="https://oxy.so/">`, at HTTP 200. So
 * `/anything-at-all/` was a byte-identical copy of the home page claiming the
 * home page's canonical, which is what Search Console was reporting as "Soft
 * 404" and as duplicates without a user-selected canonical.
 *
 * `app-shell.html` is the same bundle with the home page's identity stripped:
 * no canonical, no `og:url`, a neutral title. It backs the surfaces whose
 * document legitimately cannot exist at build time — a Newsroom post published
 * an hour after the deploy, a job opening, a feature request, a signed-in
 * dashboard. React mounts and `<SEO>` writes the real meta. `_redirects` does
 * NOT point at it: a rewrite rule there is matched before the static asset, so
 * a `/newsroom/*` rule shadowed every prerendered Newsroom document. It is
 * served by `functions/_middleware.ts`, which only sees requests that already
 * failed to find one.
 *
 * Neither carries a static `<meta name="robots">`. Helmet only manages tags it
 * emits itself, so a `noindex` baked into the shell would survive React's
 * mount and permanently de-index every page served through the fallback. The
 * 404 document does not need one: it is only ever served with a 404 status, and
 * `NotFoundPage` adds `noindex` at runtime.
 */
async function writeFallbackDocuments(shell: string): Promise<void> {
  const bare = stripExistingMeta(shell);

  const appShell = appShellDocument(shell);
  await writeFile(path.join(DIST_DIR, 'app-shell.html'), appShell, 'utf8');

  const notFoundHead = [
    '<title>Page not found | Oxy</title>',
    '<meta name="description" content="This page does not exist. Search the Oxy site or start from the home page.">',
  ].join('\n    ');
  const notFoundBody =
    '<main class="prerender-prose"><h1>Page not found</h1>' +
    '<p>The page you asked for does not exist on oxy.so.</p>' +
    `<p><a href="${SITE_URL}/">Go to the home page</a></p></main>`;
  const notFound = injectHead(
    injectFirstPaint(bare, withStaticFallback(notFoundBody)),
    notFoundHead,
  );
  await writeFile(path.join(DIST_DIR, '404.html'), notFound, 'utf8');

  console.log('[prerender] wrote app-shell.html + 404.html');
}

/** Emit `dist/_redirects` for the locales this build actually mirrored. */
async function writeRedirects(
  mirroredLocales: readonly Locale[],
  localeReadinessKnown: boolean,
): Promise<void> {
  const contents = buildRedirectsFile({
    supportedLocales: SUPPORTED_LOCALES,
    defaultLocale: DEFAULT_LOCALE,
    mirroredLocales,
    localeReadinessKnown,
  });
  await writeFile(path.join(DIST_DIR, '_redirects'), contents, 'utf8');
  console.log(
    `[prerender] wrote _redirects (${
      contents
        .trim()
        .split('\n')
        .filter((l) => l && !l.startsWith('#')).length
    } rules)`,
  );
}

async function writeLocaleManifest(locales: readonly Locale[]): Promise<void> {
  const outFile = path.join(DIST_DIR, 'prerendered-locales.json');
  const payload = { defaultLocale: DEFAULT_LOCALE, prerendered: locales };
  await writeFile(outFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

/* ── Main ─────────────────────────────────────────────────────────── */

async function main(): Promise<void> {
  if (!existsSync(DIST_DIR)) {
    throw new Error(`[prerender] dist missing at ${DIST_DIR} — run vite build first`);
  }
  // Before the minutes of rendering, not after them.
  await loadNewsroomEdgeBundle();

  const startTime = Date.now();

  const [ssr, baseRoutes, shell, localeInfo] = await Promise.all([
    buildSsrBundle().then((value) => {
      console.log('[prerender] SSR bundle ready');
      return value;
    }),
    enumerateAllRoutes().then((value) => {
      console.log(`[prerender] enumerated ${value.length} routes`);
      return value;
    }),
    loadShellHtml(),
    fetchTranslationReadyLocales().then((value) => {
      console.log(`[prerender] locale readiness ${value.known ? 'loaded' : 'unknown'}`);
      return value;
    }),
  ]);

  const jobs = await expandRoutesForLocales(baseRoutes, localeInfo.locales);

  if (localeInfo.locales.length === 0) {
    console.log(
      '[prerender] no translation-ready locales — emitting default-locale routes only. ' +
        'This is expected until a locale crosses the server-side readiness threshold.',
    );
  } else {
    console.log(
      `[prerender] translation-ready locales: ${localeInfo.locales.join(', ')} ` +
        `(+${jobs.length - baseRoutes.length} locale-prefixed routes)`,
    );
  }

  // A locale mirrors the whole tree, so the Cloudflare ceiling is reached after
  // very few locales. Fail here rather than after a green build.
  const assetFiles = await countNonRouteFiles(DIST_DIR);
  const projected = assetFiles + jobs.length;
  console.log(
    `[prerender] file budget: ${assetFiles} assets + ${jobs.length} routes ` +
      `= ~${projected} (budget ${FILE_BUDGET}, Cloudflare limit ${CF_PAGES_FILE_LIMIT})`,
  );
  assertDeploymentFileBudget(projected);

  await writeLocaleManifest(localeInfo.locales);
  await writeFallbackDocuments(shell);
  await writeRedirects(localeInfo.locales, localeInfo.known);
  await Promise.all([writeSitemap(baseRoutes, localeInfo.locales), writeNewsroomFeed(baseRoutes)]);

  console.log(`[prerender] rendering ${jobs.length} routes…`);

  const context: RenderContext = {
    localeSeed: localeInfo.seed,
    mirroredLocales: localeInfo.locales,
    stylesFor: await loadPageStyles(DIST_DIR, shell),
    llmsPages: new Map(),
  };

  const CONCURRENCY = 16;
  let cursor = 0;
  let succeeded = 0;
  let failed = 0;

  async function worker(): Promise<void> {
    while (cursor < jobs.length) {
      const idx = cursor++;
      const job = jobs[idx];
      if (!job) continue;
      const ok = await writeRoute(ssr, shell, job, context);
      if (ok) succeeded++;
      else failed++;
      if ((idx + 1) % 100 === 0 || idx + 1 === jobs.length) {
        process.stdout.write(`\r[prerender] ${idx + 1}/${jobs.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  process.stdout.write('\n');
  await writeLlmsFull(context.llmsPages);

  // Tidy the SSR bundle so it doesn't ship to Cloudflare.
  await rm(SSR_DIR, { recursive: true, force: true });

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[prerender] wrote ${succeeded} routes (${failed} failed) in ${elapsed}s`);
  console.log(
    `[prerender] the edge renderer wrote the same bytes for ${edgeMatches} Newsroom documents ` +
      `and ${edgeHelpMatches} help articles`,
  );
  if (cappedRoutes.length > 0) {
    const worst = cappedRoutes.reduce((a, b) => (b.chars > a.chars ? b : a));
    console.log(
      `[prerender] prose capped at ${MAX_PROSE_CHARS} chars on ${cappedRoutes.length} route(s); ` +
        `largest was ${worst.url} at ${worst.chars}`,
    );
  }

  // Strict by default: a prerender failure means those routes ship with the
  // generic home-page title/OG meta, which is worse than a failed build.
  // Set PRERENDER_STRICT=0 to opt out (local experiments only).
  if (failed > 0 && process.env.PRERENDER_STRICT !== '0') {
    process.exit(1);
  }
}

await main();
// The rendered app holds timers (query cache, session) that would keep this
// process alive after its work is done.
process.exit(0);
