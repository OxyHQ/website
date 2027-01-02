import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { onRequest } from '../functions/_middleware';
import { matchNewsroomPostPath } from '../functions/newsroom-status';
import { setOxyServices } from '../src/api/client';
import {
  fetchNewsroomPostPreview,
  newsroomPostQueryKey,
  newsroomPreviewQueryKey,
} from '../src/api/newsroomQuery';
import {
  isNewsroomPreviewPath,
  newsroomPreviewGate,
  newsroomPreviewPath,
} from '../src/lib/newsroomPreview';
import { isSpaFallbackPath } from '../src/lib/spaFallback';

/**
 * The admin-only Newsroom draft preview must never reach a visitor, a shared
 * cache, a crawler, a sitemap, a feed or a prerendered document. These tests pin
 * each of those doors (the API's half is `server/routes/newsroomPreview.test.ts`).
 */

const ROOT = path.resolve(import.meta.dir, '..');
const SECRET = 'A draft sentence that must never be rendered for a visitor.';

describe('the preview address', () => {
  test('is /newsroom/preview/<slug>/ with the trailing slash, slug escaped', () => {
    expect(newsroomPreviewPath('bloom-language')).toBe('/newsroom/preview/bloom-language/');
    expect(newsroomPreviewPath('a/b c')).toBe('/newsroom/preview/a%2Fb%20c/');
  });

  test('is recognised in every language, with or without the slash', () => {
    for (const p of [
      '/newsroom/preview/x',
      '/newsroom/preview/x/',
      '/es/newsroom/preview/x/',
      '/ca/newsroom/preview/x',
    ]) {
      expect(isNewsroomPreviewPath(p)).toBe(true);
    }
    for (const p of ['/newsroom/x', '/newsroom/preview', '/newsroom/preview/x/y', '/admin/x']) {
      expect(isNewsroomPreviewPath(p)).toBe(false);
    }
  });
});

describe('who may look', () => {
  test('only a server-confirmed admin is allowed', () => {
    expect(newsroomPreviewGate({ isPending: true, isError: false, isAdmin: false })).toBe(
      'checking',
    );
    // Pending wins even over an earlier "yes": nothing is shown on a guess.
    expect(newsroomPreviewGate({ isPending: true, isError: false, isAdmin: true })).toBe(
      'checking',
    );
    expect(newsroomPreviewGate({ isPending: false, isError: false, isAdmin: true })).toBe(
      'allowed',
    );
    expect(newsroomPreviewGate({ isPending: false, isError: false, isAdmin: false })).toBe(
      'denied',
    );
  });

  test('an access check that failed is a refusal, never an opening', () => {
    expect(newsroomPreviewGate({ isPending: false, isError: true, isAdmin: true })).toBe('denied');
    expect(newsroomPreviewGate({ isPending: false, isError: true, isAdmin: false })).toBe('denied');
  });
});

describe('the preview request', () => {
  afterEach(() => setOxyServices(undefined as never));

  test('asks for preview=true with the session, and lets no cache keep the answer', async () => {
    const seen: { url: string; init: RequestInit | undefined }[] = [];
    setOxyServices({
      createLinkedClient: () => ({
        fetchOptional: async (url: string, init?: RequestInit) => {
          seen.push({ url, init });
          return new Response(JSON.stringify({ slug: 'bloom-language', title: 'Bloom' }));
        },
        dispose: () => {},
      }),
    } as never);
    await fetchNewsroomPostPreview('bloom-language', 'en', new AbortController().signal);
    expect(seen).toHaveLength(1);
    const url = new URL(seen[0]?.url ?? '', 'https://website-api.test');
    expect(url.pathname).toBe('/api/newsroom/bloom-language');
    expect(url.searchParams.get('preview')).toBe('true');
    expect(seen[0]?.init?.cache).toBe('no-store');
  });

  test('is kept apart from the public post in the client cache', () => {
    expect(newsroomPreviewQueryKey('x', 'en')).not.toEqual(newsroomPostQueryKey('x', 'en'));
    expect(newsroomPreviewQueryKey('x', 'en')[0]).not.toBe(newsroomPostQueryKey('x', 'en')[0]);
  });
});

describe('the preview page', () => {
  test('is the shell: the SPA answers it, and the edge never renders a post for it', () => {
    for (const p of ['/newsroom/preview/x', '/newsroom/preview/x/', '/es/newsroom/preview/x/']) {
      expect(isSpaFallbackPath(p)).toBe(true);
      expect(matchNewsroomPostPath(p)).toBeNull();
    }
    expect(isSpaFallbackPath('/newsroom/preview')).toBe(true); // an ordinary post slug
    expect(matchNewsroomPostPath('/newsroom/preview')).toEqual({ slug: 'preview' });
  });

  test('is a 404 at the edge for everyone, carrying the shell, private and noindex, with no API lookup', async () => {
    const fetchSpy = spyOn(globalThis, 'fetch');
    try {
      for (const pathname of ['/newsroom/preview/bloom-language/', '/es/newsroom/preview/x/']) {
        const visited: string[] = [];
        const result = await onRequest({
          request: new Request(`https://oxy.so${pathname}`),
          env: {},
          waitUntil: () => {},
          next: async (request?: Request) => {
            const visitedPath = request ? new URL(request.url).pathname : pathname;
            visited.push(visitedPath);
            return new Response(visitedPath === '/app-shell' ? 'application shell' : 'missing', {
              status: visitedPath === '/app-shell' ? 200 : 404,
              headers: {
                'Content-Type': 'text/html',
                'Cache-Control': 'public, max-age=0, must-revalidate',
              },
            });
          },
        } as unknown as Parameters<typeof onRequest>[0]);
        // The edge sees no credential (sessions are bearers held by the page), so
        // the document is a 404 for anyone; the page itself shows an admin the post.
        expect(result.status).toBe(404);
        expect(await result.text()).toBe('application shell');
        expect(result.headers.get('Cache-Control')).toBe('private, no-store');
        expect(result.headers.get('Referrer-Policy')).toBe('no-referrer');
        expect(result.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
      }
      // The edge neither asks the API for the post nor caches anything about it.
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  test('is disallowed in robots.txt, bare and under a language', () => {
    const robots = readFileSync(path.join(ROOT, 'public/robots.txt'), 'utf8');
    expect(robots).toContain('Disallow: /newsroom/preview/\n');
    expect(robots).toContain('Disallow: /*/newsroom/preview/\n');
  });

  test('no build or edge code reads a post in another status', () => {
    // The prerender, the sitemap, the RSS feed and the edge renderer all read the
    // public API anonymously; none may ask for a preview or a status.
    for (const file of [
      'scripts/prerender.ts',
      'scripts/newsroom-prerender.ts',
      'scripts/newsroom-feed.ts',
      'scripts/newsroom-document.ts',
      'scripts/sitemap.ts',
      'functions/newsroom-document.ts',
    ]) {
      const source = readFileSync(path.join(ROOT, file), 'utf8');
      expect(source).not.toMatch(/preview=true/);
      expect(source).not.toMatch(/\/newsroom[^'"`]*[?&]status=/);
      expect(source).not.toMatch(/authorization/i);
    }
  });
});

/* The page itself, rendered with the access answer and the API mocked: a visitor
   who is not an admin must get the ordinary "not found" page and the draft must
   not even be requested. */
const previewRequests: { slug: string; enabled: boolean }[] = [];
let access = { isPending: false, isError: false, isAdmin: false };
let previewPost: Record<string, unknown> | undefined;

mock.module('../src/hooks/useAdminAccess', () => ({ useAdminAccess: () => access }));
mock.module('../src/api/hooks', () => ({
  useNewsroomPost: () => ({ data: undefined, isLoading: true }),
  useNewsroomPostPreview: (slug: string, enabled: boolean) => {
    previewRequests.push({ slug, enabled });
    return {
      // A correct hook returns nothing until it is enabled.
      data: enabled ? previewPost : undefined,
      error: undefined,
      isLoading: false,
      isFetching: false,
      refetch: () => {},
    };
  },
}));
mock.module('../src/components/layout/PageShell', () => ({
  default: ({
    seo,
    children,
  }: {
    seo: { noIndex?: boolean; canonicalPath: string };
    children: React.ReactNode;
  }) =>
    React.createElement(
      'div',
      { 'data-noindex': String(seo.noIndex === true), 'data-canonical': seo.canonicalPath },
      children,
    ),
}));
mock.module('../src/components/newsroom/NewsroomRouteFallback', () => ({
  default: () => React.createElement('div', { 'data-fallback': true }),
}));
mock.module('../src/components/newsroom/article/ArticleHero', () => ({
  default: () => React.createElement('div', { 'data-hero': true }),
}));
mock.module('../src/components/newsroom/article/ArticleMarkdown', () => ({
  default: ({ content }: { content: string }) => React.createElement('p', null, content),
}));
mock.module('../src/components/newsroom/article/ArticleProducts', () => ({ default: () => null }));
mock.module('../src/components/newsroom/article/ArticleScrollProgress', () => ({
  default: () => null,
}));
mock.module('../src/components/social/ArticleAuthor', () => ({ default: () => null }));
mock.module('../src/components/newsroom/article/BackToNewsroomButton', () => ({
  default: () => null,
}));
mock.module('@oxy.so/bloom/theme', () => ({
  BloomColorScope: ({ children }: { children: React.ReactNode }) => children,
}));
mock.module('@oxy.so/bloom/skeleton', () => ({ Box: () => null }));
mock.module('../src/components/slices/ArticleToc', () => ({ default: () => null }));
mock.module('../src/components/ui/DeferredMount', () => ({ default: () => null }));
mock.module('../src/components/StructuredData', () => ({
  default: () => React.createElement('script', { 'data-structured-data': true }),
}));

async function renderPreview(): Promise<string> {
  const { NewsroomPostPreviewPage } = await import('../src/pages/NewsroomPostPage');
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/newsroom/preview/secret-draft/'] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, {
          path: '/newsroom/preview/:slug',
          element: React.createElement(NewsroomPostPreviewPage),
        }),
      ),
    ),
  );
}

describe('the preview page, rendered', () => {
  const draft = {
    _id: '6b0814474c13111de6980a89',
    title: 'Secret draft',
    slug: 'secret-draft',
    resume: 'resume',
    content: SECRET,
    status: 'draft',
    tags: [],
    categories: ['General'],
    products: [],
    featured: false,
    publishedAt: '2027-01-02T00:00:00.000Z',
    createdAt: '2027-01-02T00:00:00.000Z',
    updatedAt: '2027-01-02T00:00:00.000Z',
  };

  test('shows a visitor who is not an admin "Post not found", and never requests the draft', async () => {
    previewRequests.length = 0;
    previewPost = draft;
    for (const state of [
      { isPending: false, isError: false, isAdmin: false }, // signed out or not an admin
      { isPending: false, isError: true, isAdmin: false }, // the access check failed
    ]) {
      access = state;
      const html = await renderPreview();
      expect(html).toContain('Post not found');
      expect(html).not.toContain(SECRET);
      expect(html).not.toContain('Secret draft');
      expect(html).toContain('data-noindex="true"');
    }
    expect(previewRequests.length).toBeGreaterThan(0);
    expect(previewRequests.every((request) => request.enabled === false)).toBe(true);
  });

  test('shows nothing of the post while the access check is pending', async () => {
    previewPost = draft;
    access = { isPending: true, isError: false, isAdmin: false };
    const html = await renderPreview();
    expect(html).not.toContain(SECRET);
    expect(html).not.toContain('Post not found');
    expect(html).toContain('data-noindex="true"');
  });

  test('renders the draft for a confirmed admin: noindex, banner, no structured data', async () => {
    previewRequests.length = 0;
    previewPost = draft;
    access = { isPending: false, isError: false, isAdmin: true };
    const html = await renderPreview();
    expect(html).toContain(SECRET);
    expect(html).toContain('data-noindex="true"');
    expect(html).toContain('data-canonical="/newsroom/preview/secret-draft"');
    expect(html).toContain('data-newsroom-preview-banner');
    expect(html).not.toContain('data-structured-data');
    expect(previewRequests.at(-1)).toEqual({ slug: 'secret-draft', enabled: true });
  });
});
