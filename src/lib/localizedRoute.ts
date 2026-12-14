import { hasLegalTranslation, LEGAL_TRANSLATION_LOCALES } from './transparency';
import { DEFAULT_LOCALE } from './i18n/types';
import { hasFaircoinTranslation } from './faircoin-locales';

/**
 * Which routes exist in a locale other than the default — the single authority
 * shared by `<SEO>` (hreflang), `scripts/sitemap.ts` (`xhtml:link` alternates)
 * and `scripts/prerender.ts` (which `/<code>/…` documents get written).
 *
 * The site's chrome and its marketing copy come from `src/lib/i18n/locales/`,
 * so those pages really are translated. The synced developer documentation does
 * not: `src/content/_synced/**` is generated upstream from each package's own
 * English source, and `/es/developers/docs/bloom/1.0.0/use-theme/` served a
 * byte-identical copy of the English page under a Spanish URL.
 *
 * That is 2,087 of the site's 2,217 routes. Mirrored across the two
 * translation-ready locales it published ~4,200 duplicate URLs, advertised them
 * as translations via hreflang, and spent the crawl budget that the pages we do
 * want indexed were waiting for — Search Console filed 1,171 URLs as
 * "Discovered – currently not indexed".
 *
 * A prefix listed here is not "untranslatable", it is "not translated yet". The
 * day the docs sync gains localized sources, drop the prefix and the locale
 * mirrors, hreflang annotations and sitemap alternates all come back together,
 * because all three read this function.
 */
export const UNTRANSLATED_PREFIXES: readonly string[] = [
  // Peable's new product pages have English copy until translations are ready.
  '/peable',
  '/payments',
  '/developers/docs',
  // English copy only, except the legal documents with translated sources
  // (`TRANSLATED_LEGAL_SLUGS`). Add translated sources before advertising locale
  // mirrors or reciprocal hreflang for anything else here.
  '/transparency',
  // Courses and lessons are English MDX with no `.es.mdx`/`.ca.mdx` siblings;
  // the chrome is translated, the teaching is not. Drop this once lessons are.
  '/academy',
  // Horizon's life-area map has English editorial copy until translations are ready.
  '/horizon',
];

/**
 * True when `path` (a bare, default-locale route path) has a real translation
 * and may therefore be mirrored, advertised in hreflang and given sitemap
 * alternates. Pass `locale` to ask about one mirror: a legal document is
 * translated into some locales, not into every one the site routes.
 */
export function hasLocalizedVariants(path: string, locale?: string): boolean {
  const normalized = path.replace(/\/+$/, '') || '/';
  if (/^\/faircoin(?=\/|$)/.test(normalized)) return hasFaircoinTranslation(normalized, locale);
  const legalSlug = /^\/transparency\/legal\/([^/]+)$/.exec(normalized)?.[1];
  if (legalSlug && hasLegalTranslation(legalSlug, LEGAL_TRANSLATION_LOCALES[0]!)) {
    return (
      locale === undefined || locale === DEFAULT_LOCALE || hasLegalTranslation(legalSlug, locale)
    );
  }
  return !UNTRANSLATED_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}
