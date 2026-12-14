/**
 * Shared Newsroom SEO builders.
 *
 * Both the browser pages and `scripts/prerender.ts` consume these helpers so
 * article titles and structured data cannot drift between the initial HTML and
 * the client-rendered head.
 */

import { DEFAULT_LOCALE, type Locale } from './i18n/types';
import { normalizeSeoTitle } from './seo';
import { buildLocalizedSeoUrl } from './seoUrl';
import { profilePath } from './username';

export interface NewsroomSeoBrand {
  origin: string;
  siteName: string;
  ogImage: string;
}

export interface NewsroomSeoPost {
  slug: string;
  title: string;
  resume?: string;
  description?: string;
  coverImage?: string;
  ogImage?: string;
  publishedAt?: string;
  updatedAt?: string;
  authorUsername?: string;
  tags?: readonly string[];
  categories?: readonly string[];
}

/**
 * `<SEO>` appends the active brand name to non-homepage titles. Editorial
 * `metaTitle` values sometimes already contain that suffix, so remove every
 * trailing copy before handing the title to `<SEO>`.
 */
export function normalizeNewsroomSeoTitle(title: string, siteName: string): string {
  return normalizeSeoTitle(title, siteName);
}

/**
 * An article's own `<title>` and description, in whichever language the API
 * served it. The browser page and every prerendered mirror read this, so a
 * translated article's initial head is translated too.
 */
export function newsroomSeoCopy(
  post: Pick<NewsroomSeoPost, 'title' | 'resume' | 'description'> & {
    metaTitle?: string;
    metaDescription?: string;
  },
  siteName: string,
): { title: string; description: string } {
  return {
    title: normalizeNewsroomSeoTitle(post.metaTitle || post.title, siteName),
    description: post.metaDescription || post.description || post.resume || post.title,
  };
}

/**
 * The language of the document at `/<locale>/newsroom/<slug>`. A post with no
 * translation in `locale` is served there in the default language, so its
 * structured data names the default URL and claims no other language — the same
 * answer `<SEO>` gives for its canonical. `translatedLocales` is the API's list;
 * absent, the locale is taken at its word.
 */
export function newsroomDocumentLocale(
  post: { translatedLocales?: readonly string[] },
  locale: Locale = DEFAULT_LOCALE,
): Locale {
  if (locale === DEFAULT_LOCALE || post.translatedLocales === undefined) return locale;
  return post.translatedLocales.includes(locale) ? locale : DEFAULT_LOCALE;
}

function absoluteUrl(origin: string, value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `${origin}${value.startsWith('/') ? '' : '/'}${value}`;
}

function newsroomPostUrl(origin: string, slug: string, locale: Locale = DEFAULT_LOCALE): string {
  return buildLocalizedSeoUrl(origin, `/newsroom/${slug}`, locale, DEFAULT_LOCALE);
}

function publisher(brand: NewsroomSeoBrand): Record<string, unknown> {
  return {
    '@type': 'Organization',
    name: brand.siteName,
    url: `${brand.origin}/`,
    logo: { '@type': 'ImageObject', url: `${brand.origin}/favicon.svg` },
  };
}

/**
 * `post` is the article as the API serves it in `locale`. A translated mirror
 * names its own canonical and language; the default locale's document declares
 * neither a prefix nor `inLanguage`.
 */
export function buildNewsroomArticleStructuredData(
  post: NewsroomSeoPost,
  brand: NewsroomSeoBrand,
  locale: Locale = DEFAULT_LOCALE,
): Record<string, unknown> {
  const url = newsroomPostUrl(brand.origin, post.slug, locale);
  const localizedUrl = (path: string) =>
    buildLocalizedSeoUrl(brand.origin, path, locale, DEFAULT_LOCALE);
  const description = post.description || post.resume || post.title;
  const image = absoluteUrl(brand.origin, post.ogImage || post.coverImage || brand.ogImage);
  const author = post.authorUsername
    ? {
        '@type': 'Person',
        name: post.authorUsername,
        // Trailing slash for the same reason as every other URL this file
        // publishes: the bare form is a 308.
        url: `${brand.origin}${profilePath(post.authorUsername)}/`,
      }
    : publisher(brand);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'NewsArticle',
        '@id': `${url}#article`,
        headline: post.title,
        description,
        inLanguage: locale === DEFAULT_LOCALE ? undefined : locale,
        image,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt || post.publishedAt,
        author,
        publisher: publisher(brand),
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        articleSection: post.categories?.[0],
        keywords: post.tags && post.tags.length > 0 ? [...post.tags] : undefined,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumbs`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: localizedUrl('/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Newsroom',
            item: localizedUrl('/newsroom'),
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.title,
            item: url,
          },
        ],
      },
    ],
  };
}

export function buildNewsroomCollectionStructuredData(
  posts: readonly NewsroomSeoPost[],
  brand: NewsroomSeoBrand,
  title: string,
  description: string,
  locale: Locale = DEFAULT_LOCALE,
): Record<string, unknown> {
  // The collection is the document it is published on: a translated mirror
  // names its own canonical and language. Its items stay on the default
  // locale's article URLs, which exist for every post, where a translated
  // article's mirror exists only for the posts that have a translation.
  const url = buildLocalizedSeoUrl(brand.origin, '/newsroom', locale, DEFAULT_LOCALE);
  const items = posts.map((post, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: post.title,
    url: newsroomPostUrl(brand.origin, post.slug),
  }));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#collection`,
        name: title,
        description,
        url,
        inLanguage: locale === DEFAULT_LOCALE ? undefined : locale,
        isPartOf: { '@type': 'WebSite', name: brand.siteName, url: `${brand.origin}/` },
        publisher: publisher(brand),
        mainEntity: { '@id': `${url}#articles` },
      },
      {
        '@type': 'ItemList',
        '@id': `${url}#articles`,
        name: `${title} articles`,
        numberOfItems: items.length,
        itemListElement: items,
      },
    ],
  };
}
