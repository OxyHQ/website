import { DEFAULT_LOCALE } from './i18n/types';
import { isHelpCategoryId, type HelpCategoryId } from './helpCategories';

/**
 * A help article kept in the CMS (`help_articles`), as `GET /api/help/<slug>`
 * serves it. The articles kept in the repository (`src/content/help`) and these
 * are one help centre: the same `/help/<slug>/` addresses, the same page.
 */
export interface HelpCmsArticle {
  _id?: string;
  /** One path segment: lowercase words joined by hyphens (`HELP_ARTICLE_SLUG`). */
  slug: string;
  title: string;
  summary: string;
  /** Markdown. Absent from a brief listing. */
  content?: string;
  category?: string | { _id?: string; slug?: string; name?: string } | null;
  tags?: string[];
  featured?: boolean;
  status?: 'draft' | 'published';
  publishedAt?: string;
  updatedAt?: string;
  /** The locales the article really is translated into (a title and a body). */
  translatedLocales?: string[];
}

/**
 * One path segment: lowercase words joined by hyphens. Mirrors
 * `server/constants/helpSlug.ts`, which the API enforces when an article is saved.
 */
export const HELP_ARTICLE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The address of an article, in a language: the default language lives at the bare path. */
export function helpCmsPath(slug: string, locale?: string): string {
  const prefix = locale && locale !== DEFAULT_LOCALE ? `/${locale}` : '';
  return `${prefix}/help/${slug}/`;
}

/** The topic an article belongs to, when its CMS category is one of the help centre's. */
export function helpCmsCategoryId(
  article: Pick<HelpCmsArticle, 'category'>,
): HelpCategoryId | null {
  const category = article.category;
  if (!category || typeof category === 'string') return null;
  return isHelpCategoryId(category.slug) ? category.slug : null;
}

/** Markdown as the words a reader sees: no fences, links, emphasis or heading marks. */
export function helpCmsPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[#>\-*+\d.\s]+/gm, ' ')
    .replace(/[*_`~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * What a result and a search snippet say about the article: its summary, or the
 * opening of its body when the summary was left empty. Never empty text for a
 * published article that has a body.
 */
export function helpCmsDescription(article: Pick<HelpCmsArticle, 'summary' | 'content'>): string {
  const summary = article.summary.trim();
  if (summary) return summary;
  const text = helpCmsPlainText(article.content ?? '');
  if (text.length <= 160) return text;
  const cut = text.slice(0, 157);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : 157)}…`;
}

export function helpCmsReadingMinutes(content: string): number {
  return Math.max(
    1,
    Math.ceil(helpCmsPlainText(content).split(/\s+/).filter(Boolean).length / 200),
  );
}

/** Whether `/<locale>/help/<slug>/` is written in that language (the default always is). */
export function isHelpCmsTranslated(
  article: Pick<HelpCmsArticle, 'translatedLocales'>,
  locale: string,
): boolean {
  return locale === DEFAULT_LOCALE || (article.translatedLocales ?? []).includes(locale);
}

/** The query that holds one CMS article, so the build's snapshot can seed it. */
export function helpArticleQueryKey(slug: string, locale: string) {
  return ['help-article', slug, locale] as const;
}
