/**
 * entry-server.tsx — build-time SEO renderer.
 *
 * Vite builds this file into a Node-loadable ESM bundle for the two halves of
 * the document `scripts/prerender.ts` writes:
 *   - `renderSEO(props)` mounts the `<SEO>` component (the canonical source of
 *     every meta tag the site ships) and returns a `<head>` fragment.
 *   - `renderMarkdownBody(markdown)` renders a page's prose with the same
 *     article components the browser uses, for the routes whose content IS
 *     markdown — newsroom posts, long-form company documents and synced docs.
 *
 * Why this entry does not mount whole pages
 * -----------------------------------------
 * In principle we want to mount each page so its `<SEO>` call inside the
 * page body fires the same way it would at runtime. In practice the page
 * tree pulls in heavy React-Native-flavored libraries (`@oxy.so/bloom`,
 * `react-native-svg`, `react-native-reanimated`, `react-three-fiber`,
 * `wagmi`) whose SSR/Node story is brittle to non-existent. Bundling them
 * just to throw the body away costs minutes and breaks on every dep bump.
 *
 * Instead, the prerender script computes per-route SEO props from the
 * exact same data sources the pages use — `src/content/_synced/index.json`
 * for docs, the live newsroom API, MDX frontmatter for help/academy,
 * the i18n dictionaries for static pages — and feeds them to the actual
 * `<SEO>` component here. The meta tags shipped to crawlers are the
 * literal output of `<SEO>` (with the route's real props), not a forked
 * parallel string table. If the spec for a meta tag changes in
 * `src/components/SEO.tsx`, every prerendered page picks it up
 * automatically on the next build.
 *
 * This entry also mounts shared article and Newsroom index components whose
 * imports are safe in Node. A marketing page, built from components rather than prose,
 * still ships the shell: there is no honest text to emit for it, and a heading
 * that merely repeats the page's own `<title>` is not content.
 *
 * Mount safety
 * ------------
 * The app mounts with `createRoot` into an empty container, next to the
 * prerendered HTML. The reader keeps that HTML until the route can replace it
 * in one paint. React never reconciles the visible static prose.
 */
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';
import { renderToString, renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BLOOM_INSTALL_COMMAND, BloomLandingOpening } from './components/bloom/BloomLandingOpening';
import { NewsCardTile } from './components/newsroom/NewsCardTile';
import {
  NewsroomArticleGrid,
  NewsroomHeading,
  NewsroomIndexFrame,
} from './components/newsroom/NewsroomIndexFrame';
import type { NewsroomPostSummary } from './data/newsroom';
import type { Translations } from './lib/i18n/locales/en';
import SEO from './components/SEO';
import { serializeStructuredData } from './lib/structuredData';
import ArticleMarkdown from './components/newsroom/article/ArticleMarkdown';
import ArticleHeroFrame from './components/newsroom/article/ArticleHeroFrame';
import type { NewsroomPost } from './data/newsroom';
import { DEFAULT_LOCALE, type Locale } from './lib/i18n/types';
import { LocaleProvider } from './lib/i18n';
import type { SeoData } from './lib/seo';
import { Link } from './lib/navigation';

export function renderBloomLandingOpening(copy: Translations['bloom']): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <main>
        <div
          data-bloom-opening-static
          className="bloom-landing relative flex flex-col overflow-x-clip bg-background"
        >
          <BloomLandingOpening text={(key) => copy[key]} example={copy.chat} />
          <section
            id="install"
            aria-labelledby="bloom-install"
            className="container relative scroll-mt-24 py-10"
          >
            <h2 id="bloom-install" className="text-heading-3">
              {copy.installTitle}
            </h2>
            <p className="mt-4 text-text-secondary">{copy.installDescription}</p>
            <code className="mt-6 block">{BLOOM_INSTALL_COMMAND}</code>
            <Link to="/developers/docs/bloom/" className="mt-4 inline-block text-primary underline">
              {copy.setup}
            </Link>
          </section>
        </div>
      </main>
    </MemoryRouter>,
  );
}

/**
 * A page's prose, as HTML, for the document the crawler is served.
 *
 * The head this file renders told crawlers what a page WAS while `<body>` said
 * nothing at all — 469 bytes and an empty `#root` on every route, including
 * 1,400 documentation pages and every newsroom post. A crawler that does not
 * run JavaScript indexed a title and a description of an empty document.
 *
 * This is the article renderer the browser uses, not a second markdown
 * pipeline: same components, same classes, same heading ids, so what is indexed
 * and what a reader ends up looking at cannot describe different documents. It
 * imports react-markdown and nothing platform-specific, which is what keeps it
 * out of the SSR trouble the rest of the page tree would bring (see the note at
 * the top of this file).
 *
 * The app mounts with `createRoot` next to this markup. A direct visit keeps
 * the prose visible while React loads and commits the route.
 */
export function renderMarkdownBody(markdown: string): string {
  return renderToStaticMarkup(<ArticleMarkdown content={markdown} />);
}

export function renderNewsroomBody(
  post: NewsroomPost,
  markdown: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <main>
        <article className="mt-10 flex flex-col gap-12 bg-background md:gap-16">
          <ArticleHeroFrame post={post} locale={locale} />
          <section className="w-full bg-background text-foreground">
            <div className="container grid grid-cols-8 place-items-start gap-x-2.5 pb-24 pt-10 sm:grid-cols-12 sm:gap-x-5 sm:pt-16 md:gap-x-6 md:pb-32 2xl:pb-40">
              <ArticleMarkdown content={markdown} />
            </div>
          </section>
        </article>
      </main>
    </MemoryRouter>,
  );
}

export function renderNewsroomIndex(
  posts: NewsroomPostSummary[],
  copy: Translations['newsroom'],
): { body: string; head: string } {
  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <NewsroomIndexFrame heading={<NewsroomHeading>{copy.heading}</NewsroomHeading>}>
        <NewsroomArticleGrid
          articles={posts}
          featuredHeading={copy.featuredHeading}
          renderCard={(article, featured) => (
            <NewsCardTile
              key={article._id ?? article.slug}
              article={article}
              featured={featured}
              staticTheme={article.themePreset}
            />
          )}
        />
      </NewsroomIndexFrame>
    </MemoryRouter>,
  );
  // React emits the featured image's preload before the main element. Place
  // that hint in the document head so the browser only parses it once.
  const main = markup.indexOf('<main');
  return { head: markup.slice(0, main), body: markup.slice(main) };
}

/** Serialize route-specific JSON-LD with the same escaping as the client. */
export function renderStructuredData(data: Record<string, unknown>): string {
  return `<script type="application/ld+json">${serializeStructuredData(data)}</script>`;
}

/**
 * Mirrors the props of `<SEO>` exactly. Kept inline (not imported from
 * `SEO.tsx`) so the prerender contract is visible in one place and the
 * compiler catches any future drift via a type check at the call site in
 * `scripts/prerender.ts`.
 */
export interface SEORenderInput {
  title: string;
  description: string;
  /**
   * Always the BARE path (`/pricing`), never locale-prefixed. `<SEO>`'s
   * `buildLocalizedUrl` adds the `/<locale>` prefix itself for canonical,
   * hreflang and x-default — passing `/es/pricing` here would double-prefix.
   */
  canonicalPath: string;
  ogImage?: string;
  ogType?: string;
  noIndex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  /** Absolute canonical for a page whose content is published on another site. */
  canonicalUrl?: string;
}

/** One entry of `GET /api/locales`, as far as `<SEO>`'s hreflang block cares. */
export interface SEOLocaleSeed {
  code: string;
  name?: string;
  nativeName?: string;
  isDefault?: boolean;
  enabled?: boolean;
  translationCount?: number;
  translationReady?: boolean;
}

export interface SEORenderOptions {
  /**
   * Locale to render as. `LocaleProvider` resolves this from the router path,
   * so we seed the router at `/<locale><canonicalPath>` while `<SEO>` still
   * receives the bare `canonicalPath`. Omitted → the default locale.
   */
  locale?: string;
  /**
   * Seeds the `public-locales` query. Without it the provider sees no API data
   * and every entry is `translationReady: false`, so a prerendered page emits
   * ZERO hreflang links — the crawler-facing case this whole pipeline exists
   * for. The prerender passes the same list it derives its locale set from.
   */
  locales?: SEOLocaleSeed[];
}

export interface SEORenderResult {
  /** Serialized `<head>` fragment, ready to splice into HTML. */
  head: string;
}

export function renderSEO(
  input: SEORenderInput,
  seoData: SeoData | null = null,
  options: SEORenderOptions = {},
): SEORenderResult {
  const helmetContext: { helmet?: HelmetServerState } = {};

  // Fresh QueryClient per call — never let cache state leak across routes.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false },
    },
  });
  // Seed the CMS-managed SEO so `<SEO>`'s `useSeo()` resolves synchronously from
  // cache. staleTime Infinity means no per-route network fetch during the build;
  // `null` (API unseeded/unreachable) makes `<SEO>` fall back to the props below.
  queryClient.setQueryData(['seo', 'oxy', input.canonicalPath], seoData);
  // Same key `LocaleProvider`'s `useQuery` reads. Seeding it is what lets the
  // prerendered <head> carry real hreflang links instead of none.
  if (options.locales) {
    queryClient.setQueryData(['public-locales'], options.locales);
  }

  // Router path carries the locale prefix so `LocaleProvider` detects it;
  // `<SEO canonicalPath>` stays bare so `buildLocalizedUrl` prefixes once.
  const routerPath =
    options.locale && input.canonicalPath === '/'
      ? `/${options.locale}`
      : options.locale
        ? `/${options.locale}${input.canonicalPath}`
        : input.canonicalPath;

  // `<SEO>` reads `useLocaleContext()` to emit hreflang entries. The
  // LocaleProvider's `useQuery('public-locales')` returns `undefined`
  // here (no network during prerender); SEO then falls back to the
  // static `SUPPORTED_LOCALES`, identical to the client's first paint.
  //
  // MemoryRouter is required because the provider calls `useNavigate()`
  // and `useLocation()`. We seed the router at the route we're rendering
  // for so any future `useLocation`-based logic in SEO sees the right URL.
  const body = renderToString(
    <HelmetProvider context={helmetContext}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[routerPath]}>
          <LocaleProvider>
            <SEO
              title={input.title}
              description={input.description}
              canonicalPath={input.canonicalPath}
              ogImage={input.ogImage}
              ogType={input.ogType}
              noIndex={input.noIndex}
              publishedTime={input.publishedTime}
              modifiedTime={input.modifiedTime}
              author={input.author}
              canonicalUrl={input.canonicalUrl}
            />
          </LocaleProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );

  // React 18 path: helmet captures into context.
  const helmet = helmetContext.helmet;
  if (helmet) {
    const head = [
      helmet.title.toString(),
      helmet.meta.toString(),
      helmet.link.toString(),
      helmet.script.toString(),
    ]
      .filter((part) => part.trim().length > 0)
      .join('\n    ');
    if (head.length > 0) return { head };
  }

  // React 19 path: head tags are emitted inline in the `renderToString`
  // payload. The current React/react-helmet-async pair takes this branch.
  return { head: extractHeadFromBody(body) };
}

/**
 * Recover the SEO-relevant tags from React 19's renderToString output.
 * React 19 inlines `<title>`, `<meta>`, and `<link>` tags wherever they
 * appear in the tree; the browser hoists them into `<head>` at hydration.
 * For prerendering we just need them as a string we can paste into a
 * static `<head>`.
 */
function extractHeadFromBody(body: string): string {
  const tagPatterns: RegExp[] = [
    /<title[^>]*>[\s\S]*?<\/title>/gi,
    /<meta\s[^>]*\/?>/gi,
    /<link\s[^>]*\/?>/gi,
    /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,
  ];
  const collected: string[] = [];
  for (const pattern of tagPatterns) {
    const matches = body.match(pattern);
    if (matches) collected.push(...matches);
  }
  // Normalize React's camelCase attribute names back to canonical lowercase.
  // Crawlers accept either, but lowercase matches what the rest of the
  // document ships in its static markup.
  const normalized = collected.map((tag) =>
    tag
      .replace(/\shrefLang=/g, ' hreflang=')
      .replace(/\shttpEquiv=/g, ' http-equiv=')
      .replace(/\scharSet=/g, ' charset=')
      .trim(),
  );
  return Array.from(new Set(normalized)).join('\n    ');
}
