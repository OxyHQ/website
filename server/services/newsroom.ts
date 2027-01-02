import { and, asc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import { media, newsroomPosts, products, translations } from '../db/schema/index.js';

/* ──────────────────────────────────────────────
 * Newsroom representations, shared by the REST route and the MCP tools so a
 * post reads the same through both: the summary a listing carries, and the
 * product references a full post expands.
 * ──────────────────────────────────────────── */

/** Single-valued refs resolved inline on every post. */
export const NEWSROOM_REFS = { coverImage: media, ogImage: media };

/**
 * The public feed only needs the fields rendered by newsroom cards and rails.
 * In particular, selecting the markdown body here made every listing request
 * transfer every article before a visitor chose one to read.
 */
export const NEWSROOM_SUMMARY_COLUMNS = {
  _id: newsroomPosts._id,
  title: newsroomPosts.title,
  slug: newsroomPosts.slug,
  resume: newsroomPosts.resume,
  coverImage: newsroomPosts.coverImage,
  imageAlt: newsroomPosts.imageAlt,
  categories: newsroomPosts.categories,
  featured: newsroomPosts.featured,
  themePreset: newsroomPosts.themePreset,
  publishedAt: newsroomPosts.publishedAt,
};

export function toNewsroomSummary(post: Record<string, unknown>): Record<string, unknown> {
  return {
    _id: post._id,
    title: post.title,
    slug: post.slug,
    resume: post.resume,
    coverImage: post.coverImage,
    imageAlt: post.imageAlt,
    categories: post.categories,
    featured: post.featured,
    themePreset: post.themePreset,
    publishedAt: post.publishedAt,
  };
}

/**
 * `products` is an array of product ids, expanded to `productId` and `name`
 * only, in one query for the whole page.
 */
export async function attachProducts(
  posts: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  const ids = [...new Set(posts.flatMap((post) => (post.products as string[] | null) ?? []))];
  if (ids.length === 0) return posts;

  // `inArray`, not `= ANY(${ids})`: a JS array bound into a raw fragment
  // arrives as one scalar parameter, and Postgres reads the first id as an
  // array literal — `malformed array literal: "6a5074…"`, 22P02, on every
  // newsroom request. The typed builder expands the list into placeholders.
  const rows = await db
    .select({ _id: products._id, productId: products.productId, name: products.name })
    .from(products)
    .where(inArray(products._id, ids));
  const byId = new Map(rows.map((row) => [row._id, row]));

  for (const post of posts) {
    const refs = (post.products as string[] | null) ?? [];
    post.products = refs.map((id) => byId.get(id)).filter(Boolean);
  }
  return posts;
}

/** Populate only the media fields a card can render, without storage metadata. */
export async function attachSummaryCoverImages(
  posts: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  const ids = [
    ...new Set(
      posts
        .map((post) => post.coverImage)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ),
  ];
  if (ids.length === 0) {
    for (const post of posts) post.coverImage = null;
    return posts;
  }

  const rows = await db
    .select({ _id: media._id, url: media.url, thumbnails: media.thumbnails })
    .from(media)
    .where(and(inArray(media._id, ids), isNull(media.unavailableAt)));
  const byId = new Map(rows.map((row) => [row._id, row]));

  for (const post of posts) {
    const id = post.coverImage;
    post.coverImage = typeof id === 'string' ? (byId.get(id) ?? null) : null;
  }
  return posts;
}

/**
 * Name, on each post, the locales it has a translation in: `translatedLocales`.
 *
 * A locale request is always answered — a post with no translation comes back in
 * the default language — so the response alone cannot tell the build or the page
 * whether `/es/newsroom/<slug>` is Spanish or English under a Spanish URL. This
 * can. A row counts only when it carries a title: that is the article's own
 * words, where a row holding just an image description translates nothing a
 * reader sees. One query for the whole page of posts.
 */
export async function attachTranslatedLocales(
  posts: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  const byPost = new Map<string, string[]>();
  for (const row of await selectTranslatedRows(posts.map((post) => String(post._id)))) {
    byPost.set(row.documentId, [...(byPost.get(row.documentId) ?? []), row.locale]);
  }
  for (const post of posts) {
    post.translatedLocales = (byPost.get(String(post._id)) ?? []).sort();
  }
  return posts;
}

/**
 * The translation rows that count as a translation, for these posts: one query.
 * The single definition of "translated into", shared by `translatedLocales` and
 * the sitemap.
 */
async function selectTranslatedRows(
  postIds: readonly string[],
): Promise<{ documentId: string; locale: string; updatedAt: Date }[]> {
  const ids = [...new Set(postIds)];
  if (ids.length === 0) return [];
  return db
    .select({
      documentId: translations.documentId,
      locale: translations.locale,
      updatedAt: translations.updatedAt,
    })
    .from(translations)
    .where(
      and(
        eq(translations.collectionName, 'newsroom'),
        inArray(translations.documentId, ids),
        sql`coalesce(${translations.fields}->>'title', '') <> ''`,
      ),
    );
}

/** Most entries one sitemap page carries. */
export const NEWSROOM_SITEMAP_MAX_PAGE = 500;

export interface NewsroomSitemapEntry {
  slug: string;
  publishedAt: Date;
  updatedAt: Date;
  /** Each locale the post is translated into, and when that translation last changed. */
  translations: { locale: string; updatedAt: Date }[];
}

/**
 * What the sitemap needs to know about published posts, a page at a time.
 *
 * Only `status = 'published'` rows, whoever asks: this feeds a public file, so
 * it takes no session and has no way to widen the filter. The cursor is the
 * post's `_id` rather than an offset, so a post published or unpublished while
 * a crawler is walking the pages neither repeats nor skips another one.
 * `next` is the cursor for the following page, null on the last.
 */
export async function listNewsroomSitemapEntries(
  after: string | undefined,
  limit: number,
): Promise<{ entries: NewsroomSitemapEntry[]; next: string | null }> {
  const rows = await db
    .select({
      _id: newsroomPosts._id,
      slug: newsroomPosts.slug,
      publishedAt: newsroomPosts.publishedAt,
      updatedAt: newsroomPosts.updatedAt,
    })
    .from(newsroomPosts)
    .where(
      and(eq(newsroomPosts.status, 'published'), after ? gt(newsroomPosts._id, after) : undefined),
    )
    .orderBy(asc(newsroomPosts._id))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const translated = await selectTranslatedRows(page.map((row) => row._id));
  const byPost = new Map<string, { locale: string; updatedAt: Date }[]>();
  for (const row of translated) {
    byPost.set(row.documentId, [
      ...(byPost.get(row.documentId) ?? []),
      { locale: row.locale, updatedAt: row.updatedAt },
    ]);
  }
  return {
    entries: page.map((row) => ({
      slug: row.slug,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      translations: (byPost.get(row._id) ?? []).sort((a, b) => a.locale.localeCompare(b.locale)),
    })),
    next: rows.length > limit ? (page.at(-1)?._id ?? null) : null,
  };
}
