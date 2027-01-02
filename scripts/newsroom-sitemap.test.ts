import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { onRequest } from '../functions/sitemap-newsroom.xml';
import { newsroomSitemapXml } from '../functions/newsroom-sitemap';
import {
  buildNewsroomSitemapXml,
  MAX_SITEMAP_URLS,
  newsroomSitemapEntries,
  type NewsroomSitemapPost,
} from './newsroom-sitemap';

/* The Newsroom sitemap is written per request from the CMS, so that an article
   published after a deploy is listed, an edited one is re-dated and an
   unpublished one is gone — without a build. These are its rules. */

const SITE = 'https://oxy.so';

const CLIMATE: NewsroomSitemapPost = {
  slug: 'climate-2050-internet-that-wastes-less',
  publishedAt: '2027-01-02T00:00:00.000Z',
  updatedAt: '2027-01-02T05:15:21.018Z',
  translations: [{ locale: 'es', updatedAt: '2027-01-02T05:20:00.000Z' }],
};
const UNTRANSLATED: NewsroomSitemapPost = {
  slug: 'oxy-principles',
  publishedAt: '2026-02-05T00:00:00.000Z',
  updatedAt: '2026-08-22T15:54:32.691Z',
  translations: [],
};

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

describe('which URLs the Newsroom sitemap lists', () => {
  test('lists a post and its translation as their own URLs, with reciprocal alternates', () => {
    const xml = buildNewsroomSitemapXml([CLIMATE], { siteUrl: SITE, readyLocales: ['es', 'ca'] });
    expect(locs(xml)).toEqual([
      'https://oxy.so/newsroom/',
      'https://oxy.so/es/newsroom/',
      'https://oxy.so/ca/newsroom/',
      'https://oxy.so/newsroom/climate-2050-internet-that-wastes-less/',
      'https://oxy.so/es/newsroom/climate-2050-internet-that-wastes-less/',
    ]);
    // Both URLs of the post say the same thing about each other.
    const alternates = [
      'hreflang="en" href="https://oxy.so/newsroom/climate-2050-internet-that-wastes-less/"',
      'hreflang="es" href="https://oxy.so/es/newsroom/climate-2050-internet-that-wastes-less/"',
      'hreflang="x-default" href="https://oxy.so/newsroom/climate-2050-internet-that-wastes-less/"',
    ];
    const blocks = xml.split('<url>').filter((block) => block.includes('climate-2050'));
    expect(blocks).toHaveLength(2);
    for (const block of blocks)
      for (const alternate of alternates) expect(block).toContain(alternate);
    expect(xml).not.toContain('/ca/newsroom/climate-2050');
  });

  test('an untranslated post is one URL with no alternates and no locale mirror', () => {
    const xml = buildNewsroomSitemapXml([UNTRANSLATED], { siteUrl: SITE, readyLocales: ['es'] });
    const block = xml.split('<url>').find((part) => part.includes('oxy-principles'))!;
    expect(block).not.toContain('xhtml:link');
    expect(locs(xml)).not.toContain('https://oxy.so/es/newsroom/oxy-principles/');
  });

  test('a translation into a locale that is not translation-ready is not listed', () => {
    const xml = buildNewsroomSitemapXml(
      [{ ...CLIMATE, translations: [{ locale: 'es' }, { locale: 'de' }] }],
      { siteUrl: SITE, readyLocales: ['es'] },
    );
    expect(xml).toContain('/es/newsroom/climate-2050');
    expect(xml).not.toContain('/de/');
  });

  test('never lists the default locale as a prefixed mirror', () => {
    const xml = buildNewsroomSitemapXml(
      [{ ...CLIMATE, translations: [{ locale: 'en' }, { locale: 'es' }] }],
      { siteUrl: SITE, readyLocales: ['en', 'es'] },
    );
    expect(xml).not.toContain('/en/');
  });

  test('lists a slug once', () => {
    const entries = newsroomSitemapEntries([CLIMATE, CLIMATE, UNTRANSLATED], ['es']);
    expect(entries.map((entry) => entry.path)).toEqual([
      '/newsroom',
      '/newsroom/climate-2050-internet-that-wastes-less',
      '/newsroom/oxy-principles',
    ]);
  });

  test('an empty Newsroom is still a valid sitemap with the listing', () => {
    const xml = buildNewsroomSitemapXml([], { siteUrl: SITE, readyLocales: ['es'] });
    expect(locs(xml)).toEqual(['https://oxy.so/newsroom/', 'https://oxy.so/es/newsroom/']);
    expect(xml).not.toContain('<lastmod>');
  });
});

describe('how the Newsroom sitemap dates a URL', () => {
  const lastmodOf = (xml: string, loc: string) =>
    xml
      .split('<url>')
      .find((block) => block.includes(`<loc>${loc}</loc>`))
      ?.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];

  test('uses updatedAt, and publishedAt when there is none', () => {
    const xml = buildNewsroomSitemapXml(
      [
        { slug: 'edited', publishedAt: '2026-02-05T00:00:00Z', updatedAt: '2026-08-22T15:54:32Z' },
        { slug: 'never-edited', publishedAt: '2026-03-01T00:00:00Z', updatedAt: null },
        { slug: 'no-field', publishedAt: '2026-03-02T00:00:00Z' },
      ],
      { siteUrl: SITE, readyLocales: [] },
    );
    expect(lastmodOf(xml, 'https://oxy.so/newsroom/edited/')).toBe('2026-08-22');
    expect(lastmodOf(xml, 'https://oxy.so/newsroom/never-edited/')).toBe('2026-03-01');
    expect(lastmodOf(xml, 'https://oxy.so/newsroom/no-field/')).toBe('2026-03-02');
  });

  test('a later edit to a translation moves the post, the build time never does', () => {
    const xml = buildNewsroomSitemapXml(
      [
        {
          slug: 'p',
          publishedAt: '2026-02-05T00:00:00Z',
          updatedAt: '2026-02-06T00:00:00Z',
          translations: [{ locale: 'es', updatedAt: '2026-05-01T09:00:00Z' }],
        },
      ],
      { siteUrl: SITE, readyLocales: ['es'] },
    );
    expect(lastmodOf(xml, 'https://oxy.so/newsroom/p/')).toBe('2026-05-01');
    expect(lastmodOf(xml, 'https://oxy.so/es/newsroom/p/')).toBe('2026-05-01');
  });

  test('a translation into a locale with no pages does not re-date the post', () => {
    const xml = buildNewsroomSitemapXml(
      [
        {
          slug: 'p',
          publishedAt: '2026-02-05T00:00:00Z',
          updatedAt: '2026-02-06T00:00:00Z',
          translations: [{ locale: 'de', updatedAt: '2026-05-01T09:00:00Z' }],
        },
      ],
      { siteUrl: SITE, readyLocales: ['es'] },
    );
    expect(lastmodOf(xml, 'https://oxy.so/newsroom/p/')).toBe('2026-02-06');
  });

  test('the listing is as new as its newest article, and the file is newest first', () => {
    const xml = buildNewsroomSitemapXml([UNTRANSLATED, CLIMATE], {
      siteUrl: SITE,
      readyLocales: ['es'],
    });
    expect(lastmodOf(xml, 'https://oxy.so/newsroom/')).toBe('2027-01-02');
    expect(
      locs(xml).indexOf('https://oxy.so/newsroom/climate-2050-internet-that-wastes-less/'),
    ).toBeLessThan(locs(xml).indexOf('https://oxy.so/newsroom/oxy-principles/'));
  });

  test('is the same bytes for the same data, whatever order it arrives in', () => {
    const options = { siteUrl: SITE, readyLocales: ['es'] };
    expect(buildNewsroomSitemapXml([CLIMATE, UNTRANSLATED], options)).toBe(
      buildNewsroomSitemapXml([UNTRANSLATED, CLIMATE], options),
    );
  });
});

describe('the size of the Newsroom sitemap', () => {
  test('refuses to write a file over the protocol limit instead of dropping posts', () => {
    const posts = Array.from({ length: MAX_SITEMAP_URLS }, (_, index) => ({
      slug: `post-${index}`,
      publishedAt: '2026-01-01T00:00:00Z',
    }));
    expect(() => buildNewsroomSitemapXml(posts, { siteUrl: SITE, readyLocales: [] })).toThrow(
      /over the 50000/,
    );
  });

  test('counts the locale URLs too', () => {
    const posts = Array.from({ length: 20_000 }, (_, index) => ({
      slug: `post-${index}`,
      publishedAt: '2026-01-01T00:00:00Z',
      translations: [{ locale: 'es' }, { locale: 'ca' }],
    }));
    expect(() =>
      buildNewsroomSitemapXml(posts, { siteUrl: SITE, readyLocales: ['es', 'ca'] }),
    ).toThrow();
  });
});

/* ── The edge: what it asks the API, and how it fails ──────────────────── */

const LOCALES = [
  { code: 'en', isDefault: true, translationReady: false },
  { code: 'es', translationReady: true },
  { code: 'ca', translationReady: true },
  { code: 'fr', translationReady: false },
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** A fake API: `pages` are served in order by cursor. */
function fakeApi(
  pages: ReadonlyArray<{ entries: NewsroomSitemapPost[]; next: string | null }>,
  options: { failPage?: number; locales?: unknown; localesStatus?: number } = {},
) {
  const requested: string[] = [];
  const spy = spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    requested.push(`${url.pathname}${url.search}`);
    if (url.pathname === '/api/locales') {
      return json(options.locales ?? LOCALES, options.localesStatus ?? 200);
    }
    const after = url.searchParams.get('after');
    const index = after ? Number(after.replace('cursor-', '')) : 0;
    if (options.failPage === index) return new Response('boom', { status: 500 });
    return json(pages[index]);
  }) as typeof fetch);
  return { requested, spy };
}

afterEach(() => {
  spyOn(globalThis, 'fetch').mockRestore();
});

describe('the edge function', () => {
  test('follows the API cursor across every page, so no article is cut off', async () => {
    const page = (slugs: string[], next: string | null) => ({
      entries: slugs.map((slug) => ({ slug, publishedAt: '2026-01-01T00:00:00Z' })),
      next,
    });
    const api = fakeApi([
      page(['a', 'b'], 'cursor-1'),
      page(['c', 'd'], 'cursor-2'),
      page(['e'], null),
    ]);
    const xml = await newsroomSitemapXml('https://api.test');
    for (const slug of ['a', 'b', 'c', 'd', 'e']) expect(xml).toContain(`/newsroom/${slug}/`);
    expect(api.requested.filter((path) => path.startsWith('/api/newsroom-sitemap'))).toEqual([
      '/api/newsroom-sitemap',
      '/api/newsroom-sitemap?after=cursor-1',
      '/api/newsroom-sitemap?after=cursor-2',
    ]);
  });

  test('takes the locales from the API: only translation-ready ones get a mirror', async () => {
    fakeApi([{ entries: [CLIMATE], next: null }]);
    const xml = await newsroomSitemapXml('https://api.test');
    expect(xml).toContain('https://oxy.so/es/newsroom/climate-2050-internet-that-wastes-less/');
    expect(xml).not.toContain('/fr/');
    expect(xml).not.toContain('/ca/newsroom/climate');
  });

  test('a post published since the last deploy is in the next request', async () => {
    fakeApi([{ entries: [UNTRANSLATED], next: null }]);
    expect(await newsroomSitemapXml('https://api.test')).not.toContain('climate-2050');
    spyOn(globalThis, 'fetch').mockRestore();
    fakeApi([{ entries: [CLIMATE, UNTRANSLATED], next: null }]);
    expect(await newsroomSitemapXml('https://api.test')).toContain('climate-2050');
  });

  async function serve(host = 'oxy.so', method = 'GET') {
    const work: Promise<unknown>[] = [];
    const response = await onRequest({
      request: new Request(`https://${host}/sitemap-newsroom.xml`, { method }),
      waitUntil: (promise: Promise<unknown>) => work.push(promise),
    } as unknown as Parameters<typeof onRequest>[0]);
    await Promise.all(work);
    return response;
  }

  test('serves XML that is revalidated, not a stale document', async () => {
    fakeApi([{ entries: [CLIMATE], next: null }]);
    const response = await serve();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/xml; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(await response.text()).toContain('<urlset');
  });

  for (const failure of [
    ['a page of the API failing', { failPage: 1 }],
    ['the locale list failing', { localesStatus: 503 }],
    ['the locale list not being a list', { locales: { error: 'x' } }],
  ] as const) {
    test(`is a 503 that is not cached on ${failure[0]}, never a shorter file`, async () => {
      fakeApi(
        [
          { entries: [CLIMATE], next: 'cursor-1' },
          { entries: [UNTRANSLATED], next: null },
        ],
        failure[1],
      );
      const error = spyOn(console, 'error').mockImplementation(() => {});
      const response = await serve();
      error.mockRestore();
      expect(response.status).toBe(503);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.text()).not.toContain('<urlset');
    });
  }

  test('is a 503 when the API is unreachable', async () => {
    spyOn(globalThis, 'fetch').mockImplementation((async () => {
      throw new Error('network');
    }) as unknown as typeof fetch);
    const error = spyOn(console, 'error').mockImplementation(() => {});
    const response = await serve();
    error.mockRestore();
    expect(response.status).toBe(503);
  });

  test('fairco.in has no Newsroom to announce', async () => {
    const api = fakeApi([{ entries: [CLIMATE], next: null }]);
    expect((await serve('fairco.in')).status).toBe(404);
    expect(api.requested).toEqual([]);
  });

  test('answers HEAD and refuses a write', async () => {
    fakeApi([{ entries: [CLIMATE], next: null }]);
    expect((await serve('oxy.so', 'HEAD')).status).toBe(200);
    expect((await serve('oxy.so', 'POST')).status).toBe(405);
  });
});
