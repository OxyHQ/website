#!/usr/bin/env bun
/**
 * What a crawler that runs no JavaScript is served, asserted against the
 * artifact about to be uploaded: the product pages' content and structured
 * data, the press coverage, the sitemap index and `llms-full.txt`.
 */
import { readFileSync } from 'node:fs';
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
  if (!/<a\b[^>]*href="https:\/\/mention\.org\/"[^>]*>Mention<\/a>/.test(raw)) {
    failures.push(`/${route}: no "Mention" link to mention.org`);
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

if (failures.length > 0) {
  console.error(`[seo-dist] ${failures.length} problem(s):\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`[seo-dist] ok — ${Object.keys(PAGES).length} pages, sitemap index, llms-full.txt`);
