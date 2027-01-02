import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { and, asc, count, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import {
  categories,
  media,
  helpFeedback,
  helpArticles as table,
  translations,
} from '../db/schema/index.js';
import { populate, populateOne } from '../db/refs.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { adminOnly, isSiteAdmin } from '../middleware/siteAdmin.js';
import { localeMiddleware } from '../middleware/locale.js';
import { localizeMany, localizeOne } from '../utils/localize.js';
import { toErrorMessage } from '../utils/errorMessage.js';
import { parsePagination } from '../utils/parsePagination.js';
import { validate } from '../utils/validate.js';
import { HELP_ARTICLE_SLUG } from '../constants/helpSlug.js';

const router = Router();

// An explicit anonymous vote; repeated requests update one row, never inflate counts.
const feedbackSchema = z
  .object({
    slug: z
      .string()
      .max(200)
      .regex(/^[a-z0-9]+(?:[/-][a-z0-9]+)*$/),
    locale: z
      .string()
      .min(2)
      .max(35)
      .regex(/^[a-zA-Z]+(?:-[a-zA-Z0-9]+)*$/),
    token: z.uuid(),
    helpful: z.boolean(),
  })
  .strict();

router.post(
  '/feedback',
  rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }),
  async (req, res) => {
    const body = validate(feedbackSchema, req.body);
    await db
      .insert(helpFeedback)
      .values(body)
      .onConflictDoUpdate({
        target: [helpFeedback.slug, helpFeedback.locale, helpFeedback.token],
        set: { helpful: body.helpful, updatedAt: new Date() },
      });
    res.json({ ok: true });
  },
);

/** The referenced rows every response carries inline. */
const REFS = { coverImage: media, category: categories };

// Accept either a string (id/slug) or null to clear. Empty string becomes null.
const refSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

const helpArticleBodySchema = z.object({
  slug: z.string().min(1).max(120).regex(HELP_ARTICLE_SLUG),
  title: z.string().min(1),
  summary: z.string().optional().default(''),
  content: z.string().optional().default(''),
  category: refSchema,
  icon: z.string().optional().default(''),
  coverImage: refSchema,
  tags: z.array(z.string()).optional().default([]),
  featured: z.boolean().optional().default(false),
  status: z.enum(['draft', 'published']).optional().default('published'),
  publishedAt: z.string().optional(),
  order: z.number().optional().default(0),
});

const helpArticleUpdateSchema = helpArticleBodySchema.partial().omit({ slug: true });

const listQuerySchema = z
  .object({
    category: z.string().optional(),
    tag: z.string().optional(),
    featured: z.string().optional(),
    status: z.enum(['draft', 'published']).optional(),
    limit: z.string().optional(),
    page: z.string().optional(),
    locale: z.string().optional(),
    /** `true`: the article cards only, without each article's body. */
    brief: z.string().optional(),
  })
  .passthrough();

const detailQuerySchema = z
  .object({
    preview: z.string().optional(),
    locale: z.string().optional(),
  })
  .passthrough();

const slugParamsSchema = z.object({ slug: z.string().min(1) });

/**
 * Name, on each article, the locales it has a translation in: `translatedLocales`.
 *
 * A locale request is always answered (an untranslated article comes back in the
 * default language), so the response alone cannot say whether `/es/help/<slug>/`
 * is Spanish or English under a Spanish URL. A row counts only when it carries
 * both a title and a body: that is what a reader sees. One query per page.
 */
async function attachTranslatedLocales<T extends { _id: string }>(
  articles: T[],
): Promise<Array<T & { translatedLocales: string[] }>> {
  const ids = articles.map((article) => article._id);
  const byArticle = new Map<string, string[]>();
  if (ids.length > 0) {
    const rows = await db
      .select({ documentId: translations.documentId, locale: translations.locale })
      .from(translations)
      .where(
        and(
          eq(translations.collectionName, 'help'),
          inArray(translations.documentId, ids),
          sql`coalesce(${translations.fields}->>'title', '') <> ''`,
          sql`coalesce(${translations.fields}->>'content', '') <> ''`,
        ),
      )
      .orderBy(asc(translations.locale), asc(translations._id));
    for (const row of rows) {
      byArticle.set(row.documentId, [...(byArticle.get(row.documentId) ?? []), row.locale]);
    }
  }
  return articles.map((article) => ({
    ...article,
    translatedLocales: byArticle.get(article._id) ?? [],
  }));
}

/** The most cards a brief listing carries: the help centre shows them on one page. */
const BRIEF_MAX_LIMIT = 100;

router.get('/', optionalAuth, localeMiddleware, async (req, res) => {
  const {
    category,
    tag,
    featured,
    status,
    limit = '20',
    page = '1',
    brief,
  } = validate(listQuerySchema, req.query);

  const filters: SQL[] = [];
  if (category) filters.push(eq(table.category, category));
  if (tag) filters.push(sql`${table.tags} @> ARRAY[${tag}]::text[]`);
  if (featured === 'true') filters.push(eq(table.featured, true));

  if (status === 'draft') {
    if (!(await isSiteAdmin(req))) return res.status(403).json({ error: 'Admin access required' });
    filters.push(eq(table.status, 'draft'));
  } else {
    filters.push(eq(table.status, 'published'));
  }
  const where = and(...filters);

  const { pageNum, limitNum, skip } = parsePagination(
    page,
    limit,
    brief === 'true' ? BRIEF_MAX_LIMIT : undefined,
  );
  const [rows, [totals]] = await Promise.all([
    db
      .select()
      .from(table)
      .where(where)
      .orderBy(asc(table.order), desc(table.publishedAt), asc(table._id))
      .offset(skip)
      .limit(limitNum),
    db.select({ value: count() }).from(table).where(where),
  ]);
  const total = Number(totals?.value ?? 0);
  const articles = await populate(rows, REFS);

  const localized = await localizeMany(req, 'help', articles);
  const result = (await attachTranslatedLocales(localized as Array<{ _id: string }>)).map(
    (article) => {
      if (brief !== 'true') return article;
      const { content: _content, ...card } = article as typeof article & { content?: string };
      return card;
    },
  );

  res.json({ articles: result, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.get('/:slug', optionalAuth, localeMiddleware, async (req, res) => {
  const { slug } = validate(slugParamsSchema, req.params);
  const { preview } = validate(detailQuerySchema, req.query);

  const [row] = await db.select().from(table).where(eq(table.slug, slug)).limit(1);
  const article = await populateOne(row, REFS);
  if (!article) return res.status(404).json({ error: 'Help article not found' });
  if (article.status === 'draft' && (preview !== 'true' || !(await isSiteAdmin(req)))) {
    return res.status(404).json({ error: 'Help article not found' });
  }
  const [localized] = await attachTranslatedLocales([
    (await localizeOne(req, 'help', article)) as { _id: string },
  ]);
  res.json(localized);
});

router.post('/', requireAuth, adminOnly, async (req, res) => {
  try {
    const body = validate(helpArticleBodySchema, req.body);
    const [existing] = await db
      .select({ id: table._id })
      .from(table)
      .where(eq(table.slug, body.slug))
      .limit(1);
    if (existing)
      return res.status(409).json({ error: 'Help article with this slug already exists' });
    const { publishedAt, ...rest } = body;
    const [created] = await db
      .insert(table)
      .values({ ...rest, publishedAt: publishedAt ? new Date(publishedAt) : new Date() } as never)
      .returning();
    const populated = await populateOne(created, REFS);
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ error: `Failed to create help article: ${toErrorMessage(err)}` });
  }
});

router.put('/:slug', requireAuth, adminOnly, async (req, res) => {
  const { slug } = validate(slugParamsSchema, req.params);
  try {
    const body = validate(helpArticleUpdateSchema, req.body);
    const { publishedAt, ...rest } = body;
    const patch: Record<string, unknown> = { ...rest };
    if (publishedAt) patch.publishedAt = new Date(publishedAt);
    const [updated] = await db
      .update(table)
      .set({ ...patch, updatedAt: new Date() } as never)
      .where(eq(table.slug, slug))
      .returning();
    const article = await populateOne(updated, REFS);
    if (!article) return res.status(404).json({ error: 'Help article not found' });
    res.json(article);
  } catch (err) {
    res.status(500).json({ error: `Failed to update help article: ${toErrorMessage(err)}` });
  }
});

router.delete('/:slug', requireAuth, adminOnly, async (req, res) => {
  const { slug } = validate(slugParamsSchema, req.params);
  try {
    const [article] = await db
      .delete(table)
      .where(eq(table.slug, slug))
      .returning({ id: table._id });
    if (!article) return res.status(404).json({ error: 'Help article not found' });
    res.json({ ok: true, slug });
  } catch (err) {
    res.status(500).json({ error: `Failed to delete help article: ${toErrorMessage(err)}` });
  }
});

export default router;
