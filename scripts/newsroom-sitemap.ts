/**
 * `sitemap-newsroom.xml`: the content of the one sitemap written at request
 * time, from the CMS, by `functions/sitemap-newsroom.xml.ts`.
 *
 * Pure on purpose — no fetch, no clock — so the rules of what is listed and
 * dated how are tested here and cannot differ between the edge and a test.
 */

import { DEFAULT_LOCALE } from '../src/lib/i18n/types';
import {
  buildSitemapXml,
  classifyRoute,
  toW3CDate,
  type SitemapEntry,
  type SitemapOptions,
} from './sitemap';

/** One published post, as `GET /api/newsroom-sitemap` serves it. */
export interface NewsroomSitemapPost {
  slug: string;
  publishedAt: string;
  updatedAt?: string | null;
  /** Each locale with a translation of the post, and when that last changed. */
  translations?: ReadonlyArray<{ locale: string; updatedAt?: string | null }>;
}

/**
 * The most URLs one sitemap file may hold (sitemaps.org). Exceeding it is an
 * error and not a truncation: an article silently left out is the failure this
 * file exists to end.
 */
export const MAX_SITEMAP_URLS = 50_000;

/** The later of some ISO dates, ignoring any that do not parse. */
function newest(dates: ReadonlyArray<string | null | undefined>): string | undefined {
  return dates
    .filter((date): date is string => typeof date === 'string' && !Number.isNaN(Date.parse(date)))
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1);
}

/**
 * The sitemap entries for the Newsroom listing and each published post.
 *
 * `lastmod` is the post's `updatedAt`, else its `publishedAt`; a translation
 * edited since then moves it later, because `/es/newsroom/…` changed too. A post
 * is translated only into a locale that has a translation AND is
 * translation-ready (`readyLocales`): the same two conditions the edge renderer
 * and the build's locale mirrors apply, so every URL listed is a document that
 * exists in that language. A post's own date is the only thing a post adds to
 * the listing's — the listing is as new as the newest article on it.
 */
export function newsroomSitemapEntries(
  posts: readonly NewsroomSitemapPost[],
  readyLocales: readonly string[],
): SitemapEntry[] {
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  for (const post of posts) {
    if (!post.slug || seen.has(post.slug)) continue;
    seen.add(post.slug);
    const translations = (post.translations ?? []).filter((translation) =>
      readyLocales.includes(translation.locale),
    );
    entries.push({
      path: `/newsroom/${post.slug}`,
      lastmod: toW3CDate(
        newest([
          post.updatedAt ?? post.publishedAt,
          ...translations.map((translation) => translation.updatedAt),
        ]),
      ),
      translatedLocales: translations.map((translation) => translation.locale),
      ...classifyRoute(`/newsroom/${post.slug}`),
    });
  }
  // Newest first, ties by path, so the file is the same bytes for the same data.
  entries.sort(
    (a, b) => (b.lastmod ?? '').localeCompare(a.lastmod ?? '') || a.path.localeCompare(b.path),
  );
  return [
    {
      path: '/newsroom',
      lastmod: entries[0]?.lastmod,
      ...classifyRoute('/newsroom'),
    },
    ...entries,
  ];
}

export function buildNewsroomSitemapXml(
  posts: readonly NewsroomSitemapPost[],
  options: Pick<SitemapOptions, 'siteUrl'> & { readyLocales: readonly string[] },
): string {
  const readyLocales = options.readyLocales.filter((code) => code !== DEFAULT_LOCALE);
  const entries = newsroomSitemapEntries(posts, readyLocales);
  const urls = entries.reduce(
    (total, entry) =>
      total +
      1 +
      (entry.translatedLocales ?? readyLocales).filter((c) => readyLocales.includes(c)).length,
    0,
  );
  if (urls > MAX_SITEMAP_URLS) {
    throw new Error(
      `newsroom sitemap has ${urls} URLs, over the ${MAX_SITEMAP_URLS} a file may hold`,
    );
  }
  return buildSitemapXml(entries, {
    siteUrl: options.siteUrl,
    defaultLocale: DEFAULT_LOCALE,
    localeCodes: readyLocales,
    // Every translation is its own `<url>`, so `/es/newsroom/<slug>/` is listed
    // and dated and not only named as an alternate of the English one.
    listTranslations: true,
  });
}
