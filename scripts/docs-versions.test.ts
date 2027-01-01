import { readFileSync } from 'node:fs';
import { expect, spyOn, test } from 'bun:test';
import { onRequest } from '../functions/_middleware';
import { CURRENT_DOCS_VERSIONS, retiredDocsPath } from '../src/lib/docsVersions';

type Context = Parameters<typeof onRequest>[0];

const CURRENT = CURRENT_DOCS_VERSIONS.bloom;
const html = { 'Content-Type': 'text/html' };

/**
 * The asset lookup of a deployed site: each document in `documents` answers 200,
 * every other path the 404 page. `visited` records what the middleware asked for.
 */
function site(documents: readonly string[]) {
  const visited: string[] = [];
  const next = async (request?: Request) => {
    const pathname = request ? new URL(request.url).pathname : '(request)';
    visited.push(pathname);
    return documents.includes(pathname)
      ? new Response('document', { headers: html })
      : new Response('not found', { status: 404, headers: html });
  };
  return { next, visited };
}

async function get(url: string, next: ReturnType<typeof site>['next'], method = 'GET') {
  const request = new Request(url, { method });
  return onRequest({
    request,
    env: {},
    // `next()` with no argument looks up the request as it was made.
    next: (lookup?: Request) => next(lookup ?? request),
  } as unknown as Context);
}

test('the current version matches the release the docs registry pins', () => {
  const registry = JSON.parse(
    readFileSync(new URL('../docs-registry.json', import.meta.url), 'utf8'),
  ) as {
    repos: { name: string; ref: string }[];
  };
  const bloom = registry.repos.find((repo) => repo.name === 'Bloom');
  expect(bloom?.ref).toBe(`@oxy.so/bloom@${CURRENT}`);
});

test('a retired version’s path names the same page on the current one', () => {
  expect(retiredDocsPath('/developers/docs/bloom/9.0.0/api/variables/Typography.H5/')).toEqual({
    requested: '/developers/docs/bloom/9.0.0/api/variables/Typography.H5/',
    current: `/developers/docs/bloom/${CURRENT}/api/variables/Typography.H5/`,
  });
  expect(
    retiredDocsPath('/developers/docs/bloom/23.9.1/api/types/MaintenancePriority')?.current,
  ).toBe(`/developers/docs/bloom/${CURRENT}/api/types/MaintenancePriority/`);
  // Localized prefixes are dropped: the docs have no translated copy.
  for (const locale of ['es', 'ca']) {
    expect(retiredDocsPath(`/${locale}/developers/docs/bloom/9.0.0/button/`)?.current).toBe(
      `/developers/docs/bloom/${CURRENT}/button/`,
    );
  }
  expect(retiredDocsPath('/developers/docs/bloom/2.0.0/')?.current).toBe(
    `/developers/docs/bloom/${CURRENT}/`,
  );
});

test('only a retired version of a versioned package is mapped', () => {
  for (const path of [
    `/developers/docs/bloom/${CURRENT}/api/`,
    '/developers/docs/bloom/',
    '/developers/docs/bloom/button/',
    '/developers/docs/bloom/components/button/',
    '/developers/docs/bloom/playground/',
    '/developers/docs/bloom/9.0/api/',
    '/developers/docs/core/1.0.0/api/',
    '/developers/docs/constructor/1.0.0/api/',
    '/developers/docs/',
    '/pricing/',
  ]) {
    expect(retiredDocsPath(path)).toBeNull();
  }
});

for (const retired of ['9.0.0', '23.9.1']) {
  for (const prefix of ['', '/es', '/ca']) {
    for (const [tail, label] of [
      ['api/variables/Typography.H5', 'Typography.H5'],
      ['api/types/MaintenancePriority', 'MaintenancePriority'],
    ] as const) {
      test(`${prefix}/developers/docs/bloom/${retired}/${tail}/ moves to ${CURRENT} in one hop when that page exists (${label})`, async () => {
        const target = `/developers/docs/bloom/${CURRENT}/${tail}/`;
        const { next } = site([target]);
        for (const suffix of ['/', '']) {
          const result = await get(
            `https://oxy.so${prefix}/developers/docs/bloom/${retired}/${tail}${suffix}?ref=old`,
            next,
          );
          expect(result.status).toBe(301);
          expect(result.headers.get('Location')).toBe(`https://oxy.so${target}?ref=old`);
        }
      });
    }
  }
}

test('a retired page with no equivalent stays a 404, never the docs home', async () => {
  const { next, visited } = site([`/developers/docs/bloom/${CURRENT}/`, '/developers/docs/']);
  const result = await get('https://oxy.so/developers/docs/bloom/9.0.0/api/variables/Gone/', next);
  expect(result.status).toBe(404);
  expect(result.headers.get('Location')).toBeNull();
  expect(visited).toContain(`/developers/docs/bloom/${CURRENT}/api/variables/Gone/`);
});

test('a retired version that is still published keeps its own pages', async () => {
  const published = '/developers/docs/bloom/9.0.0/button/';
  const { next } = site([published, `/developers/docs/bloom/${CURRENT}/button/`]);
  const result = await get(`https://oxy.so${published}`, next);
  expect(result.status).toBe(200);
  expect(result.headers.get('Location')).toBeNull();
});

test('the current version, other packages and other methods are left to the normal lookup', async () => {
  for (const [url, method] of [
    [`https://oxy.so/developers/docs/bloom/${CURRENT}/api/`, 'GET'],
    ['https://oxy.so/developers/docs/core/main/', 'GET'],
    ['https://oxy.so/developers/docs/bloom/9.0.0/api/variables/Typography.H5/', 'POST'],
    ['https://fairco.in/developers/docs/bloom/9.0.0/api/variables/Typography.H5/', 'GET'],
  ] as const) {
    const { next, visited } = site([
      `/developers/docs/bloom/${CURRENT}/api/variables/Typography.H5/`,
    ]);
    const fetchMock = spyOn(globalThis, 'fetch').mockImplementation(
      (async () => new Response('{}')) as unknown as typeof fetch,
    );
    try {
      const result = await get(url, next, method);
      expect(result.status).not.toBe(301);
      expect(visited).not.toContain(
        `/developers/docs/bloom/${CURRENT}/api/variables/Typography.H5/`,
      );
    } finally {
      fetchMock.mockRestore();
    }
  }
});
