import type { NewsroomApiPost } from '../scripts/newsroom-prerender';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from '../src/lib/i18n/types';
import type { SeoData } from '../src/lib/seo';
import type { SEOLocaleSeed } from '../src/ssr/renderSeo';
import { loadNewsroomEdgeRenderer } from './newsroom-edge';
import type { NewsroomPathMatch } from './newsroom-status';

/**
 * Newsroom documents at the edge.
 *
 * The build prerenders every post the CMS had at deploy time. A post published
 * or edited since then has no document, so the middleware renders it here: the
 * API says whether it exists, and the build's own document builder
 * (`scripts/newsroom-document.ts`, bundled as `dist-edge/`) turns it into the
 * document the build would have written. Any failure leaves the app shell in
 * place, never a broken page.
 */

/** How long one edge location keeps a rendered post before asking the API again. */
const RENDERED_POST_TTL_SECONDS = 60;

/**
 * A post as the API serves it, `'missing'` when the API answers that no such
 * post is published, or null when it could not say. A backend failure must
 * stay distinguishable from a 404: only the second may become a 404 page.
 */
export async function fetchNewsroomPost(
  apiBase: string,
  slug: string,
  locale?: string,
): Promise<NewsroomApiPost | 'missing' | null> {
  try {
    const url = new URL(`${apiBase}/api/newsroom/${encodeURIComponent(slug)}`);
    if (locale) url.searchParams.set('locale', locale);
    const res = await fetch(url.toString(), {
      cf: { cacheTtl: 60, cacheEverything: true },
    } as RequestInit);
    if (res.status === 404) return 'missing';
    if (!res.ok) return null;
    const post = (await res.json()) as Partial<NewsroomApiPost> | null;
    return post && typeof post.slug === 'string' && typeof post.title === 'string'
      ? (post as NewsroomApiPost)
      : null;
  } catch (err) {
    console.error('[newsroom-document] post fetch failed:', err);
    return null;
  }
}

async function fetchJson<T>(url: URL): Promise<T | null> {
  try {
    const res = await fetch(url.toString(), {
      cf: { cacheTtl: 300, cacheEverything: true },
    } as RequestInit);
    return res.ok ? ((await res.json()) as T) : null;
  } catch (err) {
    console.error('[newsroom-document] fetch failed:', url.pathname, err);
    return null;
  }
}

/** Whether `/<code>/newsroom/…` is a document the build would have mirrored. */
export function mirroredLocale(
  code: string | undefined,
  locales: SEOLocaleSeed[],
): Locale | undefined | null {
  if (code === undefined) return undefined;
  const supported = SUPPORTED_LOCALES.find((candidate) => candidate === code);
  if (!supported || supported === DEFAULT_LOCALE) return null;
  return locales.some((entry) => entry.code === supported && entry.translationReady === true)
    ? supported
    : null;
}

/**
 * The prerendered document for a post the build has none of, or null when it
 * cannot be rendered (an unmirrored locale, a backend failure, a renderer that
 * threw). `appShell` is the `/app-shell` document the middleware already holds.
 */
export async function renderNewsroomPostDocument(
  apiBase: string,
  match: NewsroomPathMatch,
  post: NewsroomApiPost,
  appShell: string,
): Promise<string | null> {
  try {
    const [localeSeed, seoData] = await Promise.all([
      fetchJson<SEOLocaleSeed[]>(new URL(`${apiBase}/api/locales`)),
      fetchJson<SeoData>(
        new URL(
          `${apiBase}/api/seo?brand=oxy&path=${encodeURIComponent(`/newsroom/${post.slug}`)}`,
        ),
      ),
    ]);
    // The hreflang set is read from `/api/locales`, and without it the head
    // would claim no translations: better the shell than a wrong document.
    if (!Array.isArray(localeSeed)) return null;
    const locale = mirroredLocale(match.locale, localeSeed);
    if (locale === null) return null;
    const renderer = await loadNewsroomEdgeRenderer();
    return await renderer.renderNewsroomPostPage({
      appShell,
      post,
      locale,
      localeSeed,
      seoData,
    });
  } catch (err) {
    console.error('[newsroom-document] render failed:', err);
    return null;
  }
}

const DOCUMENT_CACHE_CONTROL = 'public, max-age=0, must-revalidate';

/**
 * `shell` with `html` as its body: the same status and headers, so the CSP and
 * the other `_headers` rules of the shell apply to the document, minus the
 * validators that described the shell's own bytes.
 */
export function asRenderedDocument(shell: Response, html: string): Response {
  const headers = new Headers(shell.headers);
  for (const stale of [
    'content-length',
    'content-encoding',
    'content-md5',
    'etag',
    'last-modified',
  ]) {
    headers.delete(stale);
  }
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', DOCUMENT_CACHE_CONTROL);
  return new Response(html, { status: 200, statusText: 'OK', headers });
}

/**
 * One edge location's copy of a rendered post. A burst of link previews for a
 * new post would otherwise render it once each.
 */
export async function withRenderedPostCache(
  request: Request,
  waitUntil: (promise: Promise<unknown>) => void,
  render: () => Promise<Response | null>,
): Promise<Response | null> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = new Request(request.url, { method: 'GET' });
  const hit = await cache?.match(key);
  if (hit) {
    const cached = new Response(hit.body, hit);
    cached.headers.set('Cache-Control', DOCUMENT_CACHE_CONTROL);
    return cached;
  }
  const response = await render();
  if (response && cache) {
    const stored = new Response(response.clone().body, response);
    stored.headers.set('Cache-Control', `public, s-maxage=${RENDERED_POST_TTL_SECONDS}`);
    waitUntil(cache.put(key, stored));
  }
  return response;
}
