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
};

const failures: string[] = [];
const read = (file: string) => readFileSync(path.join(DIST, file), 'utf8');

function structuredTypes(html: string): string[] {
  return [...html.matchAll(/<script\b[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap(
    (match) => {
      const data = JSON.parse(match[1]) as { '@type'?: string; '@graph'?: { '@type': string }[] };
      return data['@graph']?.map((node) => node['@type']) ?? [data['@type'] ?? ''];
    },
  );
}

const mirrored = (JSON.parse(read('prerendered-locales.json')) as { prerendered: string[] })
  .prerendered;

for (const [route, types] of Object.entries(PAGES)) {
  const locale = route.split('/')[1];
  if (locale === 'es' && !mirrored.includes('es')) continue;
  const html = read(path.join(route.slice(1), 'index.html'));
  const body = html.slice(html.indexOf('<div id="root">'), html.lastIndexOf('</body>'));
  const text = body.replace(/<(script|style|svg|template)\b[\s\S]*?<\/\1>/g, ' ');
  const headings = text.match(/<h1\b/g)?.length ?? 0;
  const words = text
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  if (headings !== 1) failures.push(`${route}: ${headings} <h1> inside #root`);
  if (words < MINIMUM_WORDS) failures.push(`${route}: ${words} words inside #root`);
  const found = structuredTypes(html);
  for (const type of types) {
    if (!found.includes(type)) failures.push(`${route}: no ${type} JSON-LD (${found.join(', ')})`);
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

// The "FairCoin today" section has a page of its own: not the home page's, not
// the product page's.
for (const [locale, heading] of [
  ['en', 'FairCoin today.'],
  ['es', 'FairCoin hoy.'],
] as const) {
  if (locale === 'es' && !mirrored.includes('es')) continue;
  const prefix = locale === 'en' ? '' : locale;
  for (const [route, expected] of [
    ['faircoin-today', true],
    ['faircoin', false],
    ['', false],
  ] as const) {
    const html = read(path.join(prefix, route, 'index.html'));
    if (html.includes(`>${heading}</h2>`) !== expected) {
      failures.push(`/${path.join(prefix, route)}: ${expected ? 'lacks' : 'carries'} "${heading}"`);
    }
  }
}
if (!read('sitemap-pages.xml').includes('<loc>https://oxy.so/faircoin-today/</loc>')) {
  failures.push('sitemap-pages.xml does not list /faircoin-today/');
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
