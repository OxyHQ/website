/// <reference types="@cloudflare/workers-types" />
import { brandForHost, buildSiteIdentity, resolveSeoOrDefault, type SeoData } from '../src/lib/seo';
import {
  faircoinApexHref,
  faircoinParticipationRoute,
} from '../src/lib/faircoin-participation-routes';
import { appSocialImage } from '../src/data/appSocialImages';
import { CONSOLIDATED_APP_PATHS } from '../src/data/consolidatedApps';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import { serializeStructuredData } from '../src/lib/structuredData';
import { withDocumentTrailingSlash } from '../src/lib/seoUrl';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { faircoinAppDocument, faircoinLegacyTarget } from '../src/lib/faircoin-routes';
import {
  asRenderedDocument,
  fetchNewsroomPost,
  renderNewsroomPostDocument,
  withRenderedPostCache,
} from './newsroom-document';
import { hasPrerenderedNewsroomPost, matchNewsroomPostPath } from './newsroom-status';
import { isNewsroomPreviewPath } from '../src/lib/newsroomPreview';
import {
  asRenderedDocument as asRenderedHelpDocument,
  helpArticleOutcome,
  withRenderedPostCache as withRenderedHelpCache,
  type HelpDocumentOutcome,
} from './help-document';
import { matchHelpArticlePath } from './help-status';
import { isSpaFallbackPath, localizedFallbackDocument } from '../src/lib/spaFallback';
import { RETIRED_PRODUCT_LEGAL_PATHS } from '../src/lib/transparency';
import { lowercaseProfilePath } from '../src/lib/username';
import { retiredAssistantTarget } from '../src/lib/retired-routes';

/**
 * Cloudflare Pages edge middleware: per-host SEO at request time.
 *
 * One static build is served on both oxy.so and fairco.in. Crawlers don't run
 * JS, so without this they'd read the prerendered Oxy `<head>` on fairco.in
 * (wrong title/description/OG when a FairCoin link is shared). This rewrites the
 * meta tags by Host before the bytes leave the edge.
 *
 * Oxy is the prerendered default, so Oxy requests pass straight through. Only
 * FairCoin hosts get rewritten, and only HTML responses. The metadata is
 * CMS-managed (`GET /api/seo?brand&path`, edge-cached); if that is unseeded or unreachable
 * we fall back to the brand bootstrap meta, so this can never make things worse.
 */

/** Root files the one build keeps a separate FairCoin copy of, by the name asked for. */
const FAIRCOIN_ROOT_FILES: Readonly<Record<string, string>> = {
  '/sitemap.xml': '/faircoin-sitemap.xml',
  '/llms.txt': '/faircoin-llms.txt',
  // FairCoin has no expanded copy, and Oxy's would describe another site.
  '/llms-full.txt': '/faircoin-llms.txt',
  // Oxy's content signals and crawler list are Oxy's policy, not FairCoin's.
  '/robots.txt': '/faircoin-robots.txt',
};

/**
 * Retired pages, sent to their successor in the same locale. Here and not in
 * `_redirects`, of which Pages reads only part.
 */
const RETIRED_PAGE_PATHS: Readonly<Record<string, { to: string; status: 301 | 308 }>> = {
  '/apps/agora': { to: '/apps/syra/', status: 301 },
  // An app whose detail page became its product page (`/apps/mention/` → `/mention/`).
  ...Object.fromEntries(
    Object.entries(CONSOLIDATED_APP_PATHS).map(([id, to]) => [
      `/apps/${id}`,
      { to, status: 301 as const },
    ]),
  ),
  '/faircoin-today': { to: '/apps/', status: 308 },
};

/**
 * Developer docs pages and folders renamed upstream; a folder moves page for
 * page. Docs have no translated copy, so every locale lands on the bare URL in
 * one hop.
 */
const RENAMED_DOCS_PATHS: ReadonlyArray<readonly [from: string, to: string]> = [
  ['/developers/docs/crowdsource/reputation', '/developers/docs/crowdsource/ethos'],
  [
    '/developers/docs/crowdsource/runbooks/reputation-cutover',
    '/developers/docs/crowdsource/runbooks/ethos-cutover',
  ],
  [
    '/developers/docs/crowdsource/runbooks/reputation-cutover-production',
    '/developers/docs/crowdsource/runbooks/ethos-cutover-production',
  ],
];

/** Website backend origin. A constant: the Pages project carries no runtime variables. */
const API_BASE = 'https://website-api.oxy.so';

async function fetchSeoData(
  apiBase: string,
  pathname: string,
  brand: string,
): Promise<SeoData | null> {
  try {
    const url = new URL(`${apiBase}/api/seo`);
    url.searchParams.set('brand', brand);
    url.searchParams.set('path', pathname);
    const res = await fetch(url.toString(), {
      cf: { cacheTtl: 300, cacheEverything: true },
    } as RequestInit);
    if (!res.ok) return null;
    return (await res.json()) as SeoData;
  } catch (err) {
    console.error('[seo-middleware] /api/seo fetch failed:', err);
    return null;
  }
}

/**
 * Check whether an app slug resolves to a real product. Returns `true` when
 * the product exists, `false` when it does not, and `null` on backend failure.
 *
 * The /api/products endpoint returns a plain JSON array (optionally keyed by
 * `productId` for a single-product query), so we accept both shapes defensively.
 */
async function appExists(apiBase: string, slug: string): Promise<boolean | null> {
  try {
    const url = new URL(`${apiBase}/api/products`);
    url.searchParams.set('id', slug);
    const res = await fetch(url.toString(), {
      cf: { cacheTtl: 60, cacheEverything: true },
    } as RequestInit);
    if (!res.ok) return null;
    const data = await res.json();
    // The API returns a plain array; some wrappers may expose { products: [...] }.
    const items: { productId: string }[] = Array.isArray(data)
      ? data
      : Array.isArray(data.products)
        ? data.products
        : [];
    if (items.length === 0) return null;
    return items.some((p) => p.productId === slug);
  } catch (err) {
    console.error('[app-status] product probe failed:', err);
    return null;
  }
}

function asNotFound(response: Response, body: BodyInit | null): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'public, max-age=60, must-revalidate');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(body, { status: 404, statusText: 'Not Found', headers });
}

const onRequest: PagesFunction = async (context) => {
  const { request, next } = context;
  const url = new URL(request.url);
  const faircoinHost = brandForHost(url.hostname) === 'faircoin';
  const faircoinFile = faircoinHost ? FAIRCOIN_ROOT_FILES[url.pathname] : undefined;
  if (faircoinFile) return next(new Request(new URL(faircoinFile, url), request));
  // fairco.in serves each FairCoin page once, at its root. The `/faircoin/…`
  // address of the same page is the oxy.so one, and on fairco.in it would be a
  // second URL for the same content: one permanent hop to the final address,
  // language and query kept where the page has them.
  const legacyTarget = faircoinHost ? faircoinLegacyTarget(url.pathname) : null;
  if (legacyTarget) {
    return Response.redirect(new URL(`${legacyTarget}${url.search}`, 'https://fairco.in'), 301);
  }
  const participation = faircoinHost ? faircoinParticipationRoute(url.pathname) : null;
  if (participation && url.pathname !== participation.apex) {
    return Response.redirect(new URL(participation.apex + url.search, url), 308);
  }
  // Usernames are all-lowercase, so a profile URL in any other case is the same
  // page under a second URL. One permanent hop, by rule, before any lookup.
  // Only the username segment changes; locale, sub-page, slash and query stay.
  if (request.method === 'GET' || request.method === 'HEAD') {
    const lowercased = lowercaseProfilePath(url.pathname);
    if (lowercased) return Response.redirect(new URL(`${lowercased}${url.search}`, url), 301);
  }
  // The approved apex routes reuse their real static document, including its
  // translated prose. Never send these public explanations through app-shell.
  const segments = url.pathname.split('/').filter(Boolean);
  const locale = SUPPORTED_LOCALES.find((code) => code === segments[0]);
  const barePath = `/${(locale ? segments.slice(1) : segments).join('/')}`;
  // The retired Alia and Codea assistants have no successor on this site: one
  // permanent hop to Gemies, in any locale, before any lookup. Oxy's hosts only.
  const assistant = faircoinHost ? null : retiredAssistantTarget(barePath);
  if (assistant) return Response.redirect(assistant, 301);
  const retired = RETIRED_PAGE_PATHS[barePath];
  if (retired) {
    const prefix = locale && locale !== DEFAULT_LOCALE ? `/${locale}` : '';
    return Response.redirect(new URL(`${prefix}${retired.to}${url.search}`, url), retired.status);
  }
  const renamed = RENAMED_DOCS_PATHS.find(
    ([from]) => barePath === from || barePath.startsWith(`${from}/`),
  );
  if (renamed) {
    const [from, to] = renamed;
    const target = `${to}${barePath.slice(from.length)}/`;
    return Response.redirect(new URL(`${target}${url.search}`, url), 301);
  }
  // Serve the normal 404 before asset lookup can return an old document or locale redirect.
  if (RETIRED_PRODUCT_LEGAL_PATHS.includes(barePath)) {
    const notFound = await next(new Request(new URL('/404', url), request));
    const response = asNotFound(notFound, notFound.body);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
  // A language a FairCoin page is not written in has no document of its own:
  // send it to the English one. Here and not in `_redirects`, because fairco.in
  // serves these pages at its root and the language set is FairCoin's, not the
  // site's. fairco.in also has no second URL for English.
  const faircoinPath = /^\/faircoin(?=\/|$)/.test(barePath);
  if (
    locale &&
    (faircoinHost || faircoinPath) &&
    (locale === DEFAULT_LOCALE ||
      !hasLocalizedVariants(
        faircoinPath ? barePath : `/faircoin${barePath === '/' ? '' : barePath}`,
        locale,
      ))
  ) {
    const target = `${withDocumentTrailingSlash(barePath)}${url.search}`;
    return Response.redirect(new URL(target, url), 301);
  }
  const productImage = faircoinHost ? appSocialImage(barePath, 'faircoin') : undefined;
  const productDocument = faircoinHost ? faircoinAppDocument(barePath, locale) : null;
  let response = productDocument
    ? await next(new Request(new URL(productDocument, url), request))
    : participation && url.pathname === participation.apex
      ? await next(new Request(new URL(participation.document, url), request))
      : await next();
  if (!(response.headers.get('content-type') ?? '').includes('text/html')) return response;

  // A help article written in the CMS and published since the deploy has no
  // document, so its address arrives here as a 404. The API says which it is: a
  // published article is rendered into the document the build would have written
  // (a crawler or a link preview gets the article, not an empty shell), a draft
  // or an unknown slug stays the 404 it is, and a backend failure is a 503 that
  // is never cached: an outage must not de-index an address that is a real
  // article. fairco.in has no help centre.
  const helpPath =
    response.status === 404 &&
    !faircoinHost &&
    (request.method === 'GET' || request.method === 'HEAD')
      ? matchHelpArticlePath(url.pathname)
      : null;
  if (helpPath) {
    const shell = await next(new Request(new URL('/app-shell', url).toString(), request));
    if (shell.status !== 200) return response;
    const served: { outcome: HelpDocumentOutcome } = { outcome: { kind: 'missing' } };
    const html = await shell.text();
    const rendered = await withRenderedHelpCache(
      request,
      (work) => context.waitUntil?.(work),
      async () => {
        served.outcome = await helpArticleOutcome(API_BASE, helpPath, html);
        return served.outcome.kind === 'document'
          ? asRenderedHelpDocument(shell, served.outcome.html)
          : null;
      },
    );
    if (rendered) return rendered;
    const { outcome } = served;
    if (outcome.kind === 'redirect') {
      return Response.redirect(new URL(`${outcome.to}${url.search}`, url), 301);
    }
    if (outcome.kind === 'unavailable') {
      const headers = new Headers({
        'Cache-Control': 'no-store',
        'Retry-After': '120',
        'Content-Type': 'text/plain; charset=utf-8',
      });
      return new Response('The help centre is temporarily unavailable.', { status: 503, headers });
    }
    return response;
  }

  // `_redirects` ends in `/*  /404.html  404`, so an unknown path arrives here
  // as a 404. Some of those paths are real surfaces with no build-time document:
  // a signed-in dashboard, a profile, a Newsroom post published after the
  // deploy. Serving them from `_redirects` instead is what broke production once
  // already — a `200` rewrite rule is matched BEFORE the static asset, so a
  // `/newsroom/*` rule shadowed every prerendered Newsroom document. Upgrading
  // the 404 here cannot: by the time this runs, Cloudflare has already looked
  // for a document and not found one.
  let needsShell = response.status === 404 && isSpaFallbackPath(url.pathname);
  if (response.status === 404 && !needsShell) {
    const fallbackDocument = localizedFallbackDocument(participation?.document ?? url.pathname);
    if (fallbackDocument) {
      const document = await next(new Request(new URL(fallbackDocument, url), request));
      needsShell =
        document.status === 200 &&
        (document.headers.get('content-type') ?? '').includes('text/html');
    }
  }
  if (needsShell) {
    const shell = await next(new Request(new URL('/app-shell', url).toString(), request));
    if (shell.status === 200) {
      const headers = new Headers(shell.headers);
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      response = new Response(shell.body, { status: 200, statusText: 'OK', headers });
    }
  }

  // The admin-only Newsroom preview is not a public resource, and the edge
  // cannot tell who is asking: Oxy sessions are bearer tokens held by the page,
  // never cookies, so a document request carries no credential. At the HTTP
  // level the address therefore answers what any visitor without one would be
  // told, a 404, with the app shell as its body. The shell mounts, and the page
  // decides for itself from the server's answer whether the visitor is an admin
  // (`NewsroomPostPreviewPage`): an admin sees the post, anyone else sees "Post
  // not found". That is the same pattern the edge uses for a missing post.
  //
  // The document is private and noindex, and it is not a post the edge renders
  // (`matchNewsroomPostPath` does not match it), so it returns here, before the
  // Newsroom lookup below can ask the API about it or cache anything.
  if (isNewsroomPreviewPath(url.pathname)) {
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'private, no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Referrer-Policy', 'no-referrer');
    return new Response(response.body, { status: 404, statusText: 'Not Found', headers });
  }

  // A Newsroom detail URL that reached the shell above has no document. That is
  // normal for a post published since the deploy, so ask the API which it is:
  // an API-confirmed missing slug becomes a real 404, and a post that exists is
  // rendered into the document the build would have written, so a crawler or a
  // link preview gets the article and its metadata rather than an empty shell.
  // A backend failure stays 200 with the shell rather than de-indexing a live
  // article during an outage. fairco.in has no Newsroom of its own and keeps
  // the shell.
  const newsroomPath = matchNewsroomPostPath(url.pathname);
  if (newsroomPath && response.status === 200) {
    const html = await response.clone().text();
    if (!hasPrerenderedNewsroomPost(html)) {
      const post = await fetchNewsroomPost(API_BASE, newsroomPath.slug, newsroomPath.locale);
      if (post === 'missing') return asNotFound(response, html);
      if (post && !faircoinHost) {
        const shell = response;
        const rendered = await withRenderedPostCache(
          request,
          (work) => context.waitUntil?.(work),
          async () => {
            const document = await renderNewsroomPostDocument(API_BASE, newsroomPath, post, html);
            return document === null ? null : asRenderedDocument(shell, document);
          },
        );
        if (rendered) return rendered;
      }
    }
  }

  // Unknown app slugs are not real pages: the SPA renders an "App not found"
  // banner under a 200 status, which crawlers treat as a soft 404. Ask the API
  // and upgrade to a real 404 when the product does not exist. A backend outage
  // stays 200 so the cataloged routes keep working.
  const appMatch = url.pathname.replace(/\/+$/, '').match(/^\/apps\/(.+)$/);
  if (appMatch && response.status === 200) {
    let slug: string;
    try {
      slug = decodeURIComponent(appMatch[1]);
    } catch {
      // Malformed percent-encoding (e.g. /apps/%E0%A4%A) would throw;
      // treat as unknown slug so the SPA can show "app not found" (200)
      // rather than turning the request into a 500.
      return response;
    }
    const exists = await appExists(API_BASE, slug);
    if (exists === false) return asNotFound(response, null);
  }

  // Oxy is the prerendered default — only FairCoin needs host-specific meta.
  if (brandForHost(url.hostname) !== 'faircoin') return response;

  try {
    const seoData = await fetchSeoData(API_BASE, url.pathname, 'faircoin');
    const meta = resolveSeoOrDefault(seoData, url.pathname, url.hostname);
    const image = productImage ? new URL(productImage, meta.canonical).href : meta.ogImage;
    // A FairCoin document states its own title and description, in its own
    // language. The CMS holds default-language text for one route at a time, so
    // only such an entry replaces them; every other document gets the brand's.
    const keepsOwnCopy =
      (participation !== null || productDocument !== null) &&
      !needsShell &&
      response.status === 200 &&
      (Boolean(locale) || !meta.matchedRoute);
    const rebrand = (value: string) =>
      value.replace(/ \| Oxy$/, barePath === '/' ? '' : ' | FairCoin');
    const rebrandContent = {
      element(el: Element) {
        el.setAttribute('content', rebrand(el.getAttribute('content') ?? ''));
      },
    };
    const setContent = (value: string) => ({
      element(el: Element) {
        el.setAttribute('content', value);
      },
    });
    let titleText = '';
    response = new HTMLRewriter()
      .on('title', {
        element(el) {
          if (!keepsOwnCopy) el.setInnerContent(meta.title);
        },
        text(chunk) {
          if (keepsOwnCopy) {
            titleText += chunk.text;
            chunk.replace(chunk.lastInTextNode ? rebrand(titleText) : '');
            if (chunk.lastInTextNode) titleText = '';
          }
        },
      })
      .on('meta[name="description"]', keepsOwnCopy ? {} : setContent(meta.description))
      .on('meta[property="og:title"]', keepsOwnCopy ? rebrandContent : setContent(meta.title))
      .on('meta[property="og:description"]', keepsOwnCopy ? {} : setContent(meta.description))
      .on('meta[property="og:url"]', setContent(meta.canonical))
      .on('meta[property="og:image"]', setContent(image))
      .on('meta[property="og:image:alt"]', keepsOwnCopy ? rebrandContent : setContent(meta.title))
      .on('meta[property="og:site_name"]', setContent(meta.siteName))
      .on('meta[name="twitter:title"]', keepsOwnCopy ? rebrandContent : setContent(meta.title))
      .on('meta[name="twitter:description"]', keepsOwnCopy ? {} : setContent(meta.description))
      .on('meta[name="twitter:image"]', setContent(image))
      .on('meta[name="twitter:image:alt"]', keepsOwnCopy ? rebrandContent : setContent(meta.title))
      .on('meta[name="twitter:site"], meta[property="og:locale:alternate"]', {
        element(el) {
          el.remove();
        },
      })
      .on('link[hreflang]', {
        element(el) {
          // The alternates of a FairCoin document, at their fairco.in addresses.
          const href = faircoinApexHref(el.getAttribute('href') ?? '');
          if (href) el.setAttribute('href', `https://fairco.in${href}`);
          else el.remove();
        },
      })
      .on('[data-faircoin-participation] a[href]', {
        element(el) {
          const href = faircoinApexHref(el.getAttribute('href') ?? '');
          if (href) el.setAttribute('href', href);
        },
      })
      .on('script#site-identity', {
        element(el) {
          el.setInnerContent(serializeStructuredData(buildSiteIdentity(url.hostname)), {
            html: true,
          });
        },
      })
      // The trail names Oxy's sections; on the FairCoin apex it describes
      // another site.
      .on('script#breadcrumbs', {
        element(el) {
          el.remove();
        },
      })
      .on('link[rel="canonical"]', {
        element(el) {
          el.setAttribute('href', meta.canonical);
        },
      })
      // The prerendered home is Oxy's, including its navigation and hero,
      // and index.html preloads that hero image for every host.
      // On a FairCoin host both are someone else's page, so they never leave
      // the edge — a client-side hide would still download and flash them.
      .on('[data-site-first-paint="home"]', {
        element(el) {
          el.remove();
        },
      })
      .on('link[rel="preload"][as="image"]', {
        element(el) {
          el.remove();
        },
      })
      .transform(response);
    return response;
  } catch (err) {
    // Never let a rewrite error break delivery — serve the original document.
    console.error('[seo-middleware] rewrite failed:', err);
    return response;
  }
};

export { onRequest };
