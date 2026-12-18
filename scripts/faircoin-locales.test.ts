import { expect, test } from 'bun:test';
import { onRequest } from '../functions/_middleware';
import { renderSEO } from '../src/entry-server';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { buildSitemapXml } from './sitemap';
import { localizedSeoCopy } from './localized-seo';
import en from '../src/lib/i18n/locales/en';
import { FAIRCOIN_TRANSLATION_LOCALES } from '../src/lib/faircoin-locales';

const LOCALES = [
  { code: 'en', isDefault: true, translationReady: false },
  { code: 'es', translationReady: true },
  { code: 'ca', translationReady: true },
  { code: 'de', translationReady: true },
];

async function request(url: string) {
  const fetched: string[] = [];
  const response = await onRequest({
    request: new Request(url),
    env: {},
    next: async (req?: Request) => {
      fetched.push(new URL(req?.url ?? url).pathname);
      return new Response('asset', { headers: { 'Content-Type': 'text/plain' } });
    },
  } as unknown as Parameters<typeof onRequest>[0]);
  return { response, fetched };
}

test('a language FairCoin is not written in 301s to the English page', async () => {
  for (const [from, to] of [
    ['https://fairco.in/de/', 'https://fairco.in/'],
    ['https://fairco.in/de', 'https://fairco.in/'],
    ['https://fairco.in/en/', 'https://fairco.in/'],
    ['https://fairco.in/de/wallet/?a=1', 'https://fairco.in/wallet/?a=1'],
    ['https://fairco.in/de/participate/', 'https://fairco.in/participate/'],
    ['https://fairco.in/es/buy/', 'https://fairco.in/buy/'],
    ['https://oxy.so/de/faircoin/', 'https://oxy.so/faircoin/'],
  ]) {
    const { response } = await request(from!);
    expect({ from, status: response.status, to: response.headers.get('Location') }).toEqual({
      from,
      status: 301,
      to: to!,
    });
  }
});

test('the languages FairCoin is written in are served, not redirected', async () => {
  for (const [url, document] of [
    ['https://fairco.in/es/', '/es/faircoin/'],
    ['https://fairco.in/ca/wallet/', '/ca/faircoin/wallet/'],
    ['https://fairco.in/es/pilot/', '/es/faircoin/pilot/'],
  ]) {
    const { response, fetched } = await request(url!);
    expect(response.status).toBe(200);
    expect(fetched).toEqual([document!]);
  }
  // Oxy's own locale pages are none of this rule's business.
  expect((await request('https://oxy.so/de/pricing/')).response.status).toBe(200);
});

test('only translated FairCoin pages have locale mirrors', () => {
  expect(hasLocalizedVariants('/faircoin', 'es')).toBe(true);
  expect(hasLocalizedVariants('/faircoin/wallet', 'ca')).toBe(true);
  expect(hasLocalizedVariants('/faircoin', 'de')).toBe(false);
  expect(hasLocalizedVariants('/faircoin/buy', 'es')).toBe(false);
});

test('each language has its own title and description', () => {
  const titles = ['en', 'es', 'ca'].map(
    (locale) => localizedSeoCopy('/faircoin', en, locale)!.title,
  );
  expect(new Set(titles).size).toBe(3);
});

test('a FairCoin head self-canonicalizes at its fairco.in address', () => {
  const previous = globalThis.window;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { hostname: 'fairco.in' } },
  });
  try {
    const { head } = renderSEO(
      { title: 'FairCoin', description: 'd', canonicalPath: '/faircoin' },
      null,
      { locale: 'es', locales: LOCALES },
    );
    expect(head).toContain('rel="canonical" href="https://fairco.in/es/"');
    const alternates = [...head.matchAll(/hrefLang="([^"]+)" href="([^"]+)"/gi)].map((match) => [
      match[1],
      match[2],
    ]);
    expect(alternates).toEqual([
      ['en', 'https://fairco.in/'],
      ['es', 'https://fairco.in/es/'],
      ['ca', 'https://fairco.in/ca/'],
      ['x-default', 'https://fairco.in/'],
    ]);
  } finally {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: previous });
  }
});

test('the fairco.in sitemap lists each translation with its alternates', () => {
  const xml = buildSitemapXml(
    [
      { path: '/', changefreq: 'monthly', priority: 0.8 },
      { path: '/buy', changefreq: 'monthly', priority: 0.6 },
    ],
    {
      siteUrl: 'https://fairco.in',
      defaultLocale: 'en',
      localeCodes: ['es', 'ca'],
      appRoute: (route) => (route === '/' ? '/faircoin' : `/faircoin${route}`),
      listTranslations: true,
    },
  );
  expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])).toEqual([
    'https://fairco.in/',
    'https://fairco.in/es/',
    'https://fairco.in/ca/',
    'https://fairco.in/buy/',
  ]);
  expect(xml.match(/hreflang="x-default" href="https:\/\/fairco\.in\/"/g)).toHaveLength(3);
});

test('a fairco.in document keeps its translated head; the app shell gets the brand’s', async () => {
  const head = (title: string) =>
    `<html><head><title>${title}</title><meta property="og:title" content="${title}"></head><body></body></html>`;
  const html = (body: string, status = 200) =>
    new Response(body, { status, headers: { 'Content-Type': 'text/html' } });
  const titles: string[] = [];
  const previousFetch = globalThis.fetch;
  const previousRewriter = (globalThis as Record<string, unknown>).HTMLRewriter;
  // Bun ships HTMLRewriter, the same API the Pages runtime provides.
  expect(typeof previousRewriter).toBe('function');
  globalThis.fetch = (async () => Response.json(null)) as unknown as typeof fetch;
  try {
    for (const missing of [false, true]) {
      const response = await onRequest({
        request: new Request('https://fairco.in/es/'),
        env: {},
        next: async (req?: Request) => {
          const path = new URL(req?.url ?? 'https://fairco.in/es/').pathname;
          if (path === '/app-shell') return html(head('Oxy'));
          if (path === '/es/faircoin/' && missing) return html(head('Missing'), 404);
          return html(head('Moneda ética | Oxy'));
        },
      } as unknown as Parameters<typeof onRequest>[0]);
      titles.push(/<title>([^<]*)<\/title>/.exec(await response.text())![1]!);
    }
  } finally {
    globalThis.fetch = previousFetch;
  }
  expect(titles).toEqual([
    'Moneda ética',
    'FairCoin (Fair Coin) — Ethical, Community-Run Digital Currency',
  ]);
});

test('every wallet demo label is translated in each FairCoin language', async () => {
  const labels = (dictionary: unknown) =>
    (dictionary as { faircoinDemo: Record<string, string> }).faircoinDemo;
  const english = labels(en);
  for (const code of FAIRCOIN_TRANSLATION_LOCALES) {
    const translated = labels((await import(`../src/lib/i18n/locales/${code}.ts`)).default);
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
    // Only a label that is the same word in both languages may match English.
    const same = Object.keys(english).filter((key) => translated[key] === english[key]);
    expect({ code, same }).toEqual({
      code,
      same: ['demoBadge', 'pocketMain', 'pocketMainBadge', 'feeNormal'].filter((key) =>
        same.includes(key),
      ),
    });
  }
});
