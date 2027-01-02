/**
 * The admin-only preview of a Newsroom post that is not public yet.
 *
 * `/newsroom/preview/<slug>/` renders a post, whatever its status, with the same
 * article component the published page uses. Nothing about it is public:
 *
 * - The document is the SPA shell (`isSpaFallbackPath`). It carries no post
 *   content, so no CDN can cache a draft from it, and it is never prerendered,
 *   listed in a sitemap or a feed, or rendered at the edge
 *   (`matchNewsroomPostPath` does not match it).
 * - The post itself is fetched with the visitor's own session, as
 *   `GET /api/newsroom/<slug>?preview=true`, which the API answers for a site
 *   admin only, `private, no-store`. Anyone else gets the 404 of a post that does
 *   not exist, and the page never makes the request for them.
 * - The page says `noindex` and `robots.txt` disallows the path.
 */

/** The path prefix of every preview document, before the slug. */
export const NEWSROOM_PREVIEW_PREFIX = '/newsroom/preview/';

/** Where a post's preview lives, with the trailing slash every document URL carries. */
export function newsroomPreviewPath(slug: string): string {
  return `${NEWSROOM_PREVIEW_PREFIX}${encodeURIComponent(slug)}/`;
}

/** True for `/newsroom/preview/<slug>`, in any language, with or without the slash. */
export function isNewsroomPreviewPath(pathname: string): boolean {
  return /^(?:\/[a-z]{2})?\/newsroom\/preview\/[^/]+\/?$/i.test(pathname);
}

export type NewsroomPreviewGate = 'checking' | 'allowed' | 'denied';

/**
 * What the preview page may do, from the server's answer to "am I an admin?".
 * Only a confirmed admin is `allowed`: a pending check is `checking` (nothing
 * shown, nothing requested) and every other outcome, a failed check included, is
 * `denied`, which reads as the site's ordinary "Post not found".
 */
export function newsroomPreviewGate(access: {
  isPending: boolean;
  isError: boolean;
  isAdmin: boolean;
}): NewsroomPreviewGate {
  if (access.isPending) return 'checking';
  if (access.isError) return 'denied';
  return access.isAdmin ? 'allowed' : 'denied';
}
