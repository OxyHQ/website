import {
  newsroomExternalItems,
  type NewsroomExternalEntry,
  type NewsroomIndexEntry,
  type NewsroomPostSummary,
} from '../data/newsroom';
import { DEFAULT_LOCALE, type Locale } from './i18n/types';

export const INITIAL_NEWSROOM_ARTICLE_COUNT = 10;
export type NewsroomSort = 'newest' | 'oldest';

export function isExternalEntry(entry: NewsroomIndexEntry): entry is NewsroomExternalEntry {
  return 'outlet' in entry;
}

/** The newsroom list in one language: the CMS posts and the external items. */
export function newsroomIndexEntries(
  posts: NewsroomPostSummary[],
  locale: Locale,
): NewsroomIndexEntry[] {
  const external = newsroomExternalItems.map(({ locales, ...item }): NewsroomExternalEntry => {
    const translated = locales[locale];
    return {
      ...item,
      ...(translated ?? locales.en),
      lang: translated ? locale : DEFAULT_LOCALE,
      featured: false,
      categories: [],
    };
  });
  return [...posts, ...external];
}

export function orderNewsroomSummaries<T extends { publishedAt: string; featured: boolean }>(
  posts: T[],
  sort: NewsroomSort = 'newest',
): T[] {
  const ordered = [...posts].sort((left, right) => {
    const leftDate = new Date(left.publishedAt).getTime();
    const rightDate = new Date(right.publishedAt).getTime();
    return sort === 'newest' ? rightDate - leftDate : leftDate - rightDate;
  });

  // The editorial flag leads the newest feed, while oldest stays chronological.
  const index = sort === 'newest' ? ordered.findIndex((post) => post.featured) : -1;
  const featured = ordered[index];
  if (index > 0 && featured) {
    ordered.splice(index, 1);
    ordered.unshift(featured);
  }
  return ordered;
}
