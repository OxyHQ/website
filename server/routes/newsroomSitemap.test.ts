import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import express, { type NextFunction, type Request, type Response } from 'express';
import { db } from '../db/postgres.js';
import { newsroomPosts, translations } from '../db/schema/index.js';
import { ValidationError } from '../utils/validate.js';
import { resetDatabase } from '../test/helpers.js';
import newsroomSitemapRouter from './newsroomSitemap.js';

/* What `GET /api/newsroom-sitemap` tells the edge: every published post, a page
   at a time, and nothing else — never a draft, whoever is asking. */

let site: http.Server;
let base = '';

beforeAll(async () => {
  const app = express();
  app.use('/api/newsroom-sitemap', newsroomSitemapRouter);
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof ValidationError) return res.status(400).json({ error: 'ValidationError' });
    return next(err);
  });
  site = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => site.once('listening', resolve));
  base = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});

afterAll(async () => {
  site.closeAllConnections();
  await new Promise<void>((resolve) => site.close(() => resolve()));
});

interface Page {
  entries: {
    slug: string;
    publishedAt: string;
    updatedAt: string;
    translations: { locale: string; updatedAt: string }[];
  }[];
  next: string | null;
}

async function page(query = '', headers: Record<string, string> = {}): Promise<Page> {
  const response = await fetch(`${base}/api/newsroom-sitemap${query}`, { headers });
  expect(response.status).toBe(200);
  return (await response.json()) as Page;
}

beforeEach(async () => {
  await resetDatabase();
});

describe('GET /api/newsroom-sitemap', () => {
  test('lists every published post with its dates and never a draft', async () => {
    await db.insert(newsroomPosts).values([
      {
        title: 'Live',
        slug: 'live',
        status: 'published',
        publishedAt: new Date('2027-01-02T00:00:00Z'),
        updatedAt: new Date('2027-01-02T05:15:21Z'),
      },
      { title: 'Secret draft', slug: 'secret-draft', status: 'draft' },
    ]);

    const { entries, next } = await page();
    expect(entries.map((entry) => entry.slug)).toEqual(['live']);
    expect(entries[0]).toMatchObject({
      publishedAt: '2027-01-02T00:00:00.000Z',
      updatedAt: '2027-01-02T05:15:21.000Z',
      translations: [],
    });
    expect(next).toBeNull();
  });

  test('a draft stays out whatever the request carries', async () => {
    await db.insert(newsroomPosts).values([
      { title: 'Live', slug: 'live', status: 'published' },
      { title: 'Secret draft', slug: 'secret-draft', status: 'draft' },
    ]);
    for (const headers of [
      { authorization: 'Bearer admin' },
      { cookie: 'session=1' },
      { authorization: 'Bearer admin', cookie: 'session=1' },
    ]) {
      expect((await page('?status=all&preview=true', headers)).entries.map((e) => e.slug)).toEqual([
        'live',
      ]);
    }
  });

  test('a post moved back to draft leaves, and a newly published one arrives', async () => {
    await db.insert(newsroomPosts).values([{ title: 'A', slug: 'a-post', status: 'published' }]);
    expect((await page()).entries.map((e) => e.slug)).toEqual(['a-post']);

    await db.insert(newsroomPosts).values([{ title: 'B', slug: 'b-post', status: 'published' }]);
    expect((await page()).entries.map((e) => e.slug)).toEqual(['a-post', 'b-post']);

    await db.update(newsroomPosts).set({ status: 'draft' }).where(eq(newsroomPosts.slug, 'a-post'));
    expect((await page()).entries.map((e) => e.slug)).toEqual(['b-post']);
  });

  test('names each translation a post has, counting one only when it has a title', async () => {
    const [post] = await db
      .insert(newsroomPosts)
      .values({ title: 'Translated', slug: 'translated', status: 'published' })
      .returning({ _id: newsroomPosts._id });
    await db.insert(translations).values([
      {
        locale: 'es',
        collectionName: 'newsroom',
        documentId: post!._id,
        fields: { title: 'Traducido' },
        updatedAt: new Date('2027-01-03T10:00:00Z'),
      },
      // An image description alone translates nothing a reader sees.
      {
        locale: 'ca',
        collectionName: 'newsroom',
        documentId: post!._id,
        fields: { imageAlt: 'Una imatge' },
      },
      // Another collection's row for the same id is not this post's translation.
      { locale: 'fr', collectionName: 'pages', documentId: post!._id, fields: { title: 'Page' } },
    ]);

    const { entries } = await page();
    expect(entries[0]?.translations).toEqual([
      { locale: 'es', updatedAt: '2027-01-03T10:00:00.000Z' },
    ]);
  });

  test('walks more posts than one page holds by cursor, without repeats or gaps', async () => {
    await db.insert(newsroomPosts).values(
      Array.from({ length: 7 }, (_, index) => ({
        title: `Post ${index}`,
        slug: `post-${index}`,
        status: 'published',
      })),
    );
    await db.insert(newsroomPosts).values({ title: 'Hidden', slug: 'hidden', status: 'draft' });

    const seen: string[] = [];
    let after: string | null = null;
    let pages = 0;
    do {
      const result: Page = await page(`?limit=3${after ? `&after=${after}` : ''}`);
      seen.push(...result.entries.map((entry) => entry.slug));
      after = result.next;
      pages += 1;
    } while (after);

    expect(pages).toBe(3);
    expect(seen.sort()).toEqual(Array.from({ length: 7 }, (_, index) => `post-${index}`));
  });

  test('a post published mid-walk is neither repeated nor able to hide another', async () => {
    await db
      .insert(newsroomPosts)
      .values(['a', 'b', 'c'].map((slug) => ({ title: slug, slug, status: 'published' })));
    const first = await page('?limit=2');
    expect(first.entries).toHaveLength(2);
    await db.insert(newsroomPosts).values({ title: 'd', slug: 'd', status: 'published' });
    const second = await page(`?limit=2&after=${first.next}`);
    const all = [...first.entries, ...second.entries].map((entry) => entry.slug);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain('c');
  });

  test('refuses a cursor that is not a post id', async () => {
    const response = await fetch(`${base}/api/newsroom-sitemap?after=not-an-id`);
    expect(response.status).toBe(400);
  });

  test('is cacheable for a minute, not a day, so unpublishing shows soon', async () => {
    const response = await fetch(`${base}/api/newsroom-sitemap`);
    expect(response.headers.get('cache-control')).toBe('public, max-age=0, s-maxage=60');
  });
});
