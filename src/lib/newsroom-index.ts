import type { NewsroomPostSummary } from '../data/newsroom';

export const INITIAL_NEWSROOM_ARTICLE_COUNT = 10;
export type NewsroomSort = 'newest' | 'oldest';

export function orderNewsroomSummaries(
  posts: NewsroomPostSummary[],
  sort: NewsroomSort = 'newest',
): NewsroomPostSummary[] {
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
