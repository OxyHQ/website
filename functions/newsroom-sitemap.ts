import { buildNewsroomSitemapXml, type NewsroomSitemapPost } from '../scripts/newsroom-sitemap';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../src/lib/i18n/types';

/**
 * `sitemap-newsroom.xml` at the edge.
 *
 * The build cannot know a post published after it ran, and the edge already
 * renders such a post (`newsroom-document.ts`), so the sitemap that announces
 * Newsroom articles is written from the CMS when it is asked for. What it
 * lists is decided in `scripts/newsroom-sitemap.ts`; this file only fetches.
 *
 * It fails closed. A sitemap missing some articles because one page of the API
 * timed out reads to a crawler as "these were removed", so any failure is a 503
 * that is not cached, never a shorter file.
 */

/** Pages of the API to read before giving up: 500 posts each, far past the URL cap. */
const MAX_API_PAGES = 200;

/** How long one edge location keeps the file. An unpublished post leaves within it. */
const SITEMAP_TTL_SECONDS = 300;

const SITE_URL = 'https://oxy.so';

interface SitemapPage {
  entries: NewsroomSitemapPost[];
  next: string | null;
}

async function fetchJson<T>(url: URL): Promise<T> {
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${url.pathname} answered ${res.status}`);
  return (await res.json()) as T;
}

/** The locales with `/<code>/…` documents: translation-ready and not the default. */
async function fetchReadyLocales(apiBase: string): Promise<string[]> {
  const seed = await fetchJson<Array<{ code: string; translationReady?: boolean }>>(
    new URL(`${apiBase}/api/locales`),
  );
  if (!Array.isArray(seed)) throw new Error('/api/locales did not answer a list');
  return SUPPORTED_LOCALES.filter(
    (code) =>
      code !== DEFAULT_LOCALE &&
      seed.some((entry) => entry.code === code && entry.translationReady),
  );
}

/** Every published post, by following the API's cursor to its end. */
async function fetchPublishedPosts(apiBase: string): Promise<NewsroomSitemapPost[]> {
  const posts: NewsroomSitemapPost[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_API_PAGES; page += 1) {
    const url = new URL(`${apiBase}/api/newsroom-sitemap`);
    if (after) url.searchParams.set('after', after);
    const body: SitemapPage = await fetchJson<SitemapPage>(url);
    if (!Array.isArray(body.entries)) throw new Error('/api/newsroom-sitemap has no entries');
    posts.push(...body.entries);
    if (!body.next) return posts;
    after = body.next;
  }
  throw new Error(`/api/newsroom-sitemap has more than ${MAX_API_PAGES} pages`);
}

export async function newsroomSitemapXml(apiBase: string): Promise<string> {
  const [readyLocales, posts] = await Promise.all([
    fetchReadyLocales(apiBase),
    fetchPublishedPosts(apiBase),
  ]);
  return buildNewsroomSitemapXml(posts, { siteUrl: SITE_URL, readyLocales });
}

function xmlResponse(xml: string, cacheControl: string): Response {
  return new Response(xml, {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': cacheControl },
  });
}

/**
 * The response for a request to `/sitemap-newsroom.xml`, kept by one edge
 * location for `SITEMAP_TTL_SECONDS` so crawlers do not each read the database.
 */
export async function newsroomSitemapResponse(
  request: Request,
  apiBase: string,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = new Request(new URL(request.url).origin + new URL(request.url).pathname, {
    method: 'GET',
  });
  const hit = await cache?.match(key);
  if (hit) return xmlResponse(await hit.text(), 'public, max-age=0, must-revalidate');
  try {
    const xml = await newsroomSitemapXml(apiBase);
    if (cache) {
      waitUntil(cache.put(key, xmlResponse(xml, `public, s-maxage=${SITEMAP_TTL_SECONDS}`)));
    }
    return xmlResponse(xml, 'public, max-age=0, must-revalidate');
  } catch (err) {
    console.error('[newsroom-sitemap] not written:', err);
    return new Response('The Newsroom sitemap is unavailable.', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '300',
      },
    });
  }
}
