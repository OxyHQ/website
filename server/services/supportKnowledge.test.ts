import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import { helpArticles, newsroomPosts, pages, products, translations } from '../db/schema/index.js';
import { resetDatabase } from '../test/helpers.js';
import supportKnowledgeRouter from '../routes/supportKnowledge.js';
import type { KnowledgeDoc, KnowledgePage } from '../contracts/supportKnowledge.js';
import { KNOWLEDGE_LOCALES } from './supportKnowledgeText.js';
import { resetKnowledgeCache } from './supportKnowledge.js';

/* The feed is the live tables: what is published is in it, what is not is not,
   and a change to a row changes the version. The router is the production one,
   mounted where `createApp` mounts it. */

let site: http.Server;
let base = '';

beforeAll(async () => {
  const app = express();
  app.use('/api/support/knowledge', supportKnowledgeRouter);
  site = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => site.once('listening', resolve));
  base = `http://127.0.0.1:${(site.address() as AddressInfo).port}/api/support/knowledge`;
});

afterAll(async () => {
  site.closeAllConnections();
  await new Promise<void>((resolve) => site.close(() => resolve()));
});

beforeEach(async () => {
  await resetDatabase();
  resetKnowledgeCache();
});

async function feed(query = ''): Promise<KnowledgePage> {
  const response = await fetch(`${base}${query}`);
  expect(response.status).toBe(200);
  return (await response.json()) as KnowledgePage;
}

async function ids(locale = 'en'): Promise<string[]> {
  return (await feed(`?locale=${locale}`)).documents.map((doc) => doc.id);
}

/** The `_id` of the row an insert returned. */
function postId(row: { _id: string } | undefined): string {
  if (!row) throw new Error('the insert returned no row');
  return row._id;
}

async function version(): Promise<string> {
  const response = await fetch(`${base}/version`);
  expect(response.status).toBe(200);
  return ((await response.json()) as { version: string }).version;
}

async function doc(id: string, locale = 'en'): Promise<KnowledgeDoc> {
  const found = (await feed(`?locale=${locale}&limit=100`)).documents.find((d) => d.id === id);
  if (!found) throw new Error(`${id} is not in the feed`);
  return found;
}

describe('what the feed contains', () => {
  test('only published content, never a draft', async () => {
    await db.insert(helpArticles).values([
      { slug: 'live-help', title: 'Live help', content: 'Open the app.', status: 'published' },
      { slug: 'draft-help', title: 'Draft help', content: 'Not yet.', status: 'draft' },
    ]);
    await db.insert(newsroomPosts).values([
      { slug: 'live-post', title: 'Live post', content: 'Hello.', status: 'published' },
      { slug: 'draft-post', title: 'Draft post', content: 'Secret.', status: 'draft' },
    ]);
    await db.insert(products).values([
      {
        productId: 'shown',
        name: 'Shown',
        href: 'https://shown.example/',
        brand: '#000',
        mark: 'S',
      },
      {
        productId: 'hidden',
        name: 'Hidden',
        href: 'https://hidden.example/',
        brand: '#000',
        mark: 'H',
        showOnProducts: false,
      },
    ]);
    const listed = await ids();
    expect(listed).toContain('help:live-help');
    expect(listed).toContain('newsroom:live-post');
    expect(listed).toContain('product:shown');
    expect(listed).not.toContain('help:draft-help');
    expect(listed).not.toContain('newsroom:draft-post');
    expect(listed).not.toContain('product:hidden');
    // Nor does a draft's text appear anywhere in the feed.
    expect(JSON.stringify(await feed('?limit=100'))).not.toContain('Secret.');
  });

  test('legal pages and public CMS pages, and not a page nobody can visit', async () => {
    await db.insert(pages).values([
      {
        slug: 'legal-privacy',
        title: 'Privacy Policy',
        description: 'How we handle data.',
        sections: [
          { type: 'text', heading: '1. Who we are', content: '<p>Oxy Platforms, Inc.</p>' },
        ],
      },
      {
        slug: 'sustain',
        title: 'Sustain Oxy',
        description: '',
        sections: [{ type: 'text', heading: 'Why', content: 'Because.' }],
        promptPhrases: ['Never shown as prose'],
      },
      { slug: 'unlisted-internal', title: 'Internal', description: 'Not a public page.' },
    ]);
    const privacy = await doc('legal:privacy');
    expect(privacy.kind).toBe('legal');
    expect(privacy.url).toBe('https://oxy.so/transparency/legal/privacy/');
    expect(privacy.content).toContain('Oxy Platforms, Inc.');
    expect(privacy.content).not.toContain('<');
    const sustain = await doc('page:sustain');
    expect(sustain.url).toBe('https://oxy.so/sustain/');
    expect(sustain.content).not.toContain('Never shown as prose');
    expect(await ids()).not.toContain('page:unlisted-internal');
  });

  test('the help centre articles the site serves from its repository', async () => {
    const welcome = await doc('help:getting-started/welcome');
    expect(welcome.kind).toBe('help');
    expect(welcome.url).toBe('https://oxy.so/help/getting-started/welcome/');
    expect(welcome.content).not.toMatch(/<[A-Za-z]|^---$|^import /m);
    // A Spanish copy exists for this one: it is served as Spanish.
    const spanish = await doc('help:getting-started/welcome', 'es');
    expect(spanish.locale).toBe('es');
    expect(spanish.url).toBe('https://oxy.so/es/help/getting-started/welcome/');
    // One that is English only stays English, at its English address.
    const english = await doc('help:console/api-keys', 'es');
    expect(english.locale).toBe('en');
    expect(english.url).toBe('https://oxy.so/help/console/api-keys/');
  });
});

describe('unpublishing', () => {
  test('a post that is unpublished or deleted leaves the feed and moves the version', async () => {
    const [post] = await db
      .insert(newsroomPosts)
      .values({ slug: 'going-away', title: 'Going away', content: 'Text.', status: 'published' })
      .returning();
    expect(post).toBeDefined();
    const published = await version();
    expect(await ids()).toContain('newsroom:going-away');

    await db
      .update(newsroomPosts)
      .set({ status: 'draft' })
      .where(eq(newsroomPosts.slug, 'going-away'));
    const unpublished = await version();
    expect(unpublished).not.toBe(published);
    expect(await ids()).not.toContain('newsroom:going-away');

    await db
      .update(newsroomPosts)
      .set({ status: 'published' })
      .where(eq(newsroomPosts.slug, 'going-away'));
    expect(await ids()).toContain('newsroom:going-away');

    await db.delete(newsroomPosts).where(eq(newsroomPosts.slug, 'going-away'));
    expect(await version()).not.toBe(published);
    expect(await ids()).not.toContain('newsroom:going-away');
  });

  test('an unpublished help article and a removed product leave the feed the same way', async () => {
    await db
      .insert(helpArticles)
      .values({ slug: 'db-only-article', title: 'DB only', content: 'Body.', status: 'published' });
    await db.insert(products).values({
      productId: 'gone',
      name: 'Gone',
      tagline: 'Going soon',
      href: '/apps/gone',
      brand: '#000',
      mark: 'G',
    });
    const before = await version();
    expect(await ids()).toEqual(expect.arrayContaining(['help:db-only-article', 'product:gone']));

    await db
      .update(helpArticles)
      .set({ status: 'draft' })
      .where(eq(helpArticles.slug, 'db-only-article'));
    await db.delete(products).where(eq(products.productId, 'gone'));
    expect(await version()).not.toBe(before);
    const after = await ids();
    expect(after).not.toContain('help:db-only-article');
    expect(after).not.toContain('product:gone');
  });

  test('an edit moves the version and the text', async () => {
    await db
      .insert(newsroomPosts)
      .values({ slug: 'edited', title: 'Edited', content: 'First.', status: 'published' });
    const first = await version();
    await Bun.sleep(5);
    await db
      .update(newsroomPosts)
      .set({ content: 'Second.', updatedAt: new Date() })
      .where(eq(newsroomPosts.slug, 'edited'));
    expect(await version()).not.toBe(first);
    expect((await doc('newsroom:edited')).content).toBe('Second.');
  });

  test('a translation added later moves the version too', async () => {
    const [post] = await db
      .insert(newsroomPosts)
      .values({ slug: 'translated', title: 'Translated', content: 'English.', status: 'published' })
      .returning();
    const before = await version();
    await db.insert(translations).values({
      locale: 'es',
      collectionName: 'newsroom',
      documentId: postId(post),
      fields: { title: 'Traducido' },
    });
    expect(await version()).not.toBe(before);
  });
});

describe('locales', () => {
  test('a translated post is in its language at its own address; an untranslated one is English', async () => {
    const [post] = await db
      .insert(newsroomPosts)
      .values({
        slug: 'both',
        title: 'English title',
        content: 'English body.',
        status: 'published',
      })
      .returning();
    await db.insert(newsroomPosts).values({
      slug: 'only-english',
      title: 'Only English',
      content: 'Body.',
      status: 'published',
    });
    await db.insert(translations).values({
      locale: 'es',
      collectionName: 'newsroom',
      documentId: postId(post),
      fields: { title: 'Título', content: 'Cuerpo en español.' },
    });

    const spanish = await doc('newsroom:both', 'es');
    expect(spanish).toMatchObject({
      locale: 'es',
      title: 'Título',
      content: 'Cuerpo en español.',
      url: 'https://oxy.so/es/newsroom/both/',
    });
    const fallback = await doc('newsroom:only-english', 'es');
    expect(fallback).toMatchObject({
      locale: 'en',
      title: 'Only English',
      url: 'https://oxy.so/newsroom/only-english/',
    });
    // The feed is the same set of documents in every locale.
    expect(await ids('es')).toEqual(await ids('en'));
  });

  test('a row that carries no title translates nothing a reader sees', async () => {
    const [post] = await db
      .insert(newsroomPosts)
      .values({ slug: 'alt-only', title: 'English title', content: 'Body.', status: 'published' })
      .returning();
    await db.insert(translations).values({
      locale: 'es',
      collectionName: 'newsroom',
      documentId: postId(post),
      fields: { imageAlt: 'Una imagen' },
    });
    expect((await doc('newsroom:alt-only', 'es')).locale).toBe('en');
  });

  test('anything but the fifteen site locales is English', async () => {
    for (const locale of ['xx', 'EN-us', '', 'es-ES']) {
      expect((await feed(`?locale=${locale}`)).locale).toBe('en');
    }
    expect((await feed('?locale=ES')).locale).toBe('es');
    for (const locale of KNOWLEDGE_LOCALES)
      expect((await feed(`?locale=${locale}`)).locale).toBe(locale);
  });
});

describe('the contract', () => {
  test('the version is hex, at least 16 characters, and stable while nothing changes', async () => {
    const first = await version();
    expect(first).toMatch(/^[0-9a-f]{16,}$/);
    expect(await version()).toBe(first);
    expect((await feed()).version).toBe(first);
  });

  test('pages are at most 100 documents, in a stable order, core first', async () => {
    await db.insert(newsroomPosts).values(
      Array.from({ length: 130 }, (_, index) => ({
        slug: `post-${String(index).padStart(3, '0')}`,
        title: `Post ${index}`,
        content: 'Text.',
        status: 'published',
      })),
    );
    const first = await feed('?limit=1000&page=1');
    expect(first.documents).toHaveLength(100);
    expect(first.total).toBeGreaterThan(130);
    expect(first.pages).toBe(Math.ceil(first.total / 100));
    expect(first.page).toBe(1);
    const second = await feed('?limit=1000&page=2');
    expect(second.page).toBe(2);
    const all = [...first.documents, ...second.documents];
    expect(new Set(all.map((d) => d.id)).size).toBe(all.length);
    expect(all[0]?.kind).toBe('core');
    const order = all.map((d) => `${d.kind}:${d.id}`);
    expect(order).toEqual([...order].sort());
    // The same request answers the same page.
    expect((await feed('?limit=1000&page=2')).documents.map((d) => d.id)).toEqual(
      second.documents.map((d) => d.id),
    );
    expect((await feed('?limit=7')).documents).toHaveLength(7);
  });

  test('every document has the contract shape', async () => {
    await db.insert(newsroomPosts).values({
      slug: 'shape',
      title: 'A **bold** title',
      resume: 'A [linked](https://example.com) summary.',
      content: `# Heading\n\nSome *words* with [a link](https://example.com/x) and <b>html</b>.\n\n\`\`\`article-callout\n{"title":"Callout title","body":"Callout body","tone":"primary"}\n\`\`\`\n\n${'word '.repeat(5000)}`,
      tags: Array.from({ length: 20 }, (_, i) => `tag-${i}`),
      status: 'published',
    });
    const shaped = await doc('newsroom:shape');
    expect(shaped.title).toBe('A bold title');
    expect(shaped.summary).toBe('A linked summary.');
    expect(shaped.content).toContain('Heading');
    expect(shaped.content).toContain('a link');
    expect(shaped.content).toContain('Callout title');
    expect(shaped.content).not.toMatch(/[#*<>`]|\]\(|article-callout|https?:\/\/example/);
    expect(shaped.content.length).toBeLessThanOrEqual(12_000);
    expect(shaped.tags.length).toBeLessThanOrEqual(12);

    for (const every of (await feed('?limit=100')).documents) {
      expect(every.id).toMatch(/^(core|help|newsroom|page|product|legal):.+/);
      expect(every.id.startsWith(`${every.kind}:`)).toBe(true);
      expect(every.title.length).toBeGreaterThan(0);
      expect(every.content.length).toBeGreaterThan(0);
      expect(every.content.length).toBeLessThanOrEqual(12_000);
      expect(every.url).toMatch(/^https:\/\/oxy\.so\/(?:[a-z]{2}\/)?(?:[^?#\s]*\/)?$/);
      expect(every.tags.length).toBeLessThanOrEqual(12);
      expect(KNOWLEDGE_LOCALES).toContain(every.locale as (typeof KNOWLEDGE_LOCALES)[number]);
      expect(new Date(every.updatedAt).toISOString()).toBe(every.updatedAt);
    }
  });

  test('both endpoints are cacheable for thirty seconds and carry no cookie', async () => {
    for (const url of [`${base}/version`, `${base}?locale=es`]) {
      const response = await fetch(url);
      expect(response.headers.get('cache-control')).toBe('public, max-age=30, s-maxage=30');
      expect(response.headers.get('set-cookie')).toBeNull();
    }
  });

  test('it is read-only', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect((await fetch(base, { method })).status).toBe(404);
    }
  });
});
