#!/usr/bin/env bun
/**
 * What a crawler that runs no JavaScript is served, asserted against the
 * artifact about to be uploaded: the product pages' content and structured
 * data, the press coverage, the sitemap index and `llms-full.txt`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pressArticlesFor, pressOutletsFor } from '../src/data/press';
import { SITEMAP_CHILDREN } from './sitemap';

const DIST = path.resolve(import.meta.dir, '..', 'dist');
const MINIMUM_WORDS = 150;

/** Product routes and the JSON-LD `@type`s each must carry. */
const PAGES: Record<string, readonly string[]> = {
  '/': ['Organization', 'WebSite'],
  '/ai': ['Service'],
  '/ai/inference': ['Service', 'BreadcrumbList'],
  '/ai/pricing': ['Service', 'BreadcrumbList'],
  '/os': ['SoftwareApplication'],
  '/astro': ['SoftwareApplication'],
  '/bloom': ['SoftwareApplication'],
  '/codea': ['SoftwareApplication'],
  '/mention': ['SoftwareApplication', 'FAQPage'],
  '/es/mention': ['SoftwareApplication', 'FAQPage'],
  '/ca/mention': ['SoftwareApplication', 'FAQPage'],
};

const failures: string[] = [];
const read = (file: string) => readFileSync(path.join(DIST, file), 'utf8');

function structuredTypes(html: string): string[] {
  return [...html.matchAll(/<script\b[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap(
    (match) => {
      const data = JSON.parse(match[1]) as {
        '@type'?: string;
        '@graph'?: { '@type': string | string[] }[];
      };
      return data['@graph']?.flatMap((node) => node['@type']) ?? [data['@type'] ?? ''];
    },
  );
}

const mirrored = (JSON.parse(read('prerendered-locales.json')) as { prerendered: string[] })
  .prerendered;

for (const [route, types] of Object.entries(PAGES)) {
  const locale = route.split('/')[1];
  if ((locale === 'es' || locale === 'ca') && !mirrored.includes(locale)) continue;
  const html = read(path.join(route.slice(1), 'index.html'));
  const body = html.slice(html.indexOf('<div id="root">'), html.lastIndexOf('</body>'));
  const text = body.replace(/<(script|style|svg|template)\b[\s\S]*?<\/\1>/g, ' ');
  const headings = text.match(/<h1\b/g)?.length ?? 0;
  const words = text
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  if (headings !== 1) failures.push(`${route}: ${headings} <h1> inside #root`);
  if (/<h1\b[^>]*\bsr-only/.test(body)) failures.push(`${route}: the <h1> is screen-reader only`);
  if (words < MINIMUM_WORDS) failures.push(`${route}: ${words} words inside #root`);
  const found = structuredTypes(html);
  for (const type of types) {
    if (!found.includes(type)) failures.push(`${route}: no ${type} JSON-LD (${found.join(', ')})`);
  }
}

// Merchant listings need a Product image, brand and the locale's own URL.
const ONE_PRODUCT_IMAGE = 'https://oxy.so/images/social/oxy.jpg';
const ONE_DESCRIPTIONS = {
  en: (
    (await import('../src/lib/i18n/locales/en.ts')) as {
      default: { one: { seoDescription: string } };
    }
  ).default.one.seoDescription,
  es: (
    (await import('../src/lib/i18n/locales/es.ts')) as {
      default: { one: { seoDescription: string } };
    }
  ).default.one.seoDescription,
  ca: (
    (await import('../src/lib/i18n/locales/ca.ts')) as {
      default: { one: { seoDescription: string } };
    }
  ).default.one.seoDescription,
} as const;
for (const locale of ['en', 'es', 'ca'] as const) {
  if (locale !== 'en' && !mirrored.includes(locale)) continue;
  const route = locale === 'en' ? 'one' : `${locale}/one`;
  const expectedUrl = locale === 'en' ? 'https://oxy.so/one/' : `https://oxy.so/${locale}/one/`;
  const html = read(path.join(route, 'index.html'));
  const product = [...html.matchAll(/<script\b[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
    .flatMap((match) => {
      const data = JSON.parse(match[1]) as {
        '@type'?: string;
        '@graph'?: Record<string, unknown>[];
      };
      return data['@graph'] ?? [data];
    })
    .find((node) => node['@type'] === 'Product');
  if (!product) {
    failures.push(`/${route}: no Product JSON-LD`);
    continue;
  }
  if (product.image !== ONE_PRODUCT_IMAGE) {
    failures.push(`/${route}: Product image is ${JSON.stringify(product.image)}`);
  }
  const brand = product.brand as { '@type'?: string; name?: string } | undefined;
  if (brand?.['@type'] !== 'Brand' || brand.name !== 'Oxy') {
    failures.push(`/${route}: Product brand is ${JSON.stringify(product.brand)}`);
  }
  if (product.url !== expectedUrl) {
    failures.push(`/${route}: Product url is ${JSON.stringify(product.url)}`);
  }
  if (product.description !== ONE_DESCRIPTIONS[locale]) {
    failures.push(`/${route}: Product description is ${JSON.stringify(product.description)}`);
  }
  const offers = product.offers as { url?: string }[] | undefined;
  for (const plan of ['go', 'pro', 'max', 'ultra']) {
    const expectedOfferUrl = `${expectedUrl}#one-plan-${plan}`;
    if (!offers?.some((offer) => offer.url === expectedOfferUrl)) {
      failures.push(`/${route}: no Offer url ${expectedOfferUrl}`);
    }
  }
}

// The Mention page names Mention's own entity, says what it is and links to it,
// and says it in the language of the URL: the title, the meta description, the
// social titles, the entity sentence and every FAQ question and answer.
const plain = (html: string) =>
  html
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const FORBIDDEN_MENTION_CLAIMS =
  /open[- ]source|ad-free|no ads|sin anuncios|sense anuncis|open social network|red social abierta|xarxa social oberta/i;
for (const locale of ['en', 'es', 'ca'] as const) {
  if (locale !== 'en' && !mirrored.includes(locale)) continue;
  const route = locale === 'en' ? 'mention' : `${locale}/mention`;
  const copy = (
    (await import(`../src/lib/i18n/locales/${locale}.ts`)) as {
      default: { mentionPage: Record<string, string> };
    }
  ).default.mentionPage;
  const raw = read(path.join(route, 'index.html'));
  const html = plain(raw);
  const faq = Array.from({ length: 9 }, (_, i) => [
    copy[`faq${i + 1}Question`],
    copy[`faq${i + 1}Answer`],
  ]).flat();
  for (const expected of [
    '"@id":"https://mention.org/#organization"',
    `>${copy.title} | Oxy</title>`,
    `name="description" content="${copy.description}"`,
    `property="og:title" content="${copy.title} | Oxy"`,
    `property="og:description" content="${copy.description}"`,
    `name="twitter:title" content="${copy.title} | Oxy"`,
    `${copy.sentence}.`,
    ...faq,
  ]) {
    if (!html.includes(expected)) failures.push(`/${route}: lacks ${expected}`);
  }
  if (locale !== 'en') {
    const english = (await import('../src/lib/i18n/locales/en.ts')).default.mentionPage;
    for (const leaked of [
      english.title,
      english.sentence,
      english.faqTitle,
      english.faq1Question,
    ]) {
      if (html.includes(leaked)) failures.push(`/${route}: still carries English "${leaked}"`);
    }
  }
  const claim = FORBIDDEN_MENTION_CLAIMS.exec(raw.slice(raw.indexOf('<div id="root">')));
  if (claim) failures.push(`/${route}: makes the claim "${claim[0]}"`);
  // Mention answers `?hl=es` and `?hl=ca`; a page in either language links to it that way.
  const mentionHome =
    locale === 'en' ? 'https://mention.org/' : `https://mention.org/?hl=${locale}`;
  if (!hasMentionLink(raw, mentionHome)) {
    failures.push(`/${route}: no "Mention" link to ${mentionHome}`);
  }
}

/** A plain link (no `nofollow`) to `href` whose text is "Mention". */
function hasMentionLink(html: string, href: string): boolean {
  const escaped = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('&', '&(?:amp;)?');
  return [...html.matchAll(new RegExp(`<a\\b[^>]*href="${escaped}"[^>]*>Mention</a>`, 'g'))].some(
    (match) => !/nofollow/.test(match[0]),
  );
}

// The home page points at Mention itself, in the language of the page, next to
// its cards (which lead to Mention's page on oxy.so), and links Willo and the
// bare-origin products with their slash.
for (const locale of ['en', 'es', 'ca'] as const) {
  if (locale !== 'en' && !mirrored.includes(locale)) continue;
  const route = locale === 'en' ? 'index.html' : `${locale}/index.html`;
  const html = plain(read(route));
  const mentionHome =
    locale === 'en' ? 'https://mention.org/' : `https://mention.org/?hl=${locale}`;
  const body = html.slice(html.indexOf('<div id="root">'));
  // The product section is `#home-apps`; the footer has its own link to Mention.
  const start = body.indexOf('id="home-apps"');
  const section = body.slice(start, body.indexOf('</section>', start));
  const anchors = [
    ...section.matchAll(/<a\b[^>]*href="https:\/\/mention\.org\/[^"]*"[^>]*>Mention<\/a>/g),
  ];
  if (start < 0 || anchors.length !== 1 || !hasMentionLink(section, mentionHome)) {
    failures.push(
      `/${route}: expected one plain "Mention" link to ${mentionHome} in the product section, found ${anchors.length}`,
    );
  }
  const prefix = locale === 'en' ? '' : `/${locale}`;
  if (!body.includes(`href="${prefix}/mention/"`)) {
    failures.push(`/${route}: the Mention card no longer leads to ${prefix}/mention/`);
  }
  if (!/<a\b[^>]*href="https:\/\/willo\.sh\/"/.test(body)) {
    failures.push(`/${route}: no link to https://willo.sh/`);
  }
  for (const bare of ['https://kaana.ai', 'https://nilo.so']) {
    if (body.includes(`href="${bare}"`))
      failures.push(`/${route}: links ${bare} without its slash`);
  }
}

// The home page makes no promise about ads, in any locale the site mirrors.
const AD_CLAIM =
  /ad-free|no ads|sin anuncios|sense anuncis|werbefrei|sans publicit|senza pubblicit/i;
for (const locale of ['', ...mirrored.filter((code) => code !== 'en')]) {
  // The Transparency Center is not mirrored: its business page is the English one.
  const routes = locale ? ['', 'sustain'] : ['', 'sustain', 'transparency/business'];
  for (const route of routes) {
    const file = path.join(locale, route, 'index.html');
    if (AD_CLAIM.test(read(file))) {
      failures.push(`/${path.join(locale, route)}: promises something about ads`);
    }
  }
}

// The press page lists every article; the home page's logo row one per outlet.
for (const locale of ['en', 'es'] as const) {
  if (locale === 'es' && !mirrored.includes('es')) continue;
  const prefix = locale === 'en' ? '' : locale;
  for (const [route, articles] of [
    ['press', pressArticlesFor(locale)],
    ['', pressOutletsFor(locale)],
  ] as const) {
    const html = read(path.join(prefix, route, 'index.html'));
    for (const { url, logo } of articles) {
      if (!html.includes(`href="${url}"`) || !html.includes(`src="${logo}"`)) {
        failures.push(`/${path.join(prefix, route)}: no logo and link for ${url}`);
      }
    }
  }
}
if (!read('sitemap-pages.xml').includes('<loc>https://oxy.so/press/</loc>')) {
  failures.push('sitemap-pages.xml does not list /press/');
}

// The "FairCoin today" section lives on the apps directory: not on the home page
// and not on the product page.
for (const [locale, heading] of [
  ['en', 'FairCoin today.'],
  ['es', 'FairCoin hoy.'],
] as const) {
  if (locale === 'es' && !mirrored.includes('es')) continue;
  const prefix = locale === 'en' ? '' : locale;
  for (const [route, expected] of [
    ['apps', true],
    ['faircoin', false],
    ['', false],
  ] as const) {
    const html = read(path.join(prefix, route, 'index.html'));
    if (html.includes(`>${heading}</h2>`) !== expected) {
      failures.push(`/${path.join(prefix, route)}: ${expected ? 'lacks' : 'carries'} "${heading}"`);
    }
  }
}
if (!read('sitemap-pages.xml').includes('<loc>https://oxy.so/apps/</loc>')) {
  failures.push('sitemap-pages.xml does not list /apps/');
}

const index = read('sitemap.xml');
for (const { file } of SITEMAP_CHILDREN) {
  if (!index.includes(`<loc>https://oxy.so/${file}</loc>`)) {
    failures.push(`sitemap.xml does not index ${file}`);
  }
  const child = read(file);
  const urls = child.match(/<url>/g)?.length ?? 0;
  const dated = child.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)?.length ?? 0;
  if (urls === 0 || urls !== dated) failures.push(`${file}: ${dated} of ${urls} URLs have lastmod`);
}

if (!read('llms-full.txt').includes('# Product pages')) {
  failures.push('llms-full.txt has no product pages');
}

// `/apps/mention/` is retired for the product page: no document, no sitemap
// entry, and nothing on a published page links to it.
for (const prefix of ['', ...mirrored]) {
  const route = path.join(prefix, 'apps', 'mention', 'index.html');
  if (existsSync(path.join(DIST, route))) failures.push(`${route} is still written`);
}
for (const { file } of SITEMAP_CHILDREN) {
  if (/\/apps\/mention\//.test(read(file))) failures.push(`${file} lists /apps/mention/`);
}

/** The document a route was written to, or null when the build wrote none. */
function document(route: string): string | null {
  const file = path.join(DIST, route, 'index.html');
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}
const titleOf = (html: string) => /<title[^>]*>([^<]*)<\/title>/.exec(html)?.[1];
const descriptionOf = (html: string) =>
  /<meta[^>]*name="description"[^>]*content="([^"]*)"/.exec(html)?.[1];

// The Peable documentation index is not titled twice with its name, and opens
// with a link to Peable and one to its page on oxy.so. Its price reference,
// which this build does not touch, keeps its own title.
const peableDocs = document('developers/docs/peable');
if (peableDocs) {
  if (titleOf(peableDocs) !== 'Peable developer documentation: payments API | Oxy') {
    failures.push(`/developers/docs/peable/: title is ${titleOf(peableDocs)}`);
  }
  for (const link of [
    /<a\b[^>]*href="https:\/\/peable\.to\/"[^>]*>Peable<\/a>/,
    /<a\b[^>]*href="\/peable\/"[^>]*>Peable payment features<\/a>/,
  ]) {
    if (!link.test(peableDocs)) failures.push(`/developers/docs/peable/: no link ${link}`);
  }
}
const allTitles = readdirSync(path.join(DIST, 'developers', 'docs'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => [entry.name, document(`developers/docs/${entry.name}`)] as const);
for (const [name, html] of allTitles) {
  const title = html && titleOf(html);
  if (title && /^(.+), \1 \| Oxy$/i.test(title))
    failures.push(`/developers/docs/${name}/: title "${title}"`);
}

// A page in a language states its own description. Every mirrored page whose
// description is still the English one must be named here: these are pages
// whose body is English too (or CMS data with a single, default-language
// text), so translating the meta alone would contradict the page once it
// mounts. The list only shrinks: translate the page, then remove the entry.
const ENGLISH_META_UNTIL_TRANSLATED: readonly RegExp[] = [
  /^\/apps\/[^/]+$/, // product records: one English description each, from the CMS
  /^\/newsroom\/[^/]+$/, // posts with no translation in this language
  /^\/features\/[^/]+\/[^/]+\/\d+$/, // feature requests, written on GitHub in one language
  /^\/help\/[^/]+\/[^/]+$/, // help articles
  /^\/(?:astro|brand|changelog|codea|codea\/extension|commons|developers|faqs|features|homiio)$/,
  /^\/(?:inbox|initiative|mercaria|os|os\/downloads|partners|referrals|status|tnp|tnp\/install)$/,
  /^\/company\/(?:careers|news|team)$/,
];
function mirroredRoutes(root: string, prefix = ''): string[] {
  return readdirSync(path.join(root, prefix), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? mirroredRoutes(root, `${prefix}/${entry.name}`)
      : entry.name === 'index.html'
        ? [prefix || '/']
        : [],
  );
}
for (const locale of mirrored) {
  const untranslated: string[] = [];
  for (const route of mirroredRoutes(path.join(DIST, locale))) {
    const local = document(`${locale}${route === '/' ? '' : route}`);
    const english = document(route === '/' ? '' : route.slice(1));
    if (!local || !english || descriptionOf(local) !== descriptionOf(english)) continue;
    if (!ENGLISH_META_UNTIL_TRANSLATED.some((pattern) => pattern.test(route))) {
      untranslated.push(route);
    }
  }
  if (untranslated.length > 0) {
    failures.push(
      `/${locale}/: ${untranslated.length} page(s) carry the English meta description: ${untranslated.join(', ')}`,
    );
  }
}

if (failures.length > 0) {
  console.error(`[seo-dist] ${failures.length} problem(s):\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`[seo-dist] ok — ${Object.keys(PAGES).length} pages, sitemap index, llms-full.txt`);
