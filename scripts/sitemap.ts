/**
 * sitemap.xml, built from the exact route list the prerender emits.
 *
 * There is deliberately only one sitemap — an index over a child per section —
 * and it is generated at build time from `enumerateAllRoutes()`. A second, runtime-generated sitemap used to live
 * in the backend, which produced two problems:
 *
 *  1. `robots.txt` advertises `https://oxy.so/sitemap.xml`, but the backend runs
 *     on `website-api.oxy.so`, and the Pages SPA catch-all (`/*  /index.html`)
 *     answered that URL with the React shell — so crawlers were served HTML
 *     where XML was promised, and the sitemap was never actually read.
 *  2. It enumerated its own, much shorter route list (13 static entries), so it
 *     could advertise URLs the build had not prerendered, and omitted every
 *     help/academy/docs page the build had.
 *
 * Generating from the prerender's own list makes both impossible: a URL is in
 * the sitemap if and only if a document was written for it.
 *
 * The one exception is the Newsroom. Its articles are CMS data that changes
 * between deploys, and the edge already renders a post the build never saw, so a
 * sitemap frozen at build time listed every article published since as missing.
 * `sitemap-newsroom.xml` is therefore written per request from the CMS by
 * `functions/sitemap-newsroom.xml.ts` (`scripts/newsroom-sitemap.ts` decides its
 * content), and the build leaves the Newsroom out of `sitemap-pages.xml`.
 */

import { buildLocalizedSeoUrl } from '../src/lib/seoUrl';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { isNewsroomPreviewPath } from '../src/lib/newsroomPreview';

/** One canonical URL, as it will appear in the sitemap. */
export interface SitemapEntry {
  /** Absolute path on the site, e.g. `/pricing`. Bare (no locale prefix). */
  path: string;
  /** W3C date (`YYYY-MM-DD`). Omitted when the route has no known date. */
  lastmod?: string;
  changefreq: string;
  priority: number;
  /**
   * For a document whose translations are data (a Newsroom article): the only
   * locales it is translated into. A locale outside it has a URL that serves
   * the default-language text and names the default URL as its canonical, so it
   * is neither an alternate nor its own `<url>` here. Omitted for every route
   * whose translation `hasLocalizedVariants` decides.
   */
  translatedLocales?: readonly string[];
}

export interface SitemapOptions {
  siteUrl: string;
  defaultLocale: string;
  /** Translation-ready locales only — never advertise a locale with no pages. */
  localeCodes: readonly string[];
  /**
   * The app route behind a published path, for a host that serves a subtree at
   * its root: translations are recorded against the app route.
   */
  appRoute?: (path: string) => string;
  /**
   * Give each translation its own `<url>`, carrying the same alternates, in
   * addition to the default-language one.
   */
  listTranslations?: boolean;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * The child sitemaps `/sitemap.xml` indexes. The synced developer docs are
 * thousands of URLs that move on their own schedule, so they have their own.
 */
export const SITEMAP_CHILDREN = [
  {
    file: 'sitemap-pages.xml',
    includes: (path: string) => !isDocsPath(path) && !isNewsroomPath(path),
  },
  { file: 'sitemap-docs.xml', includes: isDocsPath },
] as const;

/**
 * The child the edge writes at request time, so the build never emits it and
 * its `<lastmod>` in the index cannot be known here: each URL inside carries its
 * own, and an index date frozen at build time would be the lie this child exists
 * to remove.
 */
export const LIVE_SITEMAP_CHILDREN = [
  { file: 'sitemap-newsroom.xml', includes: isNewsroomPath },
] as const;

function isDocsPath(path: string): boolean {
  return path.startsWith('/developers/docs/');
}

/** The Newsroom listing and every article under it. */
export function isNewsroomPath(path: string): boolean {
  return path === '/newsroom' || path.startsWith('/newsroom/');
}

/**
 * Each built child's `lastmod` is that of the newest URL inside it. The live
 * children are listed after them without one.
 */
export function buildSitemapIndexXml(
  children: readonly { file: string; entries: readonly SitemapEntry[] }[],
  siteUrl: string,
): string {
  const built = children.map(({ file, entries }) => {
    const newest = entries
      .map((entry) => entry.lastmod)
      .filter((lastmod): lastmod is string => Boolean(lastmod))
      .sort()
      .at(-1);
    const lastmod = newest ? `\n    <lastmod>${newest}</lastmod>` : '';
    return `  <sitemap>\n    <loc>${escapeXml(`${siteUrl}/${file}`)}</loc>${lastmod}\n  </sitemap>`;
  });
  const live = LIVE_SITEMAP_CHILDREN.map(
    ({ file }) => `  <sitemap>\n    <loc>${escapeXml(`${siteUrl}/${file}`)}</loc>\n  </sitemap>`,
  );
  const nodes = [...built, ...live];
  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${nodes.join('\n')}
</sitemapindex>
`;
}

/** W3C `YYYY-MM-DD`, or undefined for an unparseable input. */
export function toW3CDate(value: string | Date | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
}

/**
 * Absolute URL for a path in a locale. The default locale lives at the bare
 * path; every other locale lives under `/<code>`. Mirrors `buildLocalizedUrl`
 * in src/components/SEO.tsx, so the sitemap and the page's own canonical tag
 * always agree.
 */
function localizedUrl(path: string, locale: string, opts: SitemapOptions): string {
  return buildLocalizedSeoUrl(opts.siteUrl, path, locale, opts.defaultLocale);
}

/**
 * hreflang alternates as `xhtml:link` annotations on the canonical `<url>`,
 * rather than one `<url>` per locale — the form Google documents, and the one
 * that keeps the file from multiplying by locale count.
 */
function translatedCodes(
  path: string,
  opts: SitemapOptions,
  translatedLocales?: readonly string[],
): string[] {
  // An alternate for a mirror nobody writes would point at a URL that does not
  // exist. `hasLocalizedVariants` is the same authority the prerender and
  // `<SEO>` read, so the three cannot disagree.
  const route = opts.appRoute?.(path) ?? path;
  return opts.localeCodes.filter(
    (code) =>
      hasLocalizedVariants(route, code) &&
      (translatedLocales === undefined || translatedLocales.includes(code)),
  );
}

function buildAlternates(
  path: string,
  opts: SitemapOptions,
  translatedLocales?: readonly string[],
): string {
  const translated = translatedCodes(path, opts, translatedLocales);
  if (translated.length === 0) return '';
  const codes = [opts.defaultLocale, ...translated];
  const links = codes.map(
    (code) =>
      `\n    <xhtml:link rel="alternate" hreflang="${escapeXml(code)}" href="${escapeXml(localizedUrl(path, code, opts))}"/>`,
  );
  links.push(
    `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(localizedUrl(path, opts.defaultLocale, opts))}"/>`,
  );
  return links.join('');
}

function buildUrlNode(entry: SitemapEntry, locale: string, opts: SitemapOptions): string {
  const lastmod = entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : '';
  return `  <url>
    <loc>${escapeXml(localizedUrl(entry.path, locale, opts))}</loc>${lastmod}${buildAlternates(entry.path, opts, entry.translatedLocales)}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority.toFixed(1)}</priority>
  </url>`;
}

export function buildSitemapXml(entries: readonly SitemapEntry[], opts: SitemapOptions): string {
  // A preview address is an admin's view of a post that may be a draft. Whatever
  // builds the entries (the prerender's route list, or the CMS directly), it never
  // reaches a sitemap.
  const nodes = entries
    .filter((entry) => !isNewsroomPreviewPath(entry.path))
    .flatMap((entry) =>
      [
        opts.defaultLocale,
        ...(opts.listTranslations
          ? translatedCodes(entry.path, opts, entry.translatedLocales)
          : []),
      ].map((locale) => buildUrlNode(entry, locale, opts)),
    );
  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${nodes.join('\n')}
</urlset>
`;
}

/**
 * How often a route changes and how much it matters, derived from its path.
 *
 * Deriving beats a hand-maintained table: the route list comes from the
 * prerender, so a table would need an entry added every time a page is, and a
 * missing entry is invisible until someone reads the XML. Prefixes are ordered
 * most-specific-first.
 */
const ROUTE_WEIGHTS: ReadonlyArray<{ prefix: string; changefreq: string; priority: number }> = [
  // One public model page. The catalogue moves when the control plane
  // publishes, which is more often than a marketing page and less often than
  // the newsroom; depth alone would rate it as an obscure third-level page.
  { prefix: '/ai/models/', changefreq: 'weekly', priority: 0.6 },
  { prefix: '/newsroom/', changefreq: 'monthly', priority: 0.7 },
  // One feature request. It changes whenever someone votes or a maintainer
  // moves it, and depth alone would rate it as an obscure fourth-level page.
  { prefix: '/features/', changefreq: 'weekly', priority: 0.5 },
  { prefix: '/company/careers/', changefreq: 'monthly', priority: 0.6 },
  { prefix: '/academy/', changefreq: 'monthly', priority: 0.6 },
  { prefix: '/help/', changefreq: 'monthly', priority: 0.5 },
  { prefix: '/developers/docs/', changefreq: 'monthly', priority: 0.5 },
  { prefix: '/newsroom', changefreq: 'daily', priority: 0.8 },
  { prefix: '/changelog', changefreq: 'weekly', priority: 0.7 },
  { prefix: '/company/careers', changefreq: 'weekly', priority: 0.7 },
  { prefix: '/company/news', changefreq: 'weekly', priority: 0.7 },
  { prefix: '/developers/docs', changefreq: 'monthly', priority: 0.7 },
  { prefix: '/ai/models', changefreq: 'daily', priority: 0.9 },
  { prefix: '/ai/pricing', changefreq: 'weekly', priority: 0.9 },
  { prefix: '/ai/inference', changefreq: 'monthly', priority: 0.9 },
  { prefix: '/ai', changefreq: 'weekly', priority: 0.9 },
  { prefix: '/pricing', changefreq: 'monthly', priority: 0.9 },
  { prefix: '/store', changefreq: 'monthly', priority: 0.8 },
  { prefix: '/one', changefreq: 'monthly', priority: 0.9 },
];

export function classifyRoute(path: string): { changefreq: string; priority: number } {
  if (path === '/') return { changefreq: 'weekly', priority: 1.0 };
  for (const weight of ROUTE_WEIGHTS) {
    if (path === weight.prefix || path.startsWith(weight.prefix)) {
      return { changefreq: weight.changefreq, priority: weight.priority };
    }
  }
  // Everything else is a top-level marketing page (/os, /partners, /help, …).
  // Depth is a good enough proxy for importance once the named cases are out.
  const depth = path.split('/').filter(Boolean).length;
  return { changefreq: 'monthly', priority: depth <= 1 ? 0.8 : 0.6 };
}
