import { expect, spyOn, test } from 'bun:test';
import { onRequest } from '../functions/_middleware';
import { renderSEO } from '../src/entry-server';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import { isRetiredAssistantProduct } from '../src/lib/retired-routes';
import { RETIRED_PRODUCT_LEGAL_PATHS } from '../src/lib/transparency';

test('static assets pass through the Pages middleware untouched', async () => {
  const response = new Response('original asset', {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' },
  });
  const request = new Request('https://oxy.so/assets/private-test-name.png');
  const result = await onRequest({
    request,
    env: {},
    next: async () => response,
  } as unknown as Parameters<typeof onRequest>[0]);
  expect(result).toBe(response);
  expect(result.headers.get('Cache-Control')).toBe('public, max-age=31536000');
  expect(await result.text()).toBe('original asset');
});

for (const pathname of ['/es/pricing/', '/es/']) {
  test(`a missing locale document falls back only when the base exists: ${pathname}`, async () => {
    const visited: string[] = [];
    const result = await onRequest({
      request: new Request(`https://oxy.so${pathname}`),
      env: {},
      next: async (request?: Request) => {
        const path = request ? new URL(request.url).pathname : pathname;
        visited.push(path);
        return new Response(path === '/app-shell' ? 'application shell' : 'document', {
          status: path === pathname ? 404 : 200,
          headers: { 'Content-Type': 'text/html' },
        });
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(200);
    expect(await result.text()).toBe('application shell');
    expect(visited).toEqual([pathname, pathname === '/es/' ? '/' : '/pricing/', '/app-shell']);
  });
}

for (const pathname of ['/es/a-typo/', '/zz/pricing/', '/es/developers/docs/']) {
  test(`does not publish a soft 404 or untranslated mirror: ${pathname}`, async () => {
    const visited: string[] = [];
    const result = await onRequest({
      request: new Request(`https://oxy.so${pathname}`),
      env: {},
      next: async (request?: Request) => {
        visited.push(request ? new URL(request.url).pathname : pathname);
        return new Response('not found', { status: 404, headers: { 'Content-Type': 'text/html' } });
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(404);
    expect(visited).not.toContain('/app-shell');
  });
}

test('retired product legal documents use the normal 404 in every locale', async () => {
  for (const locale of ['', ...SUPPORTED_LOCALES]) {
    for (const path of RETIRED_PRODUCT_LEGAL_PATHS) {
      for (const suffix of ['', '/']) {
        const pathname = `${locale ? `/${locale}` : ''}${path}${suffix}`;
        const result = await onRequest({
          request: new Request(`https://oxy.so${pathname}`),
          env: {},
          next: async (request?: Request) => {
            if (request && new URL(request.url).pathname === '/404') {
              return new Response('normal 404 document', {
                headers: { 'Content-Type': 'text/html' },
              });
            }
            if (locale) return Response.redirect(`https://oxy.so${path}${suffix}`, 301);
            return new Response('stale prerendered document', {
              headers: { 'Content-Type': 'text/html' },
            });
          },
        } as unknown as Parameters<typeof onRequest>[0]);
        expect(result.status).toBe(404);
        expect(result.headers.get('Location')).toBeNull();
        expect(result.headers.get('Cache-Control')).toBe('no-store');
        expect(await result.text()).toBe('normal 404 document');
      }
    }
  }
});

test('an existing locale document is never replaced by the application shell', async () => {
  const requests: Array<Request | undefined> = [];
  const response = new Response('translated document', {
    headers: { 'Content-Type': 'text/html' },
  });
  const result = await onRequest({
    request: new Request('https://oxy.so/es/pricing/'),
    env: {},
    next: async (request?: Request) => {
      requests.push(request);
      return response;
    },
  } as unknown as Parameters<typeof onRequest>[0]);
  expect(result).toBe(response);
  expect(requests).toEqual([undefined]);
});

test('FairCoin wallet serves its dedicated share tags in the static document', async () => {
  const { head } = renderSEO({
    title: 'FAIRWallet',
    description: 'Wallet',
    canonicalPath: '/faircoin/wallet',
  });
  const fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
  const visited: string[] = [];
  try {
    const result = await onRequest({
      request: new Request('https://fairco.in/wallet/'),
      env: {},
      next: async (request?: Request) => {
        visited.push(request ? new URL(request.url).pathname : '');
        return new Response(`<html><head>${head}</head></html>`, {
          headers: { 'Content-Type': 'text/html' },
        });
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    const html = await result.text();
    expect(visited).toEqual(['/faircoin/wallet/']);
    expect(html).toContain(
      'property="og:image" content="https://fairco.in/images/social/faircoin-wallet.jpg?v=2"',
    );
    expect(html).toContain(
      'name="twitter:image" content="https://fairco.in/images/social/faircoin-wallet.jpg?v=2"',
    );
  } finally {
    fetchMock.mockRestore();
  }
});

test('FairCoin receives its own metadata and identity before JavaScript runs', async () => {
  const { head } = renderSEO(
    {
      title: 'Oxy',
      description: 'Oxy ecosystem',
      canonicalPath: '/',
    },
    null,
    { locales: [{ code: 'es', translationReady: true }] },
  );
  const fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response('{}', {
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  try {
    const result = await onRequest({
      request: new Request('https://fairco.in/'),
      env: {},
      next: async () =>
        new Response(`<html><head>${head}</head><body></body></html>`, {
          headers: { 'Content-Type': 'text/html' },
        }),
    } as unknown as Parameters<typeof onRequest>[0]);
    const html = await result.text();
    expect(html).toContain('href="https://fairco.in/"');
    expect(html).toContain(
      'property="og:image" content="https://fairco.in/images/social/faircoin.jpg?v=2"',
    );
    expect(html).toContain(
      'name="twitter:image" content="https://fairco.in/images/social/faircoin.jpg?v=2"',
    );
    expect(html).toContain('"name":"FairCoin"');
    expect(html).toContain('"@id":"https://fairco.in/#website"');
    expect(html).not.toContain('"@type":"Organization"');
    expect(html).not.toContain('twitter:site');
    expect(html).not.toContain('hreflang');
    expect(html).not.toContain('https://oxy.so/');
  } finally {
    fetchMock.mockRestore();
  }
});

test('the retired Agora app page redirects to Syra in the same locale', async () => {
  for (const [from, to] of [
    ['/apps/agora', '/apps/syra/'],
    ['/apps/agora/', '/apps/syra/'],
    ['/en/apps/agora/', '/apps/syra/'],
    ['/es/apps/agora/', '/es/apps/syra/'],
    ['/ca/apps/agora/?ref=rooms', '/ca/apps/syra/?ref=rooms'],
  ]) {
    const result = await onRequest({
      request: new Request(`https://oxy.so${from}`),
      env: {},
      next: async () => {
        throw new Error('a retired path never reaches the asset lookup');
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(301);
    expect(result.headers.get('Location')).toBe(`https://oxy.so${to}`);
  }
});

test('the Mention app page redirects permanently to the product page in the same locale', async () => {
  for (const [from, to] of [
    ['/apps/mention', '/mention/'],
    ['/apps/mention/', '/mention/'],
    ['/en/apps/mention/', '/mention/'],
    ['/es/apps/mention/', '/es/mention/'],
    ['/ca/apps/mention', '/ca/mention/'],
    ['/ca/apps/mention/?ref=apps', '/ca/mention/?ref=apps'],
  ]) {
    const result = await onRequest({
      request: new Request(`https://oxy.so${from}`),
      env: {},
      next: async () => {
        throw new Error('a retired path never reaches the asset lookup');
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(301);
    expect(result.headers.get('Location')).toBe(`https://oxy.so${to}`);
  }
});

test('the retired FairCoin today page redirects to the apps directory in the same locale', async () => {
  for (const [from, to] of [
    ['/faircoin-today', '/apps/'],
    ['/faircoin-today/', '/apps/'],
    ['/en/faircoin-today/', '/apps/'],
    ['/es/faircoin-today', '/es/apps/'],
    ['/es/faircoin-today/', '/es/apps/'],
    ['/ca/faircoin-today/?ref=footer', '/ca/apps/?ref=footer'],
  ]) {
    const result = await onRequest({
      request: new Request(`https://oxy.so${from}`),
      env: {},
      next: async () => {
        throw new Error('a retired path never reaches the asset lookup');
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(308);
    expect(result.headers.get('Location')).toBe(`https://oxy.so${to}`);
  }
});

test('renamed CrowdSource Ethos docs redirect permanently from every old URL', async () => {
  const docs = '/developers/docs/crowdsource';
  for (const [from, to] of [
    [`${docs}/reputation`, `${docs}/ethos/`],
    [`${docs}/reputation/`, `${docs}/ethos/`],
    [`${docs}/reputation/catalog-v6/`, `${docs}/ethos/catalog-v6/`],
    [`${docs}/reputation/README`, `${docs}/ethos/README/`],
    [`/en${docs}/reputation/`, `${docs}/ethos/`],
    [`/es${docs}/reputation`, `${docs}/ethos/`],
    [`/ca${docs}/reputation/formula/?ref=old`, `${docs}/ethos/formula/?ref=old`],
    [`${docs}/runbooks/reputation-cutover/`, `${docs}/runbooks/ethos-cutover/`],
    [
      `${docs}/runbooks/reputation-cutover-production`,
      `${docs}/runbooks/ethos-cutover-production/`,
    ],
  ]) {
    const result = await onRequest({
      request: new Request(`https://oxy.so${from}`),
      env: {},
      next: async () => {
        throw new Error('a renamed docs path never reaches the asset lookup');
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(301);
    expect(result.headers.get('Location')).toBe(`https://oxy.so${to}`);
  }
});

test('docs pages that only share the old name stay where they are', async () => {
  for (const path of [
    '/developers/docs/crowdsource/architecture/0003-reputation-axes/',
    '/developers/docs/homiio/reputation/',
  ]) {
    const result = await onRequest({
      request: new Request(`https://oxy.so${path}`),
      env: {},
      next: async () => new Response('page', { headers: { 'content-type': 'text/plain' } }),
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(200);
  }
});

test('unknown app slugs return HTTP 404 with noindex (plain array response)', async () => {
  // The /api/products endpoint returns a plain JSON array, not { products: [...] }.
  const fetchMock = spyOn(globalThis, 'fetch').mockImplementation(
    // preconnect is part of the modern fetch type but not needed for tests
    (() => {
      return Promise.resolve(
        new Response(
          JSON.stringify([
            { productId: 'known-app', name: 'Known' },
            { productId: 'another-app', name: 'Another' },
          ]),
          { headers: { 'Content-Type': 'application/json' } },
        ),
      );
    }) as unknown as typeof fetch,
  );
  try {
    // Unknown slug without trailing slash
    const result1 = await onRequest({
      request: new Request('https://oxy.so/apps/nonexistent/'),
      env: {},
      next: async (_request?: Request) =>
        new Response('<html><body>App not found</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result1.status).toBe(404);
    expect(result1.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    // Unknown slug with trailing slash
    const result2 = await onRequest({
      request: new Request('https://oxy.so/apps/unknown-app'),
      env: {},
      next: async (_request?: Request) =>
        new Response('<html><body>App not found</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result2.status).toBe(404);

    // Known slug — stays 200
    const result3 = await onRequest({
      request: new Request('https://oxy.so/apps/known-app/'),
      env: {},
      next: async (_request?: Request) =>
        new Response('<html><body>Known app</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result3.status).toBe(200);
  } finally {
    fetchMock.mockRestore();
  }
});

test('malformed percent-encoding in app slug skips the probe and keeps 200', async () => {
  // %E0%A4%A is invalid UTF-8 percent-encoding; decodeURIComponent throws URIError.
  // We must never turn a crawlable URL into a 500 — skip the probe and keep 200.
  const fetchMock = spyOn(globalThis, 'fetch');
  try {
    const result = await onRequest({
      request: new Request('https://oxy.so/apps/%E0%A4%A'),
      env: {},
      next: async (_request?: Request) =>
        new Response('<html><body>App not found</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    } as unknown as Parameters<typeof onRequest>[0]);
    // The fetch probe must NOT be called — the malformed URL short-circuits.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.status).toBe(200);
  } finally {
    fetchMock.mockRestore();
  }
});

test('unknown app slug returns 200 when the API is unreachable', async () => {
  const fetchMock = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network'));
  try {
    const result = await onRequest({
      request: new Request('https://oxy.so/apps/nonexistent/'),
      env: {},
      next: async (_request?: Request) =>
        new Response('<html><body>App not found</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    } as unknown as Parameters<typeof onRequest>[0]);
    // API failure must not de-index a real app — keep 200.
    expect(result.status).toBe(200);
  } finally {
    fetchMock.mockRestore();
  }
});

const profileCases: ReadonlyArray<readonly [from: string, to: string]> = [
  ['/u/Nate', '/u/nate'],
  ['/u/NATE/', '/u/nate/'],
  ['/u/Nate/followers', '/u/nate/followers'],
  ['/u/Nate/following/?tab=1&Ref=Abc', '/u/nate/following/?tab=1&Ref=Abc'],
  ['/es/u/Nate/', '/es/u/nate/'],
];

for (const [from, to] of profileCases) {
  test(`a mixed-case profile URL gets one permanent redirect to lowercase: ${from}`, async () => {
    let reachedOrigin = false;
    const result = await onRequest({
      request: new Request(`https://oxy.so${from}`),
      env: {},
      next: async () => {
        reachedOrigin = true;
        return new Response('document', { headers: { 'Content-Type': 'text/html' } });
      },
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(301);
    expect(result.headers.get('Location')).toBe(`https://oxy.so${to}`);
    expect(reachedOrigin).toBe(false);
  });
}

test('a lowercase profile URL is not redirected', async () => {
  const result = await onRequest({
    request: new Request('https://oxy.so/u/nate/followers'),
    env: {},
    next: async () =>
      new Response('shell', { status: 200, headers: { 'Content-Type': 'text/html' } }),
  } as unknown as Parameters<typeof onRequest>[0]);
  expect(result.status).toBe(200);
});

test('the retired Alia and Codea assistant pages redirect once to Gemies in every locale', async () => {
  const retiredPaths = [
    '/alia',
    '/codea',
    '/codea/extension',
    '/apps/alia',
    '/apps/codea',
    '/apps/codex-extension',
    '/developers/docs/alia',
    '/developers/docs/alia/main/app-architecture',
  ];
  let checked = 0;
  for (const locale of ['', ...SUPPORTED_LOCALES]) {
    for (const path of retiredPaths) {
      for (const suffix of ['', '/', '/?ref=old']) {
        const result = await onRequest({
          request: new Request(`https://oxy.so${locale ? `/${locale}` : ''}${path}${suffix}`),
          env: {},
          next: async () => {
            throw new Error('a retired path never reaches the asset lookup');
          },
        } as unknown as Parameters<typeof onRequest>[0]);
        expect(result.status).toBe(301);
        expect(result.headers.get('Location')).toBe('https://gemies.ai/');
        checked += 1;
      }
    }
  }
  expect(checked).toBe(16 * retiredPaths.length * 3);
});

test('pages that only share a prefix with a retired assistant page are left alone', async () => {
  for (const path of ['/aliases/', '/codeas/', '/apps/allo/', '/developers/docs/aliases/']) {
    const next = async () => new Response('page', { headers: { 'Content-Type': 'text/html' } });
    const result = await onRequest({
      request: new Request(`https://oxy.so${path}`),
      env: {},
      next,
    } as unknown as Parameters<typeof onRequest>[0]);
    expect(result.status).toBe(200);
    expect(result.headers.get('Location')).toBeNull();
  }
});

test('only the retired assistants are hidden from product listings', () => {
  for (const id of ['alia', 'codea', 'codex-extension'])
    expect(isRetiredAssistantProduct(id)).toBe(true);
  for (const id of ['gemies', 'mention', 'oxy-ai', 'codea-studio', 'aliases']) {
    expect(isRetiredAssistantProduct(id)).toBe(false);
  }
});
