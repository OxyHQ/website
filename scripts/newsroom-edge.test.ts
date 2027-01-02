import { afterEach, beforeAll, describe, expect, mock, spyOn, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  renderHelpMarkdown,
  renderNewsroomBody,
  renderSEO,
  renderStructuredData,
} from '../src/entry-server';
import type { HelpEdgeRequest, NewsroomEdgeRequest } from '../src/ssr/newsroomEdge';
import type { HelpCmsArticle } from '../src/lib/helpCms';
import { renderHelpArticleDocument } from './help-document';
import { buildHelpArticleRoute } from './help-prerender';
import en from '../src/lib/i18n/locales/en';
import es from '../src/lib/i18n/locales/es';
import { NEWSROOM_FIRST_PAINT_LOGO } from './newsroom-first-paint-logo';
import { renderNewsroomPostDocument } from './newsroom-document';
import { MAX_PROSE_CHARS, appShellDocument } from './prerender-document';
import { buildNewsroomRoutes, type NewsroomApiPost } from './newsroom-prerender';

/**
 * The document a Newsroom post published after a deploy is served at the edge.
 *
 * The edge bundle (`dist-edge/`) is the same document builder and the same
 * React renderers as the build, so what is under test here is the builder, the
 * middleware that calls it, and every way the call can fail. The bundle itself
 * is checked against the build's output on every build, in `prerender.ts`.
 */

const SLUG = 'oxy-turns-14';
const TITLE = 'The social network a twelve-year-old built in 2012 is now called Oxy';
const BODY_SENTENCE = 'He had built it in PHP and MySQL, learning to program as he went.';

const POST: NewsroomApiPost = {
  _id: '6b22dc3cba57d04b8a4eb404',
  title: TITLE,
  slug: SLUG,
  resume: 'The first public version came out on 16 December 2012.',
  description: 'The first public version came out on 16 December 2012.',
  content: `**December 16, 2026.** On a Sunday in 2012 a twelve-year-old put a social network online. ${BODY_SENTENCE}\n\n## Fourteen years later\n\nThat project is Oxy.`,
  coverImage: 'https://cdn.oxy.so/newsroom/oxy-turns-14.png',
  ogImage: 'https://cdn.oxy.so/newsroom/oxy-turns-14-og.png',
  categories: ['Company'],
  tags: [],
  products: [],
  featured: false,
  status: 'published',
  authorUsername: 'nate',
  publishedAt: '2026-12-16T18:45:00.000Z',
  createdAt: '2026-12-16T18:45:00.000Z',
  updatedAt: '2026-12-16T18:45:00.000Z',
  translatedLocales: ['es'],
};

const POST_ES: NewsroomApiPost = {
  ...POST,
  title: 'La red social que un niño de doce años creó en 2012 se llama ahora Oxy',
  resume: 'La primera versión pública salió el 16 de diciembre de 2012.',
  content: 'Hace catorce años, un niño de doce años publicó una red social. Hoy es Oxy.',
};

const LOCALES = [
  { code: 'en', isDefault: true, translationReady: false },
  { code: 'es', translationReady: true },
  { code: 'ca', translationReady: true },
  { code: 'fr', translationReady: false },
];

let indexHtml = '';
beforeAll(async () => {
  indexHtml = await readFile(path.join(import.meta.dir, '..', 'index.html'), 'utf8');
});

const dictionaries = { en, es } as const;

/** What `src/ssr/newsroomEdge.tsx` does, with the sources instead of the bundle. */
async function renderPage(request: NewsroomEdgeRequest): Promise<string> {
  const locale = request.locale;
  const [route] = buildNewsroomRoutes([request.post], locale);
  return renderNewsroomPostDocument({
    appShell: request.appShell,
    route: route!,
    locale,
    copy: locale ? ((dictionaries as Record<string, typeof en>)[locale] ?? en) : en,
    localeSeed: request.localeSeed,
    seoData: request.seoData,
    logo: NEWSROOM_FIRST_PAINT_LOGO,
    renderers: { renderSEO, renderNewsroomBody, renderStructuredData },
  }).html;
}

/** What `src/ssr/newsroomEdge.tsx` does for a CMS help article, with the sources. */
async function renderHelpPage(request: HelpEdgeRequest): Promise<string> {
  const locale = request.locale;
  return renderHelpArticleDocument({
    appShell: request.appShell,
    route: buildHelpArticleRoute(request.article, locale),
    locale,
    copy: locale ? ((dictionaries as Record<string, typeof en>)[locale] ?? en) : en,
    localeSeed: request.localeSeed,
    seoData: request.seoData,
    renderers: { renderSEO, renderMarkdownBody: renderHelpMarkdown, renderStructuredData },
  }).html;
}

const rendererLoads: Array<() => Promise<unknown>> = [];
mock.module('../functions/newsroom-edge', () => ({
  loadNewsroomEdgeRenderer: async () => {
    for (const load of rendererLoads) await load();
    return { renderNewsroomPostPage: renderPage, renderHelpArticlePage: renderHelpPage };
  },
}));
const { onRequest } = await import('../functions/_middleware');

function appShellResponse(html: string): Response {
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': String(new TextEncoder().encode(html).length),
      ETag: '"app-shell"',
      'Content-Security-Policy': "default-src 'self'",
      'X-Frame-Options': 'DENY',
    },
  });
}

const HELP_BODY_SENTENCE = 'Open Security and choose a new password.';
const HELP_ARTICLE: HelpCmsArticle = {
  _id: '6b22dc3cba57d04b8a4eb405',
  slug: 'reset-password',
  title: 'Reset your password',
  summary: 'Set a new password for your Oxy account.',
  content: `## Steps\n\n${HELP_BODY_SENTENCE}`,
  category: null,
  tags: [],
  status: 'published',
  publishedAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-21T10:00:00.000Z',
  translatedLocales: ['es'],
};
const HELP_ARTICLE_ES: HelpCmsArticle = {
  ...HELP_ARTICLE,
  title: 'Restablece tu contraseña',
  summary: 'Define una contraseña nueva para tu cuenta de Oxy.',
  content: '## Pasos\n\nAbre Seguridad y elige una contraseña nueva.',
};

interface Api {
  help?: (slug: string, locale: string | null) => Response;
  post?: (locale: string | null) => Response;
  locales?: () => Response;
  seo?: () => Response;
}

function stubApi(api: Api) {
  return spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL) => {
    const url = new URL(
      typeof input === 'string' ? input : (input as Request).url || String(input),
    );
    if (url.pathname === `/api/newsroom/${SLUG}` || url.pathname === '/api/newsroom/missing') {
      if (url.pathname === '/api/newsroom/missing') return Response.json({}, { status: 404 });
      return (api.post ?? ((locale) => Response.json(locale === 'es' ? POST_ES : POST)))(
        url.searchParams.get('locale'),
      );
    }
    const helpSlug = /^\/api\/help\/([^/]+)$/.exec(url.pathname)?.[1];
    if (helpSlug) {
      const locale = url.searchParams.get('locale');
      return (
        api.help ??
        ((slug, code) =>
          slug === HELP_ARTICLE.slug
            ? Response.json(code === 'es' ? HELP_ARTICLE_ES : HELP_ARTICLE)
            : Response.json({ error: 'Help article not found' }, { status: 404 }))
      )(helpSlug, locale);
    }
    if (url.pathname === '/api/locales') return (api.locales ?? (() => Response.json(LOCALES)))();
    if (url.pathname === '/api/seo') return (api.seo ?? (() => Response.json(null)))();
    return new Response('unexpected', { status: 500 });
  }) as typeof fetch);
}

async function request(pathname: string, host = 'oxy.so') {
  const visited: string[] = [];
  const response = await onRequest({
    request: new Request(`https://${host}${pathname}`),
    env: {},
    next: async (next?: Request) => {
      const requested = next ? new URL(next.url).pathname : pathname;
      visited.push(requested);
      if (requested === '/app-shell') return appShellResponse(appShellDocument(indexHtml));
      return new Response('not found', { status: 404, headers: { 'Content-Type': 'text/html' } });
    },
  } as unknown as Parameters<typeof onRequest>[0]);
  return { response, visited, html: await response.text() };
}

function mockRestoreFetch() {
  (globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.();
}

afterEach(() => {
  mockRestoreFetch();
  rendererLoads.length = 0;
});

describe('renderNewsroomPostDocument', () => {
  test('writes the head, the article and the bootstrap a crawler needs', async () => {
    const html = await renderPage({
      appShell: appShellDocument(indexHtml),
      post: POST,
      localeSeed: LOCALES,
      seoData: null,
    });
    expect(html).toContain(`<title data-static-seo>${TITLE} | Oxy</title>`);
    expect(html).toContain('<meta data-static-seo name="description" content="The first public');
    expect(html).toContain(`<meta data-static-seo property="og:title" content="${TITLE} | Oxy"`);
    expect(html).toContain(
      'property="og:image" content="https://cdn.oxy.so/newsroom/oxy-turns-14-og.png"',
    );
    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('property="article:published_time" content="2026-12-16T18:45:00.000Z"');
    expect(html).toContain('rel="canonical" href="https://oxy.so/newsroom/oxy-turns-14/"');
    // The post is translated into Spanish only: that is the whole hreflang set.
    expect(html).toContain('hreflang="es" href="https://oxy.so/es/newsroom/oxy-turns-14/"');
    expect(html).toContain('hreflang="x-default" href="https://oxy.so/newsroom/oxy-turns-14/"');
    expect(html).not.toContain('hreflang="ca"');
    expect(html).toContain('"@type":"NewsArticle"');
    expect(html).toContain('<template id="newsroom-post-bootstrap">');
    expect(html).toContain('data-prerender-kind="newsroom-post"');
    expect(html).toContain(BODY_SENTENCE);
    expect(html).toContain('<h2');
    expect(html).toContain('<html lang="en"');
    // The shell's own title and description are gone, not doubled.
    expect(html.match(/<title\b/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
  });

  test('a translated mirror is in its language and names itself canonical', async () => {
    const html = await renderPage({
      appShell: appShellDocument(indexHtml),
      post: POST_ES,
      locale: 'es',
      localeSeed: LOCALES,
      seoData: null,
    });
    expect(html).toContain('<html lang="es"');
    expect(html).toContain('La red social que un niño de doce años');
    expect(html).toContain('rel="canonical" href="https://oxy.so/es/newsroom/oxy-turns-14/"');
    expect(html).toContain(es.footer.columns.products);
  });

  test('a locale the post is not translated into names the default URL canonical', async () => {
    const html = await renderPage({
      appShell: appShellDocument(indexHtml),
      post: POST,
      locale: 'ca' as never,
      localeSeed: LOCALES,
      seoData: null,
    });
    expect(html).toContain('rel="canonical" href="https://oxy.so/newsroom/oxy-turns-14/"');
    expect(html).not.toContain('hreflang="ca"');
  });

  test('is the document the build writes for the same post and shell', async () => {
    const [route] = buildNewsroomRoutes([POST]);
    const first = renderNewsroomPostDocument({
      appShell: appShellDocument(indexHtml),
      route: route!,
      copy: en,
      localeSeed: LOCALES,
      seoData: null,
      logo: NEWSROOM_FIRST_PAINT_LOGO,
      renderers: { renderSEO, renderNewsroomBody, renderStructuredData },
    });
    expect(first.html).toBe(
      await renderPage({
        appShell: appShellDocument(indexHtml),
        post: POST,
        localeSeed: LOCALES,
        seoData: null,
      }),
    );
    expect(first.capped).toBe(false);
  });

  test('cuts an article that is longer than a document may carry, and says so', () => {
    const [route] = buildNewsroomRoutes([
      { ...POST, content: `${'A paragraph of prose.\n\n'.repeat(MAX_PROSE_CHARS / 10)}` },
    ]);
    const { capped } = renderNewsroomPostDocument({
      appShell: appShellDocument(indexHtml),
      route: route!,
      copy: en,
      localeSeed: LOCALES,
      seoData: null,
      logo: NEWSROOM_FIRST_PAINT_LOGO,
      renderers: { renderSEO, renderNewsroomBody, renderStructuredData },
    });
    expect(capped).toBe(true);
  });
});

describe('Pages middleware: a Newsroom post published after the deploy', () => {
  test('is served as a complete document, with the shell’s headers and no stale validators', async () => {
    stubApi({});
    const { response, html } = await request(`/newsroom/${SLUG}/`);
    expect(response.status).toBe(200);
    expect(html).toContain(`<title data-static-seo>${TITLE} | Oxy</title>`);
    expect(html).toContain('property="og:image"');
    expect(html).toContain(BODY_SENTENCE);
    expect(response.headers.get('Content-Type')).toContain('text/html');
    expect(response.headers.get('Content-Security-Policy')).toBe("default-src 'self'");
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
    expect(response.headers.get('ETag')).toBeNull();
    expect(response.headers.get('Content-Length')).toBeNull();
  });

  test('is served in the locale it is translated into', async () => {
    stubApi({});
    const { response, html } = await request(`/es/newsroom/${SLUG}/`);
    expect(response.status).toBe(200);
    expect(html).toContain('<html lang="es"');
    expect(html).toContain('La red social que un niño de doce años');
    expect(html).toContain('rel="canonical" href="https://oxy.so/es/newsroom/oxy-turns-14/"');
  });

  test('keeps the Oxy inline scripts of the shell, which the CSP hashes', async () => {
    stubApi({});
    const shell = appShellDocument(indexHtml);
    const { html } = await request(`/newsroom/${SLUG}/`);
    const inline = (document: string) =>
      [...document.matchAll(/<script(?![^>]*\ssrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)]
        .map((match) => match[1])
        .filter((body) => body?.trim());
    expect(inline(html)).toEqual(inline(shell));
  });

  test('a post that does not exist is still a 404', async () => {
    stubApi({});
    const { response } = await request('/newsroom/missing/');
    expect(response.status).toBe(404);
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  test('a document the build wrote passes through untouched, with no API calls', async () => {
    const fetchSpy = stubApi({});
    const prerendered = '<template id="newsroom-post-bootstrap"></template>';
    const response = await onRequest({
      request: new Request(`https://oxy.so/newsroom/${SLUG}/`),
      env: {},
      next: async () =>
        new Response(prerendered, { status: 200, headers: { 'Content-Type': 'text/html' } }),
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(await response.text()).toBe(prerendered);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  for (const [name, api] of [
    ['the API fails', { post: () => new Response('boom', { status: 502 }) }],
    ['the API returns something that is not a post', { post: () => Response.json({ ok: 1 }) }],
    ['the locales cannot be read', { locales: () => new Response('boom', { status: 500 }) }],
  ] satisfies Array<[string, Api]>) {
    test(`stays the shell, never an error, when ${name}`, async () => {
      stubApi(api);
      const { response, html } = await request(`/newsroom/${SLUG}/`);
      expect(response.status).toBe(200);
      expect(html).toBe(appShellDocument(indexHtml));
    });
  }

  test('stays the shell when the renderer throws', async () => {
    stubApi({});
    rendererLoads.push(async () => {
      throw new Error('renderer unavailable');
    });
    const error = spyOn(console, 'error').mockImplementation(() => undefined);
    const { response, html } = await request(`/newsroom/${SLUG}/`);
    error.mockRestore();
    expect(response.status).toBe(200);
    expect(html).toBe(appShellDocument(indexHtml));
  });

  test('stays the shell for a locale the build would not have mirrored', async () => {
    stubApi({});
    const { html } = await request(`/fr/newsroom/${SLUG}/`);
    expect(html).toBe(appShellDocument(indexHtml));
  });

  test('fairco.in keeps the shell', async () => {
    stubApi({});
    const { html } = await request(`/newsroom/${SLUG}/`, 'fairco.in');
    expect(html).not.toContain('data-prerender-kind="newsroom-post"');
  });
});

describe('Pages middleware: a CMS help article published after the deploy', () => {
  test('is served as a complete, indexable document with the address of the team', async () => {
    stubApi({});
    const { response, html } = await request('/help/reset-password/');
    expect(response.status).toBe(200);
    expect(html).toContain('<title data-static-seo>Reset your password | Oxy</title>');
    expect(html).toContain('name="description" content="Set a new password for your Oxy account."');
    expect(html).toContain('rel="canonical" href="https://oxy.so/help/reset-password/"');
    // Translated into Spanish only: that is the whole hreflang set.
    expect(html).toContain('hreflang="es" href="https://oxy.so/es/help/reset-password/"');
    expect(html).toContain('hreflang="x-default" href="https://oxy.so/help/reset-password/"');
    expect(html).not.toContain('hreflang="ca"');
    expect(html).not.toContain('content="noindex');
    expect(html).toContain('<h1');
    expect(html).toContain(HELP_BODY_SENTENCE);
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('data-prerender-kind="help-article"');
    expect(html).toContain('<template id="help-article-bootstrap">');
    expect(html).toContain('data-support-email');
    expect(html).toContain('>support@oxy.so</a>');
    expect(response.headers.get('Content-Security-Policy')).toBe("default-src 'self'");
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
    expect(response.headers.get('ETag')).toBeNull();
  });

  test('is served in the language it is translated into', async () => {
    stubApi({});
    const { response, html } = await request('/es/help/reset-password/');
    expect(response.status).toBe(200);
    expect(html).toContain('<html lang="es"');
    expect(html).toContain('<title data-static-seo>Restablece tu contraseña | Oxy</title>');
    expect(html).toContain('rel="canonical" href="https://oxy.so/es/help/reset-password/"');
    expect(html).toContain('Abre Seguridad y elige una contraseña nueva.');
    expect(html).toContain(es.footer.columns.products);
  });

  test('a language it is not translated into is sent to the default-language address', async () => {
    stubApi({});
    const { response } = await request('/ca/help/reset-password/');
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('https://oxy.so/help/reset-password/');
  });

  test('a draft and an unknown slug are a 404, never a page', async () => {
    stubApi({});
    // The API answers a draft exactly as it answers a slug that does not exist.
    for (const slug of ['secret-plans', 'nothing-here']) {
      const { response, html } = await request(`/help/${slug}/`);
      expect(response.status).toBe(404);
      expect(html).not.toContain('data-prerender-kind="help-article"');
    }
  });

  test('a draft the API hands over anyway is never rendered', async () => {
    stubApi({ help: () => Response.json({ ...HELP_ARTICLE, status: 'draft' }) });
    const { response, html } = await request('/help/reset-password/');
    expect(html).not.toContain(HELP_BODY_SENTENCE);
    expect(response.status).toBe(503);
  });

  test('an outage is a 503 nobody caches, never a 404 that de-indexes a real article', async () => {
    stubApi({ help: () => new Response('boom', { status: 502 }) });
    const { response } = await request('/help/reset-password/');
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Retry-After')).toBe('120');
  });

  test('is a 503, not a broken page, when the locales cannot be read or the renderer throws', async () => {
    stubApi({ locales: () => new Response('boom', { status: 500 }) });
    expect((await request('/help/reset-password/')).response.status).toBe(503);
    mockRestoreFetch();
    stubApi({});
    rendererLoads.push(async () => {
      throw new Error('renderer unavailable');
    });
    const error = spyOn(console, 'error').mockImplementation(() => undefined);
    expect((await request('/help/reset-password/')).response.status).toBe(503);
    error.mockRestore();
  });

  test('a language the site does not have, a two-segment path and fairco.in are left alone', async () => {
    const fetchSpy = stubApi({});
    expect((await request('/xx/help/reset-password/')).response.status).toBe(404);
    expect((await request('/help/account/reset-password/')).response.status).toBe(404);
    expect((await request('/help/reset-password/', 'fairco.in')).response.status).toBe(404);
    const helpCalls = fetchSpy.mock.calls.filter(([input]) =>
      String(typeof input === 'string' ? input : (input as Request).url).includes('/api/help/'),
    );
    expect(helpCalls).toHaveLength(0);
  });

  test('a document the build wrote passes through untouched, with no API calls', async () => {
    const fetchSpy = stubApi({});
    const prerendered = '<meta data-prerender-kind="help-article">';
    const response = await onRequest({
      request: new Request('https://oxy.so/help/reset-password/'),
      env: {},
      next: async () =>
        new Response(prerendered, { status: 200, headers: { 'Content-Type': 'text/html' } }),
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(await response.text()).toBe(prerendered);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('renderHelpArticleDocument', () => {
  test('is the document the build writes for the same article and shell', async () => {
    const route = buildHelpArticleRoute(HELP_ARTICLE);
    const built = renderHelpArticleDocument({
      appShell: appShellDocument(indexHtml),
      route,
      copy: en,
      localeSeed: LOCALES,
      seoData: null,
      renderers: { renderSEO, renderMarkdownBody: renderHelpMarkdown, renderStructuredData },
    });
    expect(built.html).toBe(
      await renderHelpPage({
        appShell: appShellDocument(indexHtml),
        article: HELP_ARTICLE,
        localeSeed: LOCALES,
        seoData: null,
      }),
    );
    expect(built.capped).toBe(false);
    expect(route.url).toBe('/help/reset-password');
    expect(buildHelpArticleRoute(HELP_ARTICLE_ES, 'es').url).toBe('/es/help/reset-password');
  });

  test('an untranslated article has no alternates and a summary-less one has a description', () => {
    const route = buildHelpArticleRoute({
      ...HELP_ARTICLE,
      summary: '',
      translatedLocales: [],
      content: `${'Word '.repeat(60)}end.`,
    });
    expect(route.seo.translatedLocales).toEqual(['en']);
    expect(route.seo.description.length).toBeGreaterThan(40);
    expect(route.seo.description.length).toBeLessThanOrEqual(161);
  });

  test('cuts an article that is longer than a document may carry, and says so', () => {
    const { capped } = renderHelpArticleDocument({
      appShell: appShellDocument(indexHtml),
      route: buildHelpArticleRoute({
        ...HELP_ARTICLE,
        content: `${'A paragraph of prose.\n\n'.repeat(MAX_PROSE_CHARS / 10)}`,
      }),
      copy: en,
      localeSeed: LOCALES,
      seoData: null,
      renderers: { renderSEO, renderMarkdownBody: renderHelpMarkdown, renderStructuredData },
    });
    expect(capped).toBe(true);
  });
});
