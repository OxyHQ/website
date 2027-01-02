import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import {
  helpArticles,
  locales,
  newsroomPosts,
  pages,
  products,
  translations,
} from '../db/schema/index.js';
import { resetDatabase } from '../test/helpers.js';
import supportKnowledgeRouter from '../routes/supportKnowledge.js';
import type { KnowledgeDoc, KnowledgePage } from '../contracts/supportKnowledge.js';
import { isTranslatedRoute } from '../data/supportKnowledgePaths.js';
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

/** Every document of a locale, across its pages. */
async function everything(locale = 'en'): Promise<KnowledgeDoc[]> {
  const all: KnowledgeDoc[] = [];
  for (let page = 1; ; page += 1) {
    const current = await feed(`?locale=${locale}&page=${page}&limit=100`);
    all.push(...current.documents);
    if (page >= current.pages) return all;
  }
}

async function ids(locale = 'en'): Promise<string[]> {
  return (await everything(locale)).map((doc) => doc.id);
}

/**
 * Gives each of `codes` the pages the build mirrors: an enabled locale with at
 * least five translation rows (`MIN_TRANSLATIONS_FOR_LOCALE_URLS`). Any other
 * locale is not served at `/<code>/…`, whatever its rows say.
 */
async function ready(...codes: string[]): Promise<void> {
  await db
    .insert(locales)
    .values([{ code: 'en', name: 'English', nativeName: 'English', isDefault: true }]);
  for (const code of codes) {
    await db.insert(locales).values({ code, name: code, nativeName: code });
    await db.insert(translations).values(
      Array.from({ length: 5 }, (_, index) => ({
        locale: code,
        collectionName: 'settings',
        documentId: `filler-${index}`,
        fields: { label: 'x' },
      })),
    );
  }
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
  const found = (await everything(locale)).find((d) => d.id === id);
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
    // A published CMS article is a page at /help/live-help/.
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
    // A Spanish copy exists for this one: it is served as Spanish where the site has Spanish pages.
    expect((await doc('help:getting-started/welcome', 'es')).locale).toBe('en');
    resetKnowledgeCache();
    await ready('es');
    const spanish = await doc('help:getting-started/welcome', 'es');
    expect(spanish.locale).toBe('es');
    expect(spanish.url).toBe('https://oxy.so/es/help/getting-started/welcome/');
    // Every article has a Spanish and a Catalan copy (`scripts/help-cms.test.ts`).
    const apiKeys = await doc('help:console/api-keys', 'es');
    expect(apiKeys.locale).toBe('es');
    expect(apiKeys.url).toBe('https://oxy.so/es/help/console/api-keys/');
    // A language the site has no pages in is served the English article, at its English address.
    const german = await doc('help:console/api-keys', 'de');
    expect(german.locale).toBe('en');
    expect(german.url).toBe('https://oxy.so/help/console/api-keys/');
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

  test('a removed product leaves the feed; a help row nobody can open never was in it', async () => {
    await db.insert(helpArticles).values([
      { slug: 'db-article', title: 'DB article', content: 'Body.', status: 'published' },
      // No address: not one lowercase-hyphen segment.
      { slug: 'Not A Page', title: 'Nope', content: 'Body.', status: 'published' },
    ]);
    const withArticle = await version();
    const untouched = await ids();
    expect(untouched).toContain('help:db-article');
    expect(untouched).not.toContain('help:Not A Page');
    // A row with no address changes nothing the feed serves: neither its version.
    await db
      .update(helpArticles)
      .set({ title: 'Renamed', updatedAt: new Date() })
      .where(eq(helpArticles.slug, 'Not A Page'));
    expect(await version()).toBe(withArticle);
    await db.insert(products).values({
      productId: 'gone',
      name: 'Gone',
      tagline: 'Going soon',
      href: '/apps/gone',
      brand: '#000',
      mark: 'G',
    });
    const before = await version();
    expect(before).not.toBe(withArticle);
    expect(await ids()).toContain('product:gone');

    // Unpublishing an article removes it at once and moves the version.
    await db
      .update(helpArticles)
      .set({ status: 'draft' })
      .where(eq(helpArticles.slug, 'db-article'));
    expect(await version()).not.toBe(before);
    expect(await ids()).not.toContain('help:db-article');
    await db
      .update(helpArticles)
      .set({ status: 'published' })
      .where(eq(helpArticles.slug, 'db-article'));
    const restored = await version();
    await db.delete(products).where(eq(products.productId, 'gone'));
    expect(await version()).not.toBe(restored);
    expect(await ids()).not.toContain('product:gone');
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
    // Spanish has no pages yet: the article is English, at its English address.
    expect(await doc('newsroom:both', 'es')).toMatchObject({
      locale: 'en',
      title: 'English title',
      url: 'https://oxy.so/newsroom/both/',
    });
    resetKnowledgeCache();
    await ready('es');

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
    await ready('es');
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

/* ─── Every address is a page the site serves ───
   The set of servable addresses is read from the site itself, not from the
   feed's own tables: the route table of `src/App.tsx`, the help centre's MDX
   files, the legal catalogue, and the rows the public routes answer for
   (`scripts/support-knowledge-urls.test.ts` pins the feed's tables to the same
   sources and to the locale authority `hasLocalizedVariants`). */

const ROOT = new URL('../../', import.meta.url);
const readSource = (file: string): string => readFileSync(new URL(file, ROOT), 'utf8');

/** The paths `PublicRoutes` (oxy.so) mounts as pages: redirects (`<Navigate>`) and splats are not pages. */
function appRoutes(): { pages: Set<string>; splats: string[]; params: string[] } {
  const source = readSource('src/App.tsx');
  const start = source.indexOf('<Route index element={<HomePage />} />');
  const end = source.indexOf('function AppProviders');
  expect(start).toBeGreaterThan(0);
  const table = source.slice(start, end);
  const found = { pages: new Set<string>(['/']), splats: [] as string[], params: [] as string[] };
  for (const [, route, redirect] of table.matchAll(
    /<Route\s+path="([^"]+)"\s+element=\{\s*(<Navigate)?/g,
  )) {
    if (redirect || !route) continue;
    if (route.includes('*')) found.splats.push(`/${route}`);
    else if (route.includes(':')) found.params.push(`/${route}`);
    else found.pages.add(`/${route}`);
  }
  return found;
}

function legalCatalogue(): string[] {
  const source = readSource('src/lib/transparency.ts');
  const block = source.slice(
    source.indexOf('export const LEGAL_DOCUMENTS = ['),
    source.indexOf('] as const;'),
  );
  return [...block.matchAll(/slug: '([^']+)'/g)].map((match) => match[1] ?? '');
}

interface Rows {
  help: Set<string>;
  posts: Set<string>;
  shown: Set<string>;
}

/** Whether the site answers `url` with a page (not a 404, not a redirect). */
function isServable(url: string, rows: Rows, readyLocales: ReadonlySet<string>): boolean {
  const parsed = new URL(url);
  if (parsed.origin !== 'https://oxy.so' || parsed.search || parsed.hash) return false;
  if (!parsed.pathname.endsWith('/')) return false;
  let path = parsed.pathname;
  const prefix = /^\/([a-z]{2})(?=\/)/.exec(path)?.[1];
  // A two-letter first segment is a locale only when it is one (`/ai/` is a page).
  if (prefix && KNOWLEDGE_LOCALES.some((code) => code === prefix)) {
    if (prefix === 'en') return false;
    // `/<code>/…` is a page only where the locale has pages and the route has a translation.
    if (!readyLocales.has(prefix)) return false;
    path = path.slice(prefix.length + 1);
    if (!isTranslatedRoute(path, prefix)) return false;
  }
  const bare = path.replace(/\/+$/, '') || '/';
  const routes = appRoutes();
  if (routes.pages.has(bare)) return true;
  const segments = bare.split('/');
  if (segments[1] === 'help' && segments.length === 3 && rows.help.has(segments[2] ?? '')) {
    return true;
  }
  if (segments[1] === 'help' && segments.length > 2) {
    return existsSync(new URL(`src/content/help/${segments.slice(2).join('/')}.mdx`, ROOT));
  }
  if (segments[1] === 'newsroom' && segments.length === 3) return rows.posts.has(segments[2] ?? '');
  if (segments[1] === 'apps' && segments.length === 3) {
    const id = segments[2] ?? '';
    return rows.shown.has(id) && !['alia', 'codea', 'codex-extension', 'mention'].includes(id);
  }
  if (segments[1] === 'transparency' && segments[2] === 'legal' && segments.length === 4) {
    return legalCatalogue().includes(segments[3] ?? '');
  }
  return false;
}

describe('every address is a page the site serves', () => {
  async function seed(): Promise<Rows> {
    await ready('es', 'ca');
    const [both, only] = await db
      .insert(newsroomPosts)
      .values([
        { slug: 'translated-post', title: 'T', content: 'Body.', status: 'published' },
        { slug: 'english-post', title: 'E', content: 'Body.', status: 'published' },
        { slug: 'a/b', title: 'Slash', content: 'Body.', status: 'published' },
        { slug: 'draft-post', title: 'D', content: 'Body.', status: 'draft' },
      ])
      .returning();
    await db.insert(helpArticles).values([
      { slug: 'db-only', title: 'DB only', content: 'Body.', status: 'published' },
      { slug: 'db-draft', title: 'DB draft', content: 'Body.', status: 'draft' },
      { slug: 'Bad Slug', title: 'No page', content: 'Body.', status: 'published' },
      { slug: 'getting-started/welcome', title: 'Shadowed', content: 'Body.', status: 'published' },
    ]);
    const catalogue = await db
      .insert(products)
      .values(
        [
          { productId: 'plain', name: 'Plain', href: 'https://plain.example/' },
          { productId: 'homiio', name: 'Homiio', href: '/apps/homiio', landingUrl: '/homiio/' },
          { productId: 'mention', name: 'Mention', href: 'https://mention.example/' },
          { productId: 'nowhere', name: 'Nowhere', href: '/nowhere', landingUrl: '/nowhere/' },
          { productId: 'alia', name: 'Alia', href: 'https://gemies.ai/' },
          { productId: 'codea', name: 'Codea', href: 'https://gemies.ai/' },
          { productId: 'peable', name: 'Peable', href: '/peable', landingUrl: '/peable/' },
          { productId: 'odd id', name: 'Odd', href: 'https://odd.example/' },
          { productId: 'off', name: 'Off', href: 'https://off.example/', showOnProducts: false },
        ].map((row) => ({ brand: '#000', mark: 'X', tagline: 'What it does', ...row })),
      )
      .returning();
    const cms = await db
      .insert(pages)
      .values(
        [
          'home',
          'newsroom',
          'partners',
          'sustain',
          'ai',
          'legal-privacy',
          'legal-cookies',
          'legal-mention-terms',
          'legal-peable-terms',
          'unlisted-internal',
        ].map((slug) => ({
          slug,
          title: slug,
          description: `About ${slug}.`,
          sections: [{ type: 'text', heading: 'H', content: 'Words.' }],
        })),
      )
      .returning();
    const translate = async (
      collection: string,
      rows: { _id: string }[],
      codes: string[],
    ): Promise<void> => {
      for (const row of rows)
        for (const locale of codes)
          await db.insert(translations).values({
            locale,
            collectionName: collection,
            documentId: row._id,
            fields: { title: `${locale} ${row._id}`, name: `${locale} ${row._id}`, tagline: 'x' },
          });
    };
    // Spanish and Catalan have pages; French has a few stray rows, so no pages.
    await translate('newsroom', [{ _id: postId(both) }], ['es', 'ca', 'fr']);
    await translate('newsroom', [{ _id: postId(only) }], ['fr']);
    await translate('products', catalogue, ['es', 'fr']);
    await translate('pages', cms, ['es', 'ca', 'fr']);
    const [dbOnly] = await db
      .select({ _id: helpArticles._id })
      .from(helpArticles)
      .where(eq(helpArticles.slug, 'db-only'));
    await db.insert(translations).values([
      {
        locale: 'es',
        collectionName: 'help',
        documentId: dbOnly!._id,
        fields: { title: 'Solo en la base', content: 'Cuerpo.' },
      },
      // A title alone is not a translated article: its page is English.
      {
        locale: 'ca',
        collectionName: 'help',
        documentId: dbOnly!._id,
        fields: { title: 'Només títol' },
      },
    ]);
    return {
      help: new Set(['db-only']),
      posts: new Set(['translated-post', 'english-post']),
      shown: new Set(catalogue.filter((row) => row.showOnProducts).map((row) => row.productId)),
    };
  }

  test('in every locale, no document points at a page that is not there', async () => {
    const rows = await seed();
    const readyLocales = new Set(['es', 'ca']);
    const seen = new Set<string>();
    for (const locale of KNOWLEDGE_LOCALES) {
      const documents = await everything(locale);
      expect(documents.length).toBeGreaterThan(30);
      for (const document of documents) {
        expect({
          id: document.id,
          locale,
          url: document.url,
          servable: isServable(document.url, rows, readyLocales),
        }).toEqual({
          id: document.id,
          locale,
          url: document.url,
          servable: true,
        });
        // The address is in the language of the text, and only a language with pages has its own.
        expect(document.locale === 'en' || readyLocales.has(document.locale)).toBe(true);
        expect(new URL(document.url).pathname.startsWith(`/${document.locale}/`)).toBe(
          document.locale !== 'en',
        );
        seen.add(document.url);
      }
    }
    expect(seen.size).toBeGreaterThan(60);
  });

  test('the check fails on a page that is not there', async () => {
    const rows = await seed();
    const readyLocales = new Set(['es', 'ca']);
    for (const url of [
      'https://oxy.so/help/db-draft/',
      'https://oxy.so/help/Bad%20Slug/',
      'https://oxy.so/ca/help/db-only-not-there/',
      'https://oxy.so/apps/alia/',
      'https://oxy.so/apps/off/',
      'https://oxy.so/newsroom/draft-post/',
      'https://oxy.so/nowhere/',
      'https://oxy.so/transparency/legal/mention-terms/',
      'https://oxy.so/fr/newsroom/translated-post/',
      'https://oxy.so/es/peable/',
      'https://oxy.so/es/transparency/legal/cookies/',
      'https://oxy.so/en/pricing/',
    ]) {
      expect({ url, servable: isServable(url, rows, readyLocales) }).toEqual({
        url,
        servable: false,
      });
    }
  });

  test('a row the site has no page for is not a document', async () => {
    await seed();
    const listed = await ids();
    // Help: a published CMS article with an address is a page; a draft, a slug that is not one
    // segment and a row shadowed by a file are not.
    expect(listed).toContain('help:db-only');
    expect(listed).not.toContain('help:db-draft');
    expect(listed).not.toContain('help:Bad Slug');
    expect(listed.filter((id) => id.startsWith('help:')).length).toBeGreaterThan(1);
    const spanish = await doc('help:db-only', 'es');
    expect([spanish.locale, spanish.title, spanish.url]).toEqual([
      'es',
      'Solo en la base',
      'https://oxy.so/es/help/db-only/',
    ]);
    const catalan = await doc('help:db-only', 'ca');
    expect([catalan.locale, catalan.title, catalan.url]).toEqual([
      'en',
      'DB only',
      'https://oxy.so/help/db-only/',
    ]);
    expect((await doc('help:getting-started/welcome')).title).not.toBe('Shadowed');
    // Newsroom: a draft and a slug with a slash have no page.
    expect(listed).toContain('newsroom:translated-post');
    expect(listed).not.toContain('newsroom:draft-post');
    expect(listed).not.toContain('newsroom:a/b');
    // Products: shown, not retired, with a page of their own or a detail page.
    expect(listed).toEqual(
      expect.arrayContaining(['product:plain', 'product:homiio', 'product:mention']),
    );
    for (const id of ['alia', 'codea', 'off', 'odd id'])
      expect(listed).not.toContain(`product:${id}`);
    expect((await doc('product:plain')).url).toBe('https://oxy.so/apps/plain/');
    expect((await doc('product:homiio')).url).toBe('https://oxy.so/homiio/');
    expect((await doc('product:mention')).url).toBe('https://oxy.so/mention/');
    // A landing page the site does not route is introduced on the detail page instead.
    expect((await doc('product:nowhere')).url).toBe('https://oxy.so/apps/nowhere/');
    // Legal: only the documents the site lists.
    expect(listed).toEqual(expect.arrayContaining(['legal:privacy', 'legal:cookies']));
    expect(listed).not.toContain('legal:mention-terms');
    expect(listed).not.toContain('legal:peable-terms');
    // Pages: only the public ones.
    expect(listed).not.toContain('page:unlisted-internal');
  });

  test('a locale is served only where the site has its pages and the page a translation', async () => {
    await seed();
    // French has stray rows, not pages: everything is English, at its English address.
    for (const document of await everything('fr')) {
      expect(document.locale).toBe('en');
      expect(document.url.startsWith('https://oxy.so/fr/')).toBe(false);
    }
    // Spanish: an article with a translation, a legal document with one, a product on a translated route.
    expect(await doc('newsroom:translated-post', 'es')).toMatchObject({
      locale: 'es',
      url: 'https://oxy.so/es/newsroom/translated-post/',
    });
    expect((await doc('legal:privacy', 'es')).url).toBe(
      'https://oxy.so/es/transparency/legal/privacy/',
    );
    // A legal document with no translated copy, and a product whose page has none, stay English.
    expect((await doc('legal:cookies', 'es')).url).toBe(
      'https://oxy.so/transparency/legal/cookies/',
    );
    expect((await doc('product:peable', 'es')).url).toBe('https://oxy.so/peable/');
    expect((await doc('product:peable', 'es')).locale).toBe('en');
    // The institutional documents have no translated source.
    expect((await doc('page:manifesto', 'es')).url).toBe('https://oxy.so/transparency/manifesto/');
    // Core documents follow the same rule.
    expect((await doc('core:peable', 'es')).url).toBe('https://oxy.so/peable/');
    expect((await doc('core:mention', 'es')).url).toMatch(/^https:\/\/oxy\.so\/(es\/)?mention\/$/);
    // A locale that gains pages moves the version: its documents changed address.
    const before = await version();
    await db.insert(locales).values({ code: 'fr', name: 'fr', nativeName: 'fr' });
    await db.insert(translations).values(
      Array.from({ length: 4 }, (_, index) => ({
        locale: 'fr',
        collectionName: 'settings',
        documentId: `more-${index}`,
        fields: { label: 'x' },
      })),
    );
    // Five rows in all, with the stray ones: French now has pages.
    expect(await version()).not.toBe(before);
    expect((await doc('newsroom:translated-post', 'fr')).url).toBe(
      'https://oxy.so/fr/newsroom/translated-post/',
    );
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
