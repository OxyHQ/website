/**
 * What fairco.in serves for every URL its sitemap lists, asserted against the
 * artifact about to be uploaded.
 *
 * The build writes one document per FairCoin page, at its oxy.so address. The
 * Pages middleware is what turns it into fairco.in's page: it picks the
 * document, swaps the canonical, the titles and the share tags. So the only
 * honest check is to run that middleware over the built `dist/`, as the edge
 * would, and read what comes back. A URL that answers with anything but an HTML
 * page that names itself as its canonical and has a heading of its own has
 * fallen through to the app shell or to another page's document: that was the
 * state of `/bridge/`, `/buy/` and `/unwrap/` before.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { onRequest } from '../functions/_middleware';
import { servePages } from './serve-pages';

const XML_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** The `<loc>` URLs of a sitemap, in document order. */
export function sitemapLocations(xml: string): string[] {
  // One pass, so an escaped ampersand is never unescaped twice (`&amp;lt;` is `&lt;`).
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    (match[1] ?? '').replace(
      /&(amp|lt|gt|quot|apos);/g,
      (_, name: string) => XML_ENTITIES[name] ?? '',
    ),
  );
}

const visibleMarkup = (html: string) =>
  html.replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, ' ');

/** The problems with one served document; empty when it is a page of its own. */
export function documentProblems(
  url: string,
  status: number,
  type: string,
  html: string,
): string[] {
  if (status !== 200) return [`answers ${status}, not 200`];
  if (!type.includes('text/html')) return [`answers ${type || 'no content type'}, not HTML`];
  const problems: string[] = [];
  const canonicals = [...html.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/gi)].map(
    (match) => /\bhref="([^"]*)"/i.exec(match[0])?.[1] ?? '',
  );
  if (canonicals.length !== 1) problems.push(`${canonicals.length} canonical links, not 1`);
  else if (canonicals[0] !== url) problems.push(`canonical is ${canonicals[0]}, not itself`);
  const headings = visibleMarkup(html).match(/<h1\b/gi)?.length ?? 0;
  if (headings !== 1) problems.push(`${headings} <h1> elements, not 1`);
  return problems;
}

function metaContent(html: string, attribute: string): string | undefined {
  const tag = new RegExp(`<meta\\b[^>]*\\b${attribute}[^>]*>`, 'i').exec(html)?.[0];
  return tag ? /\bcontent="([^"]*)"/i.exec(tag)?.[1] : undefined;
}

/**
 * Run the middleware over every URL in `dist/faircoin-sitemap.xml`. Returns one
 * line per problem; an empty list means every listed URL is a page of its own.
 */
export async function checkFaircoinSitemap(dist: string): Promise<string[]> {
  const file = path.join(dist, 'faircoin-sitemap.xml');
  if (!existsSync(file)) return [`${file} does not exist`];
  const urls = sitemapLocations(readFileSync(file, 'utf8'));
  if (urls.length === 0) return ['faircoin-sitemap.xml lists no URLs'];
  const failures: string[] = [];
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();
  const originalFetch = globalThis.fetch;
  // The edge asks the CMS for route metadata. Nothing in a build can answer,
  // and the document's own copy is what has to stand on its own.
  globalThis.fetch = (async () => new Response('{}')) as unknown as typeof fetch;
  try {
    for (const url of urls) {
      const request = new Request(url);
      const response = await onRequest({
        request,
        env: {},
        next: servePages(dist, request),
      } as unknown as Parameters<typeof onRequest>[0]);
      const html = await response.text();
      const problems = documentProblems(
        url,
        response.status,
        response.headers.get('content-type') ?? '',
        html,
      );
      for (const problem of problems) failures.push(`${url}: ${problem}`);
      if (problems.length > 0) continue;
      for (const [seen, value, label] of [
        [titles, /<title\b[^>]*>([^<]*)<\/title>/i.exec(html)?.[1], 'title'],
        [descriptions, metaContent(html, 'name="description"'), 'description'],
      ] as const) {
        if (!value) {
          failures.push(`${url}: no ${label}`);
          continue;
        }
        const other = seen.get(value);
        if (other) failures.push(`${url}: same ${label} as ${other}`);
        else seen.set(value, url);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
  return failures;
}

if (import.meta.main) {
  const dist = path.resolve(import.meta.dir, '..', 'dist');
  const failures = await checkFaircoinSitemap(dist);
  if (failures.length > 0) {
    console.error(`[faircoin-sitemap-guard] ${failures.length} problem(s):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  const count = sitemapLocations(
    readFileSync(path.join(dist, 'faircoin-sitemap.xml'), 'utf8'),
  ).length;
  console.log(
    `[faircoin-sitemap-guard] ${count} fairco.in URLs serve a canonical and an <h1> of their own`,
  );
}
