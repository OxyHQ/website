/**
 * entry-pages.tsx — a route as the app renders it, at build time.
 *
 * A marketing page is components, so its headings and copy exist only once the
 * component tree has rendered. This renders that tree for one URL.
 */
import { HelmetProvider } from 'react-helmet-async';
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import { StyleSheet } from 'react-native';
import { AppContent } from './App';
import { queryClient } from './api/queryClient';
import type { SEOLocaleSeed } from './entry-server';
import { SUPPORTED_LOCALES } from './lib/i18n/types';
import { loadLocaleDictionary } from './lib/i18n/dictionaries';

await Promise.all(SUPPORTED_LOCALES.map(loadLocaleDictionary));

/**
 * The reads a page may make at build time: public editorial content that stays
 * true until the next publish. Live or per-visitor data (service status,
 * prices, balances, anything signed in) is left out, so a static page shows
 * that surface loading rather than a number that stopped being true.
 */
const BUILD_TIME_QUERIES = new Set([
  'feature',
  'feature-apps',
  'features',
  'hero',
  'jobs',
  'mercaria',
  'newsroom',
  'page',
  'product',
  'products',
  'settings',
  'team',
]);

function isBuildTimeQuery([root, surface]: readonly unknown[]): boolean {
  // The navigation's product list carries catalogue URLs into every page. The
  // static documents keep the navbar's own entries, which the link audit checks.
  return BUILD_TIME_QUERIES.has(String(root)) && !(root === 'products' && surface === 'nav');
}

export interface RenderedPage {
  /** The route's markup. */
  body: string;
  /** Bloom's component CSS, as `<style>` elements to serve beside the markup. */
  componentStyles: string;
  /** The JSON-LD the page adds to `<SEO>`'s own, serialized. */
  structuredData: string[];
  /** react-native-web's atomic rules, which the markup's class names need. */
  styles: { id: string; textContent: string };
}

async function renderTree(url: string): Promise<string> {
  const errors: unknown[] = [];
  const { prelude } = await prerender(
    <HelmetProvider context={{}}>
      <StaticRouter location={url}>
        <AppContent ssrStyles="inline" />
      </StaticRouter>
    </HelmetProvider>,
    {
      // Every boundary inline: an outlined one is swapped into place by a
      // script, which a reader without JavaScript never runs.
      progressiveChunkSize: Number.POSITIVE_INFINITY,
      onError: (error) => {
        errors.push(error);
      },
    },
  );
  const html = await new Response(prelude).text();
  if (errors.length > 0) throw errors[0];
  return html;
}

/**
 * Render until the page asks for no build-time read it has not been given:
 * each pass runs the page's own queries, so there is no second list of which
 * endpoint a route needs.
 */
async function renderWithData(url: string): Promise<string> {
  const attempted = new Set<string>();
  for (;;) {
    const html = await renderTree(url);
    const wanted = queryClient
      .getQueryCache()
      .getAll()
      .filter(
        (query) =>
          query.state.data === undefined &&
          isBuildTimeQuery(query.queryKey) &&
          // A disabled query is waiting on one this pass may still deliver.
          (query.options as { enabled?: boolean }).enabled !== false &&
          !attempted.has(query.queryHash),
      );
    if (wanted.length === 0) return html;
    await Promise.all(
      wanted.map(async (query) => {
        attempted.add(query.queryHash);
        try {
          await query.fetch();
        } catch (error) {
          // An unreachable API leaves the section loading; it must not bake
          // an error state into the HTML.
          console.warn(`[prerender] ${query.queryHash}: ${(error as Error).message}`);
          queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
        }
      }),
    );
  }
}

/** The head tags React hoists to the front of a fragment; `renderSEO` owns them. */
const HOISTED_HEAD_TAG =
  /^(?:<title>[\s\S]*?<\/title>|<meta\b[^>]*>|<link rel="(?:canonical|alternate)"[^>]*>)/;
const HOISTED_PRELOAD = /^<link rel="(?:preload|preconnect|dns-prefetch|stylesheet)"[^>]*>/;

function splitPageHtml(
  html: string,
): Pick<RenderedPage, 'body' | 'componentStyles' | 'structuredData'> {
  let rest = html;
  let preloads = '';
  for (;;) {
    const head = HOISTED_HEAD_TAG.exec(rest)?.[0];
    const preload = head ? undefined : HOISTED_PRELOAD.exec(rest)?.[0];
    if (!head && !preload) break;
    preloads += preload ?? '';
    rest = rest.slice((head ?? preload ?? '').length);
  }
  const structuredData: string[] = [];
  // Every instance of a component renders its sheet; one copy of each is enough.
  const componentStyles = new Set<string>();
  const body = rest
    .replace(/<style data-bloom-server-style="[^"]*"[^>]*>[\s\S]*?<\/style>/g, (style) => {
      componentStyles.add(style);
      return '';
    })
    .replace(
      /<script\b([^>]*type="application\/ld\+json"[^>]*)>([\s\S]*?)<\/script>/g,
      (_script, attributes: string, json: string) => {
        // `<SEO>`'s own documents reach the head through `renderSEO`, with the
        // route's resolved title.
        if (!/\sid="(?:site-identity|breadcrumbs)"/.test(attributes)) structuredData.push(json);
        return '';
      },
    )
    // A form used before React mounts would submit natively and put what was
    // typed into the URL.
    .replace(/<form\b/g, '<form inert=""');
  return {
    body: preloads + body,
    componentStyles: [...componentStyles].join(''),
    structuredData,
  };
}

let renderQueue: Promise<unknown> = Promise.resolve();

/**
 * A route as the app renders it for a first visit. Renders are serialized: they
 * share the app's one query cache.
 */
export function renderPage(url: string, locales?: SEOLocaleSeed[]): Promise<RenderedPage> {
  const result = renderQueue.then(async () => {
    if (locales) queryClient.setQueryData(['public-locales'], locales);
    const html = await renderWithData(url);
    const sheet = (
      StyleSheet as unknown as { getSheet(): { id: string; textContent: string } }
    ).getSheet();
    return { ...splitPageHtml(html), styles: sheet };
  });
  renderQueue = result.catch(() => undefined);
  return result;
}
