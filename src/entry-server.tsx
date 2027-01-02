/**
 * entry-server.tsx — build-time renderer for heads and prose.
 *
 * `scripts/prerender.ts` writes each document with:
 *   - `renderSEO(props)` mounts the `<SEO>` component (the canonical source of
 *     every meta tag the site ships) and returns a `<head>` fragment.
 *   - `renderMarkdownBody(markdown)` renders a page's prose with the same
 *     article components the browser uses, for the routes whose content IS
 *     markdown — newsroom posts, long-form company documents and synced docs.
 *
 * Every other route is rendered with the app's own component tree by
 * `entry-pages.tsx`. That tree is react-native-web code which only loads once
 * Vite has built it; this module also loads in tests as it is.
 *
 * The meta tags shipped to crawlers are the literal output of `<SEO>` with each
 * route's props, computed by the prerender from the same data sources the pages
 * use.
 *
 * Mount safety
 * ------------
 * The app mounts with `createRoot`, never `hydrateRoot`. The HTML is inside
 * `#root`; `src/main.tsx` lifts it out as a sibling before mounting, and the
 * reader keeps it until the route can replace it in one paint. React never
 * reconciles it.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { NewsCardTile } from './components/newsroom/NewsCardTile';
import {
  NewsroomArticleGrid,
  NewsroomHeading,
  NewsroomIndexFrame,
} from './components/newsroom/NewsroomIndexFrame';
import type { NewsroomPostSummary } from './data/newsroom';
import type { Translations } from './lib/i18n/locales/en';
import ArticleMarkdown from './components/newsroom/article/ArticleMarkdown';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './lib/i18n/types';
import { loadLocaleDictionary } from './lib/i18n/dictionaries';

// The build renderer's calls remain synchronous after this module loads.
// Client entry points only preload their selected locale.
await Promise.all(SUPPORTED_LOCALES.map(loadLocaleDictionary));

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
 * The app mounts with `createRoot` next to this markup. The generic prose is
 * a fallback for visits without the app, not a preview of the reader layout.
 */
export function renderMarkdownBody(markdown: string): string {
  return renderToStaticMarkup(<ArticleMarkdown content={markdown} />);
}

export function renderNewsroomIndex(
  posts: NewsroomPostSummary[],
  copy: Translations['newsroom'],
  locale: Locale = DEFAULT_LOCALE,
): { body: string; head: string } {
  // The cards link to the posts in the language of the index they sit on.
  const address = locale === DEFAULT_LOCALE ? '/newsroom/' : `/${locale}/newsroom/`;
  const markup = renderToStaticMarkup(
    <MemoryRouter initialEntries={[address]}>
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

export {
  renderSEO,
  type SEORenderInput,
  type SEOLocaleSeed,
  type SEORenderOptions,
  type SEORenderResult,
} from './ssr/renderSeo';
export {
  renderHelpMarkdown,
  renderNewsroomBody,
  renderStructuredData,
} from './ssr/renderNewsroomArticle';
