/**
 * `renderNewsroomBody`: a Newsroom article as static HTML, and the JSON-LD
 * `<script>` that goes with it.
 *
 * Its own module for the same reason as `renderSeo.tsx`: the Newsroom edge
 * renderer bundles this and nothing else of the page tree. `entry-server.tsx`
 * re-exports both, so the build and the edge render an article with one
 * implementation.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ArticleMarkdown from '../components/newsroom/article/ArticleMarkdown';
import ArticleHeroFrame from '../components/newsroom/article/ArticleHeroFrame';
import type { NewsroomPost } from '../data/newsroom';
import { DEFAULT_LOCALE, type Locale } from '../lib/i18n/types';
import { serializeStructuredData } from '../lib/structuredData';

export function renderNewsroomBody(
  post: NewsroomPost,
  markdown: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  // The prose links are in the language of the address the article is served at.
  const address = locale === DEFAULT_LOCALE ? '/newsroom/' : `/${locale}/newsroom/`;
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[address]}>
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

/**
 * A help article's Markdown as static HTML, with its links in the language of
 * the address the article is served at. The build and the edge render a CMS help
 * article's prose with this one function.
 */
export function renderHelpMarkdown(markdown: string, locale: Locale = DEFAULT_LOCALE): string {
  const address = locale === DEFAULT_LOCALE ? '/help/' : `/${locale}/help/`;
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[address]}>
      <ArticleMarkdown content={markdown} />
    </MemoryRouter>,
  );
}

/** Serialize route-specific JSON-LD with the same escaping as the client. */
export function renderStructuredData(data: Record<string, unknown>): string {
  return `<script type="application/ld+json">${serializeStructuredData(data)}</script>`;
}
