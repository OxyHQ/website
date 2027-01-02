/**
 * Where the documents of the support knowledge feed live on oxy.so, and which of
 * those addresses the site really serves. Kept apart from the service so a test
 * can read them without a database; `scripts/support-knowledge-urls.test.ts`
 * pins every table here to the site's own routes (`src/App.tsx`), its locale
 * authority (`src/lib/localizedRoute.ts`) and its catalogues, because the server
 * cannot import `src/`.
 *
 * The rule the feed keeps: a document's `url` is a page that exists and renders
 * that document, in the language the document is in. A page the site does not
 * have is not a document; a locale the site does not serve a page in is English.
 */

/** CMS `pages` rows that are public pages, by slug. Any other slug is not a page a visitor can open. */
export const PAGE_PATHS: Readonly<Record<string, string>> = {
  home: '/',
  newsroom: '/newsroom/',
  partners: '/partners/',
  referrals: '/referrals/',
  sustain: '/sustain/',
  ai: '/ai/',
};

/** A `pages` row whose slug starts with this is a legal document (`/transparency/legal/<rest>/`). */
export const LEGAL_PREFIX = 'legal-';

/**
 * The legal documents the site serves at `/transparency/legal/<slug>/`
 * (`LEGAL_DOCUMENTS` in `src/lib/transparency.ts`). The CMS can hold a `legal-`
 * row the site has no page for (the retired per-product terms, a draft of a new
 * document): `LegalPage` answers those with "not found", so they are not served.
 */
export const LEGAL_SLUGS: readonly string[] = [
  'privacy',
  'health-privacy',
  'cookies',
  'terms',
  'dpa',
  'aup',
  'security',
  'accessibility',
  'llms',
  'crowdsource-terms',
  'crowdsource-privacy',
  'crowdsource-api',
  'crowdsource-integrators',
  'crowdsource-catalog',
  'crowdsource-council',
  'ethos-thresholds',
];

/**
 * `src/content/company/<slug>.mdx` and the page each is served at
 * (`TRANSPARENCY_DOCUMENTS` in `src/lib/transparency.ts`). Any other file in
 * that folder (`mission.mdx`) has no page.
 */
export const COMPANY_DOCUMENT_PATHS: Readonly<Record<string, string>> = {
  manifesto: '/transparency/manifesto/',
  charter: '/transparency/charter/',
  influence: '/transparency/influence/',
  business: '/transparency/business/',
  transparency: '/transparency/approach/',
};

/** Products whose page was folded into a product page of their own (`src/data/consolidatedApps.ts`). */
export const CONSOLIDATED_PRODUCT_PATHS: Readonly<Record<string, string>> = {
  mention: '/mention/',
};

/**
 * The retired assistants (`src/lib/retired-routes.ts`): their rows stay in the
 * catalogue, but every address they had on oxy.so redirects to gemies.ai.
 */
export const RETIRED_PRODUCT_IDS: readonly string[] = ['alia', 'codea', 'codex-extension'];

/**
 * The pages a product has of its own on oxy.so, where a catalogue row's
 * `landingUrl` or `href` may point (routes of `src/App.tsx`). A row pointing
 * anywhere else (a path the site has no route for) is introduced on its
 * `/apps/<id>/` page instead.
 */
export const PRODUCT_PAGE_PATHS: readonly string[] = [
  '/mention/',
  '/inbox/',
  '/astro/',
  '/peable/',
  '/homiio/',
  '/mercaria/',
  '/faircoin/',
  '/faircoin/wallet/',
  '/tnp/',
  '/horizon/',
];

/** A catalogue id is one path segment; anything else cannot be the `:name` of `/apps/:name`. */
export const PRODUCT_ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._~-]*$/;

/**
 * A newsroom slug is one path segment too (`/newsroom/:slug`); a slug with a
 * slash or a space is not an address the router resolves to the post.
 */
export const SLUG_SEGMENT = PRODUCT_ID_SEGMENT;

/* ─── Which languages a page is served in ─── */

/**
 * Routes with no translated source (`UNTRANSLATED_PREFIXES` in
 * `src/lib/localizedRoute.ts`): a `/<code>/…` address for one redirects to the
 * English page, it is not the page in another language.
 */
export const UNTRANSLATED_PREFIXES: readonly string[] = [
  '/peable',
  '/payments',
  '/developers/docs',
  '/transparency',
  '/academy',
  '/horizon',
];

/** The languages of the translated legal documents (`LEGAL_TRANSLATION_LOCALES`). */
export const LEGAL_TRANSLATION_LOCALES: readonly string[] = ['es', 'ca'];

/** The legal documents with a translated copy (`TRANSLATED_LEGAL_SLUGS`). */
export const TRANSLATED_LEGAL_SLUGS: readonly string[] = [
  'terms',
  'privacy',
  'health-privacy',
  'crowdsource-terms',
  'crowdsource-privacy',
  'crowdsource-api',
  'crowdsource-integrators',
  'crowdsource-catalog',
  'crowdsource-council',
  'ethos-thresholds',
];

/** FairCoin's pages are written in their own languages (`src/lib/faircoin-locales.ts`). */
export const FAIRCOIN_TRANSLATION_LOCALES: readonly string[] = ['es', 'ca'];
/** FairCoin pages with copy in each of them, as paths under `/faircoin`. */
export const FAIRCOIN_TRANSLATED_PAGES: readonly string[] = [
  '/',
  '/wallet',
  '/buy',
  '/bridge',
  '/bridge/deposit',
  '/participate',
  '/pilot',
];

const DEFAULT_LOCALE = 'en';

/**
 * True when `path` (a bare, default-locale route path) has a real translation
 * in `locale`: the same answer as `hasLocalizedVariants` in
 * `src/lib/localizedRoute.ts`, which the prerender, the sitemap and `<SEO>` read.
 */
export function isTranslatedRoute(path: string, locale: string): boolean {
  if (locale === DEFAULT_LOCALE) return true;
  const normalized = path.replace(/\/+$/, '') || '/';
  if (/^\/faircoin(?=\/|$)/.test(normalized)) {
    const apex = normalized.replace(/^\/faircoin(?=\/|$)/, '') || '/';
    return (
      FAIRCOIN_TRANSLATED_PAGES.includes(apex) && FAIRCOIN_TRANSLATION_LOCALES.includes(locale)
    );
  }
  const legalSlug = /^\/transparency\/legal\/([^/]+)$/.exec(normalized)?.[1];
  if (legalSlug && TRANSLATED_LEGAL_SLUGS.includes(legalSlug)) {
    return LEGAL_TRANSLATION_LOCALES.includes(locale);
  }
  return !UNTRANSLATED_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

/**
 * Whether the site serves `path` in `locale` at `/<locale>/…`: the locale has
 * pages (`translationReady`: the build mirrors only those, and the edge 301s
 * every other prefix onto the English page) and the page has a translation.
 */
export type ServedIn = (path: string, locale: string) => boolean;

/** The locales that have pages, as the build mirrors them (`getEnabledLocalesWithReadiness`). */
export function servedIn(readyLocales: ReadonlySet<string>): ServedIn {
  return (path, locale) =>
    locale === DEFAULT_LOCALE || (readyLocales.has(locale) && isTranslatedRoute(path, locale));
}

/** For a caller with no locale list: every locale that has a translation is served. */
export const servedWhereTranslated: ServedIn = (path, locale) => isTranslatedRoute(path, locale);
