import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, expect, spyOn, test } from 'bun:test';
import { onRequest } from '../functions/_middleware';
import { renderSEO } from '../src/entry-server';
import { faircoinCopy } from '../src/components/faircoin/copy/dictionaries';
import { FAIRCOIN_APP_SEO } from '../src/lib/faircoin-app-seo';
import { faircoinAppDocument, faircoinLegacyTarget } from '../src/lib/faircoin-routes';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { checkFaircoinSitemap, documentProblems, sitemapLocations } from './faircoin-sitemap-guard';

type Context = Parameters<typeof onRequest>[0];

const html = { 'Content-Type': 'text/html' };

async function request(url: string, next: (request?: Request) => Promise<Response>) {
  return onRequest({ request: new Request(url), env: {}, next } as unknown as Context);
}

const noLookup = async () => {
  throw new Error('a redirect never reaches the asset lookup');
};

test('the oxy.so address of every FairCoin page reaches its fairco.in URL in one permanent hop', async () => {
  const cases: ReadonlyArray<readonly [from: string, to: string]> = [
    ['/faircoin', '/'],
    ['/faircoin/', '/'],
    ['/es/faircoin/', '/es/'],
    ['/ca/faircoin', '/ca/'],
    ['/faircoin/bridge/', '/bridge/'],
    ['/faircoin/buy', '/buy/'],
    ['/faircoin/wallet/', '/wallet/'],
    ['/faircoin/unwrap/', '/unwrap/'],
    ['/faircoin/redeem/', '/redeem/'],
    ['/faircoin/participate/', '/participate/'],
    ['/faircoin/pilot/', '/pilot/'],
    // A page written in the language keeps it.
    ['/es/faircoin/wallet/', '/es/wallet/'],
    ['/ca/faircoin/pilot/', '/ca/pilot/'],
    ['/es/faircoin/bridge/', '/es/bridge/'],
    ['/faircoin/bridge/deposit/', '/bridge/deposit/'],
    ['/es/faircoin/bridge/deposit', '/es/bridge/deposit/'],
    ['/ca/faircoin/bridge/deposit/', '/ca/bridge/deposit/'],
    ['/ca/faircoin/bridge', '/ca/bridge/'],
    ['/es/faircoin/participate', '/es/participate/'],
    ['/es/faircoin/buy/', '/es/buy/'],
    ['/ca/faircoin/buy', '/ca/buy/'],
    // A page with no copy in the language goes to the English one directly:
    // `/es/unwrap/` would itself redirect to `/unwrap/`.
    ['/es/faircoin/unwrap/', '/unwrap/'],
    // A language FairCoin is not written in, and the default language's own prefix.
    ['/fr/faircoin/', '/'],
    ['/en/faircoin/buy/', '/buy/'],
  ];
  for (const [from, to] of cases) {
    const result = await request(`https://fairco.in${from}?ref=nav`, noLookup);
    expect(result.status).toBe(301);
    expect(result.headers.get('Location')).toBe(`https://fairco.in${to}?ref=nav`);
    // The target is final: it is not itself a legacy address.
    expect(faircoinLegacyTarget(to)).toBeNull();
    if (to.startsWith('/es/') || to.startsWith('/ca/')) {
      const [, locale, ...segments] = to.split('/');
      expect(
        hasLocalizedVariants(`/faircoin/${segments.join('/')}`.replace(/\/$/, ''), locale),
      ).toBe(true);
    }
  }
});

test('the www host also lands on the apex, without a second hop', async () => {
  const result = await request('https://www.fairco.in/faircoin/buy/', noLookup);
  expect(result.status).toBe(301);
  expect(result.headers.get('Location')).toBe('https://fairco.in/buy/');
});

test('assets under /faircoin/ and oxy.so itself are not redirected', async () => {
  for (const url of [
    'https://fairco.in/faircoin/wallet/friends.webp',
    'https://fairco.in/faircoin/objects/prompts.json',
    'https://fairco.in/faircoin/intro/',
    'https://fairco.in/faircoin/unknown/',
    'https://oxy.so/faircoin/buy/',
    'https://oxy.so/es/faircoin/wallet/',
    'https://oxy.so/faircoin/',
  ]) {
    const visited: string[] = [];
    const result = await request(url, async () => {
      visited.push('asset lookup');
      return new Response('asset', { headers: { 'Content-Type': 'image/webp' } });
    });
    expect(result.status).toBe(200);
    expect(visited).toEqual(['asset lookup']);
  }
  expect(faircoinLegacyTarget('/faircoin/wallet/friends.webp')).toBeNull();
  expect(faircoinLegacyTarget('/faircoin/buy/extra/')).toBeNull();
  expect(faircoinLegacyTarget('/faircoin/bridge/deposit/extra/')).toBeNull();
  expect(faircoinLegacyTarget('/faircoin/bridge/other/')).toBeNull();
});

test('apex paths map to the document the build writes for them', () => {
  expect(faircoinAppDocument('/')).toBe('/faircoin/');
  expect(faircoinAppDocument('/', 'es')).toBe('/es/faircoin/');
  expect(faircoinAppDocument('/buy')).toBe('/faircoin/buy/');
  expect(faircoinAppDocument('/bridge/')).toBe('/faircoin/bridge/');
  expect(faircoinAppDocument('/bridge/deposit/')).toBe('/faircoin/bridge/deposit/');
  expect(faircoinAppDocument('/bridge/deposit', 'ca')).toBe('/ca/faircoin/bridge/deposit/');
  expect(faircoinAppDocument('/bridge/other/')).toBeNull();
  expect(faircoinAppDocument('/unwrap')).toBe('/faircoin/unwrap/');
  expect(faircoinAppDocument('/wallet', 'ca')).toBe('/ca/faircoin/wallet/');
  // `redeem` is an alias the app resolves; it has no document.
  expect(faircoinAppDocument('/redeem')).toBeNull();
  expect(faircoinAppDocument('/company')).toBeNull();
});

for (const page of ['buy', 'bridge', 'bridge/deposit', 'unwrap'] as const) {
  test(`fairco.in/${page}/ serves its prerendered document with its own metadata and canonical`, async () => {
    const seo = FAIRCOIN_APP_SEO[page];
    const { head } = renderSEO(seo);
    const fetchMock = spyOn(globalThis, 'fetch').mockImplementation(
      (async () => new Response('{}')) as unknown as typeof fetch,
    );
    const visited: string[] = [];
    try {
      const result = await request(`https://fairco.in/${page}/`, async (lookup?: Request) => {
        visited.push(lookup ? new URL(lookup.url).pathname : `/${page}/`);
        return new Response(
          `<html><head>${head}</head><body><div id="root"><div data-faircoin-participation><main><h1>${page}</h1></main></div></div></body></html>`,
          { headers: html },
        );
      });
      const body = await result.text();
      expect(result.status).toBe(200);
      expect(visited).toEqual([`/faircoin/${page}/`]);
      expect(body).toContain(`<title>${seo.title} | FairCoin</title>`);
      expect(body).toContain(`property="og:title" content="${seo.title} | FairCoin"`);
      expect(body).toContain(`name="description" content="${seo.description}"`);
      expect(body).toContain(`property="og:description" content="${seo.description}"`);
      expect(body).toContain(`rel="canonical" href="https://fairco.in/${page}/"`);
      expect(body).not.toContain('https://oxy.so/');
    } finally {
      fetchMock.mockRestore();
    }
  });
}

test('the buy, bridge and unwrap pages are unique and named as asked', () => {
  expect(FAIRCOIN_APP_SEO.buy.title).toBe('Get FairCoin (Fair Coin)');
  expect(FAIRCOIN_APP_SEO.bridge.title).toBe('FairCoin Bridge: FAIR and WFAIR');
  expect(FAIRCOIN_APP_SEO.unwrap.title).toBe('Unwrap coins');
  const pages = Object.values(FAIRCOIN_APP_SEO);
  expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
  expect(new Set(pages.map((page) => page.description)).size).toBe(pages.length);
  // Only what the flow offers: USDC or ETH from the reader's own wallet on Base.
  expect(FAIRCOIN_APP_SEO.buy.description).toContain('USDC or ETH');
  expect(FAIRCOIN_APP_SEO.buy.description).not.toMatch(/\b(BTC|bitcoin|card|Apple|Google)\b/i);
  // Unwrap has no translated copy, so a translated route must not exist; the buy page,
  // the bridge and its deposit page are written in Spanish and Catalan, so their routes do.
  const translated = [
    FAIRCOIN_APP_SEO.buy,
    FAIRCOIN_APP_SEO.bridge,
    FAIRCOIN_APP_SEO['bridge/deposit'],
  ];
  for (const locale of ['es', 'ca']) {
    for (const page of pages) {
      expect(hasLocalizedVariants(page.canonicalPath, locale)).toBe(
        translated.some((entry) => entry === page),
      );
    }
  }
});

test('the Spanish and Catalan home pages carry the requested titles, og:title included', async () => {
  const expected = {
    es: 'FairCoin (Fair Coin): moneda ética gestionada por la comunidad',
    ca: 'FairCoin (Fair Coin): moneda ètica gestionada per la comunitat',
  } as const;
  const fetchMock = spyOn(globalThis, 'fetch').mockImplementation(
    (async () => new Response('{}')) as unknown as typeof fetch,
  );
  try {
    for (const locale of ['es', 'ca'] as const) {
      const { landingTitle, landingDescription } = faircoinCopy(locale).seo;
      expect(landingTitle).toBe(expected[locale]);
      const { head } = renderSEO(
        { title: landingTitle, description: landingDescription, canonicalPath: '/faircoin' },
        null,
        { locale },
      );
      const result = await request(`https://fairco.in/${locale}/`, async () => {
        return new Response(`<html><head>${head}</head><body><h1>FairCoin</h1></body></html>`, {
          headers: html,
        });
      });
      const body = await result.text();
      expect(body).toContain(`<title>${expected[locale]}</title>`);
      expect(body).toContain(`property="og:title" content="${expected[locale]}"`);
      expect(body).toContain(`rel="canonical" href="https://fairco.in/${locale}/"`);
    }
  } finally {
    fetchMock.mockRestore();
  }
});

test('a sitemap URL must be a page of its own', () => {
  const url = 'https://fairco.in/buy/';
  const page = `<html><head><link rel="canonical" href="${url}"/></head><body><h1>Buy</h1></body></html>`;
  expect(documentProblems(url, 200, 'text/html', page)).toEqual([]);
  expect(documentProblems(url, 404, 'text/html', page)).toEqual(['answers 404, not 200']);
  expect(documentProblems(url, 200, 'application/xml', page)).toEqual([
    'answers application/xml, not HTML',
  ]);
  expect(documentProblems(url, 200, 'text/html', page.replace(/<link[^>]*>/, ''))).toEqual([
    '0 canonical links, not 1',
  ]);
  expect(
    documentProblems(url, 200, 'text/html', page.replace(url, 'https://oxy.so/faircoin/buy/')),
  ).toEqual(['canonical is https://oxy.so/faircoin/buy/, not itself']);
  expect(documentProblems(url, 200, 'text/html', page.replace('<h1>Buy</h1>', ''))).toEqual([
    '0 <h1> elements, not 1',
  ]);
  // An <h1> inside a script or a template is not a heading.
  expect(
    documentProblems(
      url,
      200,
      'text/html',
      page.replace('<h1>Buy</h1>', '<script>"<h1>"</script><template><h1>x</h1></template>'),
    ),
  ).toEqual(['0 <h1> elements, not 1']);
});

const fixtures: string[] = [];
afterAll(() => {
  for (const dir of fixtures) rmSync(dir, { recursive: true, force: true });
});

/** A dist with a fairco.in sitemap, its documents and the pages the edge falls back to. */
function fixtureDist(documents: Readonly<Record<string, string>>, locations: readonly string[]) {
  const dist = mkdtempSync(path.join(tmpdir(), 'faircoin-dist-'));
  fixtures.push(dist);
  const write = (file: string, contents: string) => {
    mkdirSync(path.dirname(path.join(dist, file)), { recursive: true });
    writeFileSync(path.join(dist, file), contents);
  };
  write('404.html', '<html><head><title>Not found</title></head><body><h1>404</h1></body></html>');
  write(
    'app-shell.html',
    '<html><head><title>Shell</title></head><body><div id="root"></div></body></html>',
  );
  write(
    'faircoin-sitemap.xml',
    `<urlset>${locations.map((loc) => `<url><loc>${loc}</loc></url>`).join('')}</urlset>`,
  );
  for (const [file, contents] of Object.entries(documents)) write(file, contents);
  return dist;
}

const fairDocument = (title: string, description: string) =>
  `<html><head><title data-static-seo>${title} | Oxy</title><meta data-static-seo name="description" content="${description}"/><link data-static-seo rel="canonical" href="https://oxy.so/faircoin/"/></head><body><div id="root"><main><h1>${title}</h1></main></div></body></html>`;

test('the build check passes when every listed URL serves a page of its own', async () => {
  const dist = fixtureDist(
    {
      'faircoin/index.html': fairDocument('Home', 'The home page.'),
      'faircoin/buy/index.html': fairDocument('Buy', 'Buy it.'),
    },
    ['https://fairco.in/', 'https://fairco.in/buy/'],
  );
  expect(sitemapLocations(`<loc>https://fairco.in/a?x=1&amp;y=2</loc>`)).toEqual([
    'https://fairco.in/a?x=1&y=2',
  ]);
  // Unescaping happens once: `&amp;lt;` is the text `&lt;`, not `<`.
  expect(sitemapLocations('<loc>https://fairco.in/a?x=&amp;lt;</loc>')).toEqual([
    'https://fairco.in/a?x=&lt;',
  ]);
  expect(await checkFaircoinSitemap(dist)).toEqual([]);
});

test('the build check fails for a URL that falls back to the shell, or repeats another page', async () => {
  const dist = fixtureDist(
    {
      'faircoin/index.html': fairDocument('Home', 'The home page.'),
      'faircoin/buy/index.html': fairDocument('Page', 'The same words.'),
      'faircoin/wallet/index.html': fairDocument('Page', 'The same words.'),
    },
    [
      'https://fairco.in/',
      'https://fairco.in/buy/',
      'https://fairco.in/wallet/',
      'https://fairco.in/bridge/',
    ],
  );
  const failures = await checkFaircoinSitemap(dist);
  expect(failures).toContain('https://fairco.in/wallet/: same title as https://fairco.in/buy/');
  expect(failures).toContain(
    'https://fairco.in/wallet/: same description as https://fairco.in/buy/',
  );
  expect(failures).toContain('https://fairco.in/bridge/: 0 canonical links, not 1');
  expect(failures).toContain('https://fairco.in/bridge/: 0 <h1> elements, not 1');
});
