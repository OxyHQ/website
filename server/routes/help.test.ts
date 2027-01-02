import { beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { db } from '../db/postgres.js';
import { helpArticles, locales, translations } from '../db/schema/index.js';
import { ensureApp } from '../test/app.js';
import { resetDatabase } from '../test/helpers.js';
import { config } from '../config.js';
import { HELP_ARTICLE_SLUG } from '../constants/helpSlug.js';

/* What the public help routes serve: published articles for everybody, a draft
   for nobody, and — per article — the locales it is really translated into, so
   the site's pages never advertise a language the article is not written in. */

beforeAll(ensureApp);
beforeEach(async () => {
  await resetDatabase();
  await db.insert(locales).values([
    { code: 'en', name: 'English', nativeName: 'English', isDefault: true, enabled: true },
    { code: 'es', name: 'Spanish', nativeName: 'Español', enabled: true },
    { code: 'ca', name: 'Catalan', nativeName: 'Català', enabled: true },
  ]);
});

const get = (path: string) => fetch(`http://127.0.0.1:${config.port}/api/help${path}`);

async function article(slug: string, status: 'draft' | 'published' = 'published') {
  const [row] = await db
    .insert(helpArticles)
    .values({
      slug,
      title: `Title of ${slug}`,
      summary: `Summary of ${slug}`,
      content: `## Steps\n\nBody of ${slug}.`,
      status,
    })
    .returning();
  return row!;
}

describe('public help articles', () => {
  test('a published article is served; a draft and a missing slug are 404', async () => {
    await article('reset-password');
    await article('secret-plans', 'draft');
    const ok = await get('/reset-password');
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({
      slug: 'reset-password',
      content: expect.stringContaining('Body of reset-password.'),
      translatedLocales: [],
    });
    expect((await get('/secret-plans')).status).toBe(404);
    expect((await get('/secret-plans?preview=true')).status).toBe(404);
    expect((await get('/nothing-here')).status).toBe(404);
  });

  test('the list carries published articles only, with or without their bodies', async () => {
    await article('one');
    await article('two');
    await article('three', 'draft');
    const full = (await (await get('/')).json()) as {
      articles: Array<Record<string, unknown>>;
      total: number;
    };
    expect(full.total).toBe(2);
    expect(full.articles.map((entry) => entry.slug).sort()).toEqual(['one', 'two']);
    expect(full.articles.every((entry) => typeof entry.content === 'string')).toBe(true);
    const brief = (await (await get('/?brief=true&limit=100')).json()) as {
      articles: Array<Record<string, unknown>>;
    };
    expect(brief.articles).toHaveLength(2);
    expect(brief.articles.some((entry) => 'content' in entry)).toBe(false);
    expect((await get('/?status=draft')).status).toBe(403);
  });

  test('translatedLocales names the languages an article is written in', async () => {
    const translated = await article('translated');
    const partial = await article('partial');
    await db.insert(translations).values([
      {
        locale: 'es',
        collectionName: 'help',
        documentId: translated._id,
        fields: { title: 'Traducido', content: 'Cuerpo en español.' },
      },
      {
        locale: 'ca',
        collectionName: 'help',
        documentId: translated._id,
        fields: { title: 'Traduït', content: 'Cos en català.' },
      },
      // A title alone is not a translated article.
      {
        locale: 'es',
        collectionName: 'help',
        documentId: partial._id,
        fields: { title: 'Solo el título' },
      },
    ]);
    const detail = (await (await get('/translated?locale=es')).json()) as Record<string, unknown>;
    expect(detail).toMatchObject({
      title: 'Traducido',
      content: 'Cuerpo en español.',
      translatedLocales: ['ca', 'es'],
    });
    const list = (await (await get('/?locale=es')).json()) as {
      articles: Array<{ slug: string; translatedLocales: string[] }>;
    };
    const bySlug = Object.fromEntries(list.articles.map((entry) => [entry.slug, entry]));
    expect(bySlug.translated?.translatedLocales).toEqual(['ca', 'es']);
    expect(bySlug.partial?.translatedLocales).toEqual([]);
  });
});

describe('a CMS article slug', () => {
  test('is one lowercase path segment, so its page has exactly one address', () => {
    for (const ok of ['welcome', 'reset-password', 'two-factor-2']) {
      expect(HELP_ARTICLE_SLUG.test(ok)).toBe(true);
    }
    for (const bad of ['Welcome', 'a/b', 'a_b', '-a', 'a-', 'a--b', 'a b', '../x', '']) {
      expect(HELP_ARTICLE_SLUG.test(bad)).toBe(false);
    }
  });
});
