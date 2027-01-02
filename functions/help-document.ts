import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import type { HelpCmsArticle } from '../src/lib/helpCms';
import { HELP_ARTICLE_SLUG, helpCmsPath } from '../src/lib/helpCms';
import type { SeoData } from '../src/lib/seo';
import type { SEOLocaleSeed } from '../src/ssr/renderSeo';
import { loadNewsroomEdgeRenderer } from './newsroom-edge';
import { asRenderedDocument, mirroredLocale, withRenderedPostCache } from './newsroom-document';
import type { HelpPathMatch } from './help-status';

/**
 * CMS help articles at the edge.
 *
 * The build prerenders every article the CMS had at deploy time. One published
 * or edited since then has no document, so the middleware asks the API what the
 * address is: a published article is rendered here, with the build's own
 * document builder (`scripts/help-document.ts`, bundled as `dist-edge/`); a
 * draft or an unknown slug is the 404 it already is. A backend failure is never
 * a 404: an address that is really an article must not be de-indexed by an
 * outage, so it answers 503 and the next request asks again.
 */

/**
 * The article as the API serves it, `'missing'` when the API answers that none is
 * published at that slug, or null when it could not say.
 */
export async function fetchHelpArticle(
  apiBase: string,
  slug: string,
  locale?: string,
): Promise<HelpCmsArticle | 'missing' | null> {
  try {
    const url = new URL(`${apiBase}/api/help/${encodeURIComponent(slug)}`);
    if (locale) url.searchParams.set('locale', locale);
    const res = await fetch(url.toString(), {
      cf: { cacheTtl: 60, cacheEverything: true },
    } as RequestInit);
    if (res.status === 404) return 'missing';
    if (!res.ok) return null;
    const article = (await res.json()) as Partial<HelpCmsArticle> | null;
    return article &&
      typeof article.slug === 'string' &&
      HELP_ARTICLE_SLUG.test(article.slug) &&
      typeof article.title === 'string' &&
      typeof article.content === 'string' &&
      article.status !== 'draft'
      ? (article as HelpCmsArticle)
      : null;
  } catch (err) {
    console.error('[help-document] article fetch failed:', err);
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
    console.error('[help-document] fetch failed:', url.pathname, err);
    return null;
  }
}

export type HelpDocumentOutcome =
  | { kind: 'document'; html: string }
  /** The language has no translation of the article: its address is the default language's. */
  | { kind: 'redirect'; to: string }
  /** The API answered, and there is no page at this address in this language. */
  | { kind: 'missing' }
  | { kind: 'unavailable' };

/**
 * What to serve for a CMS help article address the build has no document for.
 * `appShell` is the `/app-shell` document the middleware already holds.
 */
export async function helpArticleOutcome(
  apiBase: string,
  match: HelpPathMatch,
  appShell: string,
): Promise<HelpDocumentOutcome> {
  // A language the site does not know has no such page whatever the article is.
  if (match.locale && !SUPPORTED_LOCALES.some((code) => code === match.locale)) {
    return { kind: 'missing' };
  }
  const article = await fetchHelpArticle(apiBase, match.slug, match.locale);
  if (article === 'missing') return { kind: 'missing' };
  if (article === null) return { kind: 'unavailable' };
  try {
    const [localeSeed, seoData] = await Promise.all([
      fetchJson<SEOLocaleSeed[]>(new URL(`${apiBase}/api/locales`)),
      fetchJson<SeoData>(
        new URL(`${apiBase}/api/seo?brand=oxy&path=${encodeURIComponent(`/help/${article.slug}`)}`),
      ),
    ]);
    // The hreflang set is read from `/api/locales`, and without it the head
    // would claim no translations.
    if (!Array.isArray(localeSeed)) return { kind: 'unavailable' };
    const locale = mirroredLocale(match.locale, localeSeed);
    if (locale === null) return { kind: 'missing' };
    if (locale !== undefined && !(article.translatedLocales ?? []).includes(locale)) {
      return { kind: 'redirect', to: helpCmsPath(article.slug, DEFAULT_LOCALE) };
    }
    const renderer = await loadNewsroomEdgeRenderer();
    const html = await renderer.renderHelpArticlePage({
      appShell,
      article,
      locale,
      localeSeed,
      seoData,
    });
    return { kind: 'document', html };
  } catch (err) {
    console.error('[help-document] render failed:', err);
    return { kind: 'unavailable' };
  }
}

export { asRenderedDocument, withRenderedPostCache };
