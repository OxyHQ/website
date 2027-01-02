import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { buildCoreDocs } from '../server/data/supportKnowledgeCore';
import { CORE_DOCS } from '../server/data/supportKnowledgeCoreSpec';
import { CORE_PRODUCTS } from '../server/data/supportKnowledgeCore.generated';
import {
  COMPANY_DOCUMENT_PATHS,
  CONSOLIDATED_PRODUCT_PATHS,
  FAIRCOIN_TRANSLATED_PAGES,
  FAIRCOIN_TRANSLATION_LOCALES,
  isTranslatedRoute,
  LEGAL_PREFIX,
  LEGAL_SLUGS,
  LEGAL_TRANSLATION_LOCALES,
  PAGE_PATHS,
  PRODUCT_PAGE_PATHS,
  RETIRED_PRODUCT_IDS,
  servedIn,
  TRANSLATED_LEGAL_SLUGS,
  UNTRANSLATED_PREFIXES,
} from '../server/data/supportKnowledgePaths';
import { KNOWLEDGE_LOCALES } from '../server/services/supportKnowledgeText';
import { CONSOLIDATED_APP_PATHS } from '../src/data/consolidatedApps';
import {
  FAIRCOIN_TRANSLATED_PAGES as SITE_FAIRCOIN_PAGES,
  FAIRCOIN_TRANSLATION_LOCALES as SITE_FAIRCOIN_LOCALES,
} from '../src/lib/faircoin-locales';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import {
  hasLocalizedVariants,
  UNTRANSLATED_PREFIXES as SITE_UNTRANSLATED,
} from '../src/lib/localizedRoute';
import { RETIRED_ASSISTANT_PRODUCT_IDS } from '../src/lib/retired-routes';
import {
  hasLegalTranslation,
  LEGAL_DOCUMENTS,
  LEGAL_TRANSLATION_LOCALES as SITE_LEGAL_LOCALES,
  TRANSLATED_LEGAL_SLUGS as SITE_TRANSLATED_LEGAL,
  TRANSPARENCY_DOCUMENTS,
} from '../src/lib/transparency';
import { buildSitemapXml, type SitemapEntry } from './sitemap';

/* The support knowledge feed must never point at a page the site does not serve
   (`docs/SUPPORT-KNOWLEDGE.md`). The server cannot import `src/`, so it keeps
   its own tables of where things live and which languages a page is served in;
   this pins every one of them to the site: the route table of `src/App.tsx`,
   the locale authority the prerender, the sitemap and `<SEO>` share
   (`hasLocalizedVariants`), the legal and transparency catalogues, and the
   sitemap generator itself. The rows the feed reads (newsroom posts, products,
   legal rows) are checked against the live tables by
   `server/services/supportKnowledge.test.ts`. */

const ROOT = path.resolve(import.meta.dir, '..');

/**
 * The `<Route path>` table oxy.so mounts (`PublicRoutes` in `src/App.tsx`, the
 * one both the browser and the prerender render): fairco.in's own table, which
 * mounts `/wallet` at its root, is left out, and so is a route whose element is
 * a `<Navigate>`, which is a redirect and not a page.
 */
function appRoutes(): { pages: Set<string>; patterns: Set<string> } {
  const source = readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
  const start = source.indexOf('<Route index element={<HomePage />} />');
  const end = source.indexOf('function AppProviders');
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const pages = new Set<string>(['/']);
  const patterns = new Set<string>(['/']);
  for (const [, route, redirect] of source
    .slice(start, end)
    .matchAll(/<Route\s+path="([^"]+)"\s+element=\{\s*(<Navigate)?/g)) {
    if (!route || redirect) continue;
    patterns.add(`/${route}`);
    if (!/[:*]/.test(route)) pages.add(`/${route}`);
  }
  return { pages, patterns };
}

const routes = appRoutes();

/** A route of oxy.so that renders a page of its own. */
function isPageRoute(bare: string): boolean {
  return routes.pages.has(bare);
}

const bare = (value: string): string => (value === '/' ? '/' : value.replace(/\/+$/, ''));

/** Every path of the site the feed can point at without reading a table row. */
function staticPaths(): string[] {
  return [
    ...Object.values(PAGE_PATHS),
    ...Object.values(COMPANY_DOCUMENT_PATHS),
    ...Object.values(CONSOLIDATED_PRODUCT_PATHS),
    ...PRODUCT_PAGE_PATHS,
    ...CORE_DOCS.map((doc) => doc.path),
    ...CORE_PRODUCTS.map((product) => product.path),
  ];
}

/** The legal documents: one route (`/transparency/legal/:section`) for the catalogue `LegalPage` knows. */
const legalPaths = (): string[] => LEGAL_SLUGS.map((slug) => `/transparency/legal/${slug}/`);

describe('the pages the feed names are pages of the site', () => {
  test('every static address is a route that renders a page', () => {
    const missing = [...new Set(staticPaths())].filter((value) => !isPageRoute(bare(value)));
    expect(missing).toEqual([]);
  });

  test('the help centre and the catalogue families are routes too', () => {
    // `/help/<slug>/` is the `help/*` route, and the page exists for an MDX file; the
    // family routes the feed also uses for rows: `/newsroom/:slug` and `/apps/:name`.
    for (const pattern of [
      '/help/*',
      '/newsroom/:slug',
      '/apps/:name',
      '/transparency/legal/:section',
    ]) {
      expect({ pattern, routed: routes.patterns.has(pattern) }).toEqual({ pattern, routed: true });
    }
  });

  test('every help article the feed serves has its page: the MDX file the route loads', () => {
    const root = path.join(ROOT, 'src', 'content', 'help');
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((name) =>
      name.endsWith('.mdx'),
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const slug = file.replace(/(?:\.[a-z]{2})?\.mdx$/, '');
      expect({ slug, file: existsSync(path.join(root, `${slug}.mdx`)) }).toEqual({
        slug,
        file: true,
      });
    }
  });

  test('the institutional documents are the ones the site serves, each with its file', () => {
    expect(COMPANY_DOCUMENT_PATHS).toEqual(
      Object.fromEntries(
        TRANSPARENCY_DOCUMENTS.map((document) => [document.slug, `${document.path}/`]),
      ),
    );
    for (const slug of Object.keys(COMPANY_DOCUMENT_PATHS)) {
      expect(existsSync(path.join(ROOT, 'src', 'content', 'company', `${slug}.mdx`))).toBe(true);
    }
  });

  test('the legal documents are the catalogue the site routes, and no retired one', () => {
    expect([...LEGAL_SLUGS].sort()).toEqual(LEGAL_DOCUMENTS.map(({ slug }) => slug).sort());
    expect(LEGAL_PREFIX).toBe('legal-');
    for (const slug of ['mention-terms', 'mention-privacy', 'peable-terms', 'peable-privacy']) {
      expect(LEGAL_SLUGS).not.toContain(slug);
    }
  });

  test("products: retired and consolidated ones are the site's", () => {
    expect([...RETIRED_PRODUCT_IDS].sort()).toEqual([...RETIRED_ASSISTANT_PRODUCT_IDS].sort());
    expect(CONSOLIDATED_PRODUCT_PATHS).toEqual(CONSOLIDATED_APP_PATHS);
    // A product page a catalogue row may point at is never the apps directory's detail page.
    for (const page of PRODUCT_PAGE_PATHS) expect(page.startsWith('/apps/')).toBe(false);
  });
});

describe('the languages a page is served in', () => {
  test('the tables are the locale authority the prerender, the sitemap and <SEO> read', () => {
    expect([...UNTRANSLATED_PREFIXES]).toEqual([...SITE_UNTRANSLATED]);
    expect([...LEGAL_TRANSLATION_LOCALES]).toEqual([...SITE_LEGAL_LOCALES]);
    expect([...TRANSLATED_LEGAL_SLUGS]).toEqual([...SITE_TRANSLATED_LEGAL]);
    expect([...FAIRCOIN_TRANSLATION_LOCALES]).toEqual([...SITE_FAIRCOIN_LOCALES]);
    expect([...FAIRCOIN_TRANSLATED_PAGES]).toEqual([...SITE_FAIRCOIN_PAGES]);
    expect([...KNOWLEDGE_LOCALES].sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });

  test('isTranslatedRoute answers what hasLocalizedVariants answers, for every locale', () => {
    const probes = [
      ...staticPaths(),
      ...legalPaths(),
      '/pricing',
      '/peable/payments',
      '/payments',
      '/academy',
      '/academy/course/lesson',
      '/developers/docs/bloom',
      '/transparency',
      '/transparency/legal',
      '/transparency/legal/unknown',
      '/faircoin/buy',
      '/faircoin/bridge',
      '/faircoin/bridge/deposit',
      '/faircoin/participate',
      '/faircoin/pilot',
      '/faircoin/unwrap',
      '/newsroom/any-post',
      '/apps/any-app',
      '/help/account/change-password',
      '/horizon/',
      '/horizonal',
      '/aiming',
    ];
    for (const probe of probes) {
      // The default locale is the bare path: `hasLocalizedVariants` only speaks of mirrors.
      for (const locale of SUPPORTED_LOCALES.filter((code) => code !== 'en')) {
        expect({ probe, locale, served: isTranslatedRoute(probe, locale) }).toEqual({
          probe,
          locale,
          served: hasLocalizedVariants(probe, locale),
        });
      }
    }
    for (const slug of LEGAL_SLUGS) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(isTranslatedRoute(`/transparency/legal/${slug}/`, locale)).toBe(
          locale === 'en' ||
            hasLegalTranslation(slug, locale) ||
            hasLocalizedVariants(`/transparency/legal/${slug}`, locale),
        );
      }
    }
  });
});

describe('the core, against the sitemap generator', () => {
  const ready = ['es', 'ca'];
  const options = {
    siteUrl: 'https://oxy.so',
    defaultLocale: 'en',
    localeCodes: ready,
    listTranslations: true,
  } as const;

  /** The `<loc>` of every page the sitemap lists for these routes, built by the generator the build uses. */
  function sitemapLocations(paths: readonly string[]): Set<string> {
    const entries: SitemapEntry[] = [...new Set(paths.map(bare))].map((route) => ({
      path: route,
      changefreq: 'monthly',
      priority: 0.5,
    }));
    const xml = buildSitemapXml(entries, options);
    return new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1] ?? ''));
  }

  test('every core document is at an address the sitemap lists, in every locale', () => {
    const listed = sitemapLocations([...staticPaths(), ...legalPaths()]);
    const served = servedIn(new Set(ready));
    for (const locale of KNOWLEDGE_LOCALES) {
      for (const doc of buildCoreDocs(locale, served)) {
        expect({ id: doc.id, locale, url: doc.url, listed: listed.has(doc.url) }).toEqual({
          id: doc.id,
          locale,
          url: doc.url,
          listed: true,
        });
        // A locale with no pages is English, whatever the dictionary has.
        if (!ready.includes(locale)) expect(doc.locale).toBe('en');
      }
    }
  });

  test('a locale without pages never gets a prefixed address', () => {
    const served = servedIn(new Set());
    for (const locale of KNOWLEDGE_LOCALES) {
      for (const doc of buildCoreDocs(locale, served)) {
        expect({ id: doc.id, url: doc.url.startsWith('https://oxy.so/en/') }).toEqual({
          id: doc.id,
          url: false,
        });
        expect(doc.locale).toBe('en');
        expect(new URL(doc.url).pathname).not.toMatch(/^\/[a-z]{2}\/(?!$)(?:es|ca|de|fr)\b/);
      }
    }
  });
});
