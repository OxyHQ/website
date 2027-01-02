import type { QueryClient } from '@tanstack/react-query';
import type { NewsroomPost } from '../data/newsroom';
import type { Locale } from '../lib/i18n';
import { apiFetch, errorStatus } from './client';

const NEWSROOM_REQUEST_TIMEOUT_MS = 8_000;

export interface NewsroomListParams {
  category?: string;
  tag?: string;
  featured?: boolean;
  limit?: number;
  page?: number;
  author?: string;
  search?: string;
  /** Admin-only on the server; everyone else always receives published posts. */
  status?: 'draft' | 'published' | 'all';
}

export function newsroomPostsQueryKey(params: NewsroomListParams | undefined, locale: Locale) {
  return ['newsroom', params, locale] as const;
}

export function newsroomPostQueryKey(slug: string, locale: Locale) {
  return ['newsroom', slug, locale] as const;
}

/** Its own key, so a draft never lands in (or is read from) the public post's cache entry. */
export function newsroomPreviewQueryKey(slug: string, locale: Locale) {
  return ['newsroom-preview', slug, locale] as const;
}

export function newsroomRequestSignal(parent: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(NEWSROOM_REQUEST_TIMEOUT_MS);
  return AbortSignal.any([parent, timeout]);
}

export async function fetchNewsroomPost(
  slug: string,
  locale: Locale,
  signal: AbortSignal,
): Promise<NewsroomPost> {
  if (import.meta.env.DEV && slug === 'article-components-showcase-preview') {
    const { articleComponentsShowcasePost } = await import(
      '../content/newsroom-previews/article-components-showcase'
    );
    return articleComponentsShowcasePost;
  }

  return apiFetch<NewsroomPost>(`/newsroom/${encodeURIComponent(slug)}`, {
    locale,
    signal: newsroomRequestSignal(signal),
  });
}

/**
 * A post in any status, for the admin-only preview. The server returns a
 * non-published post to a signed-in site admin who asks with `preview=true`, and
 * answers everyone else with the same 404 as a post that does not exist.
 * `cache: 'no-store'` keeps the browser's HTTP cache out of it as well: the
 * response is `private, no-store` already, and a draft must not outlive the
 * request in any layer.
 */
export async function fetchNewsroomPostPreview(
  slug: string,
  locale: Locale,
  signal: AbortSignal,
): Promise<NewsroomPost> {
  return apiFetch<NewsroomPost>(`/newsroom/${encodeURIComponent(slug)}?preview=true`, {
    locale,
    cache: 'no-store',
    signal: newsroomRequestSignal(signal),
  });
}

/** Retry one transient failure; never retry a deterministic client response. */
export function shouldRetryNewsroomRequest(failureCount: number, error: Error): boolean {
  if (failureCount >= 1) return false;
  const status = errorStatus(error);
  return status === undefined || status === 408 || status === 429 || status >= 500;
}

export function prefetchNewsroomPost(
  client: QueryClient,
  slug: string,
  locale: Locale,
): Promise<void> {
  return client.prefetchQuery({
    queryKey: newsroomPostQueryKey(slug, locale),
    queryFn: ({ signal }) => fetchNewsroomPost(slug, locale, signal),
    staleTime: 5 * 60_000,
    retry: shouldRetryNewsroomRequest,
  });
}
