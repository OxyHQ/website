/**
 * Links that stay in the language of the page they sit on.
 *
 * A page under `/es/…` or `/ca/…` is a document of its own, and every link on
 * it used to point at the English URL: `/es/` → `/pricing/`, `/apps/`,
 * `/mention/`. A reader or a crawler that arrived in Spanish was sent back to
 * English on the first click, and the translated mirror had no internal links
 * of its own to be discovered through.
 *
 * `localizeHref` is the one authority, called by `Link`/`NavLink`
 * (`./navigation`) and by the few raw anchors the chrome renders. Which routes
 * have a translation is never decided here: it is `hasLocalizedVariants`, the
 * same function behind the hreflang set, the sitemap alternates and the locale
 * mirrors the prerender writes, so a link is localized exactly when the page it
 * names exists in that language.
 *
 * Pure and dependency-light on purpose: the prerender, the edge and the SPA all
 * import it.
 */
import { isDocumentPath } from './canonicalPath';
import { hasFaircoinTranslation } from './faircoin-locales';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './i18n/types';
import { hasLocalizedVariants } from './localizedRoute';

/** This site's own origin; fairco.in has its own language set and is not localized here. */
const OXY_ORIGIN = 'https://oxy.so';

/**
 * Mention's web app and the languages it is written in, each by its `?hl=`
 * spelling. A reader of `/es/` who follows a link to Mention lands on Mention
 * in Spanish; Mention answers every other language in English, so nothing is
 * added for them.
 */
const MENTION_ORIGIN_HOSTS: readonly string[] = ['mention.org', 'www.mention.org'];
const MENTION_LANGUAGES: readonly string[] = ['es', 'ca'];

/**
 * The non-default locale a URL path is served in, or null for the default one.
 * The address decides, never the reader's stored preference: the canonical URL
 * of a document follows the address (see `<SEO>`), and so must its links.
 */
export function localeOfPath(pathname: string): Locale | null {
  const first = pathname.split('/').find(Boolean);
  const locale = SUPPORTED_LOCALES.find((code) => code === first);
  return locale && locale !== DEFAULT_LOCALE ? locale : null;
}

/** True when the first segment of `pathname` is already a locale prefix. */
function hasLocalePrefix(pathname: string): boolean {
  const first = pathname.split('/').find(Boolean);
  return SUPPORTED_LOCALES.some((code) => code === first);
}

/**
 * An outbound `https://mention.org/…` link in the language of the page it sits
 * on: `?hl=es` or `?hl=ca`, added to whatever the URL already is. The path, any
 * query (`/compose?text=…`) and the fragment are kept as written, and a link
 * that already chose a language keeps its choice. Anything that is not a
 * Mention URL, and every locale Mention has no translation for, comes back
 * untouched. The one implementation behind every Mention link on the site:
 * `localizeHref` calls it for absolute targets, so routed links, the chrome,
 * Markdown prose and the hand-built anchors all agree.
 */
export function localizeMentionHref(href: string, locale: Locale | null): string {
  if (!locale || !MENTION_LANGUAGES.includes(locale)) return href;
  if (!/^https:\/\//i.test(href)) return href;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href;
  }
  if (!MENTION_ORIGIN_HOSTS.includes(url.hostname) || url.searchParams.has('hl')) return href;
  // Append instead of `searchParams.set`, which would re-encode the parameters
  // that were already there.
  const search = url.search ? `${url.search}&hl=${locale}` : `?hl=${locale}`;
  return `${url.origin}${url.pathname}${search}${url.hash}`;
}

/**
 * Routes with no document in any language: what a signed-in reader sees, and
 * the job pages, which are Mention's (their canonical is on mention.org). They
 * are never prerendered, so a prefix would only point at the SPA fallback.
 */
const DOCUMENTLESS_ROUTES: readonly RegExp[] = [
  /^\/admin(?:\/|$)/,
  /^\/dashboard$/,
  /^\/settings$/,
  /^\/u\//,
  /^\/referrals\/dashboard$/,
  /^\/company\/careers\/[^/]+$/,
  // The build mirrors a route only where its canonical path equals its URL, and
  // a store product's canonical carries the trailing slash: no `/es/store/p/…`.
  /^\/store\/p\//,
];

/**
 * Whether the route at `pathname` has a document in `locale`. FairCoin's apex
 * (fairco.in) has its own language set; everything else is the site's.
 */
function isTranslatedRoute(pathname: string, locale: Locale, faircoinApex: boolean): boolean {
  const bare = pathname.replace(/\/+$/, '') || '/';
  if (DOCUMENTLESS_ROUTES.some((pattern) => pattern.test(bare))) return false;
  return faircoinApex
    ? hasFaircoinTranslation(pathname, locale)
    : hasLocalizedVariants(pathname, locale);
}

/**
 * The root-relative `href` in the language of `locale`, when that translation
 * exists. Targets that are not documents of this site (other origins, hashes,
 * relative paths), that already carry a locale prefix, or that have no
 * translation come back untouched — English is the fallback, never a 404.
 *
 * `href` is expected to be in canonical form already (`canonicalTo`); the
 * prefix never changes the trailing slash.
 */
export function localizeHref(
  href: string,
  locale: Locale | null,
  options: { faircoinApex?: boolean } = {},
): string {
  if (!locale) return href;
  // Prose writes its own pages the long way (`https://oxy.so/apps/syra/`).
  if (href === OXY_ORIGIN || href.startsWith(`${OXY_ORIGIN}/`)) {
    return `${OXY_ORIGIN}${localizeHref(href.slice(OXY_ORIGIN.length) || '/', locale, options)}`;
  }
  if (!href.startsWith('/') || href.startsWith('//')) return localizeMentionHref(href, locale);
  const cut = href.search(/[?#]/);
  const pathname = cut === -1 ? href : href.slice(0, cut);
  const suffix = cut === -1 ? '' : href.slice(cut);
  // `/llms.txt` and the images are files, not pages: no translation to point at.
  if (hasLocalePrefix(pathname) || !isDocumentPath(pathname)) return href;
  if (!isTranslatedRoute(pathname, locale, options.faircoinApex === true)) return href;
  return `/${locale}${pathname === '/' ? '/' : pathname}${suffix}`;
}
