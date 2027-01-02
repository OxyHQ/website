import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { and, eq, inArray, like, not, sql } from 'drizzle-orm';
import { buildCoreDocs, CORE_REVISION } from '../data/supportKnowledgeCore.js';
import {
  COMPANY_DOCUMENT_PATHS,
  CONSOLIDATED_PRODUCT_PATHS,
  LEGAL_PREFIX,
  PAGE_PATHS,
} from '../data/supportKnowledgePaths.js';
import {
  KNOWLEDGE_PAGE_LIMIT,
  type KnowledgeDoc,
  type KnowledgeKind,
  type KnowledgePage,
} from '../contracts/supportKnowledge.js';
import { db } from '../db/postgres.js';
import { helpArticles, newsroomPosts, pages, products, translations } from '../db/schema/index.js';
import { applyTranslation } from '../utils/applyTranslation.js';
import {
  cleanTags,
  clipText,
  DEFAULT_KNOWLEDGE_LOCALE,
  firstParagraph,
  KNOWLEDGE_LOCALES,
  knowledgeUrl,
  MAX_CONTENT_CHARS,
  parseFrontMatter,
  resolveKnowledgeLocale,
  toPlainText,
} from './supportKnowledgeText.js';

/* ──────────────────────────────────────────────
 * The public support knowledge feed (`GET /api/support/knowledge`): everything
 * a visitor could ask the support assistant about Oxy, as plain text, so that
 * Gemies' assistant can index it. `docs/SUPPORT-KNOWLEDGE.md` is the contract.
 *
 * Nothing here is an index. Every request reads the live tables: what it serves
 * is what is published now, so unpublishing or deleting a row removes its
 * document from both endpoints at once. The only cache is of the text built for
 * one (version, locale), and the version is recomputed, from the rows'
 * `updated_at`, on every request.
 * ──────────────────────────────────────────── */

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.resolve(SERVER_DIR, '..', '..', 'src', 'content');

/** A product a visitor can see in the catalogue. */
const PUBLIC_PRODUCT = eq(products.showOnProducts, true);

/* ─── Files: the help centre and the institutional pages are MDX in the repo ─── */

interface FileVariant {
  title: string;
  summary: string;
  content: string;
  tags: string[];
  updatedAt: string;
}

interface FileDocument {
  /** The slug under the content folder: `account/add-recovery-email`. */
  slug: string;
  variants: Map<string, FileVariant>;
}

interface FileSet {
  documents: FileDocument[];
  /** A hash of every byte of every file: the feed's version moves when a deploy changes one. */
  revision: string;
}

function listMdx(root: string): string[] {
  try {
    return readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.mdx'))
      .sort();
  } catch {
    return [];
  }
}

function isoDate(value: unknown, fallback: Date): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return fallback.toISOString();
}

/** Reads `<root>/**\/<slug>[.<locale>].mdx`. */
function readMdxTree(root: string, only?: ReadonlySet<string>): FileSet {
  const bySlug = new Map<string, FileDocument>();
  const hash = createHash('sha256');
  for (const name of listMdx(root)) {
    const match = /^(.*?)(?:\.([a-z]{2}))?\.mdx$/.exec(name.split(path.sep).join('/'));
    if (!match?.[1]) continue;
    const locale =
      match[2] && KNOWLEDGE_LOCALES.some((code) => code === match[2]) ? match[2] : null;
    const slug = locale
      ? match[1]
      : name
          .replace(/\.mdx$/, '')
          .split(path.sep)
          .join('/');
    if (only && !only.has(slug)) continue;
    const file = path.join(root, name);
    const source = readFileSync(file, 'utf8');
    hash.update(`${name}\0${source}\0`);
    const { data, body } = parseFrontMatter(source);
    const content = clipText(toPlainText(body), MAX_CONTENT_CHARS);
    const title = typeof data.title === 'string' ? toPlainText(data.title) : slug;
    const description = typeof data.description === 'string' ? toPlainText(data.description) : '';
    const tags = Array.isArray(data.tags) ? data.tags : [];
    const document = bySlug.get(slug) ?? { slug, variants: new Map() };
    document.variants.set(locale ?? DEFAULT_KNOWLEDGE_LOCALE, {
      title,
      summary: description || firstParagraph(content),
      content,
      tags: cleanTags([...tags, ...(typeof data.category === 'string' ? [data.category] : [])]),
      updatedAt: isoDate(data.updated ?? data.date, statSync(file).mtime),
    });
    bySlug.set(slug, document);
  }
  return {
    documents: [...bySlug.values()].sort((a, b) =>
      a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0,
    ),
    revision: hash.digest('hex'),
  };
}

interface Files {
  help: FileSet;
  company: FileSet;
}

let files: Files | null = null;

/** Read once per process: these files only change with a deploy, which restarts the task. */
function loadFiles(): Files {
  files ??= {
    help: readMdxTree(path.join(CONTENT_DIR, 'help')),
    company: readMdxTree(
      path.join(CONTENT_DIR, 'company'),
      new Set(Object.keys(COMPANY_DOCUMENT_PATHS)),
    ),
  };
  return files;
}

function fileDocs(
  kind: KnowledgeKind,
  set: FileSet,
  locale: string,
  pathOf: (slug: string) => string | null,
): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = [];
  for (const document of set.documents) {
    const route = pathOf(document.slug);
    if (!route) continue;
    const own = document.variants.get(locale);
    const variant = own ?? document.variants.get(DEFAULT_KNOWLEDGE_LOCALE);
    if (!variant) continue;
    const language = own ? locale : DEFAULT_KNOWLEDGE_LOCALE;
    docs.push({
      id: `${kind}:${document.slug}`,
      kind,
      title: variant.title,
      summary: clipText(variant.summary, 500),
      content: variant.content,
      url: knowledgeUrl(route, language),
      tags: variant.tags,
      locale: language,
      updatedAt: variant.updatedAt,
    });
  }
  return docs;
}

/* ─── Tables ─── */

type TranslatedCollection = 'help' | 'newsroom' | 'products' | 'pages';

interface Translation {
  documentId: string;
  fields: Record<string, unknown>;
  updatedAt: Date;
}

/** The locale's translation rows of the given documents. Nothing on the default locale. */
async function translationsOf(
  collection: TranslatedCollection,
  locale: string,
  ids: string[],
): Promise<Map<string, Translation>> {
  const found = new Map<string, Translation>();
  if (locale === DEFAULT_KNOWLEDGE_LOCALE || ids.length === 0) return found;
  const rows = await db
    .select({
      documentId: translations.documentId,
      fields: translations.fields,
      updatedAt: translations.updatedAt,
    })
    .from(translations)
    .where(
      and(
        eq(translations.locale, locale),
        eq(translations.collectionName, collection),
        inArray(translations.documentId, ids),
      ),
    );
  for (const row of rows) found.set(row.documentId, row);
  return found;
}

function hasText(fields: Record<string, unknown>, names: readonly string[]): boolean {
  return names.some((name) => {
    const value = fields[name];
    if (typeof value === 'string') return value.trim().length > 0;
    return Array.isArray(value) && value.length > 0;
  });
}

interface Localized<Row> {
  row: Row;
  locale: string;
  updatedAt: Date;
}

/**
 * The row in the locale, when it has a translation that says something in
 * `readable` (a row that only carries an image description translates nothing a
 * reader sees); otherwise the row as stored, in the default language.
 */
function localize<Row extends { _id: string; updatedAt: Date }>(
  row: Row,
  locale: string,
  translation: Translation | undefined,
  readable: readonly string[],
): Localized<Row> {
  if (!translation || !hasText(translation.fields, readable)) {
    return { row, locale: DEFAULT_KNOWLEDGE_LOCALE, updatedAt: row.updatedAt };
  }
  return {
    row: applyTranslation(row as unknown as Record<string, unknown>, translation) as unknown as Row,
    locale,
    updatedAt: new Date(Math.max(translation.updatedAt.getTime(), row.updatedAt.getTime())),
  };
}

function plain(value: unknown, max = MAX_CONTENT_CHARS): string {
  return typeof value === 'string' ? clipText(toPlainText(value), max) : '';
}

function stringTags(value: unknown): string[] {
  return Array.isArray(value) ? value : [];
}

async function helpDocs(locale: string, fileHelp: KnowledgeDoc[]): Promise<KnowledgeDoc[]> {
  const rows = await db
    .select({
      _id: helpArticles._id,
      slug: helpArticles.slug,
      title: helpArticles.title,
      summary: helpArticles.summary,
      content: helpArticles.content,
      tags: helpArticles.tags,
      updatedAt: helpArticles.updatedAt,
    })
    .from(helpArticles)
    // The same filter the public list applies: nothing but published.
    .where(eq(helpArticles.status, 'published'));
  const shadowed = new Set(fileHelp.map((doc) => doc.id));
  const fresh = rows.filter((row) => !shadowed.has(`help:${row.slug}`));
  const own = await translationsOf(
    'help',
    locale,
    fresh.map((row) => row._id),
  );
  return fresh.map((row) => {
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, own.get(row._id), ['title', 'summary', 'content']);
    const content = plain(view.content);
    return {
      id: `help:${row.slug}`,
      kind: 'help' as const,
      title: plain(view.title, 300),
      summary: view.summary ? plain(view.summary, 500) : firstParagraph(content),
      content,
      url: knowledgeUrl(`/help/${row.slug}/`, language),
      tags: cleanTags(stringTags(view.tags)),
      locale: language,
      updatedAt: updatedAt.toISOString(),
    };
  });
}

async function newsroomDocs(locale: string): Promise<KnowledgeDoc[]> {
  const rows = await db
    .select({
      _id: newsroomPosts._id,
      slug: newsroomPosts.slug,
      title: newsroomPosts.title,
      resume: newsroomPosts.resume,
      description: newsroomPosts.description,
      content: newsroomPosts.content,
      tags: newsroomPosts.tags,
      categories: newsroomPosts.categories,
      updatedAt: newsroomPosts.updatedAt,
    })
    .from(newsroomPosts)
    // As the public list and the post page do: published, and nothing else.
    .where(eq(newsroomPosts.status, 'published'));
  const own = await translationsOf(
    'newsroom',
    locale,
    rows.map((row) => row._id),
  );
  return rows.map((row) => {
    // The article's own words, as `translatedLocales` counts them: a title.
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, own.get(row._id), ['title']);
    const content = plain(view.content);
    const lead = plain(view.resume, 500) || plain(view.description, 500);
    return {
      id: `newsroom:${row.slug}`,
      kind: 'newsroom' as const,
      title: plain(view.title, 300),
      summary: lead || firstParagraph(content),
      content,
      url: knowledgeUrl(`/newsroom/${row.slug}/`, language),
      tags: cleanTags([...stringTags(view.tags), ...stringTags(view.categories)]),
      locale: language,
      updatedAt: updatedAt.toISOString(),
    };
  });
}

/** Where a product is introduced on oxy.so. */
function productPath(productId: string, landingUrl: string | null, href: string): string {
  const internal = (value: string | null): string | null =>
    value?.startsWith('/') && !value.startsWith('//') && value !== '/' ? value : null;
  return (
    CONSOLIDATED_PRODUCT_PATHS[productId] ??
    internal(landingUrl) ??
    internal(href) ??
    `/apps/${productId}/`
  );
}

async function productDocs(locale: string): Promise<KnowledgeDoc[]> {
  const rows = await db
    .select({
      _id: products._id,
      productId: products.productId,
      name: products.name,
      tagline: products.tagline,
      description: products.description,
      href: products.href,
      landingUrl: products.landingUrl,
      lifecycle: products.lifecycle,
      section: products.section,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .where(PUBLIC_PRODUCT);
  const own = await translationsOf(
    'products',
    locale,
    rows.map((row) => row._id),
  );
  return rows.map((row) => {
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, own.get(row._id), ['name', 'tagline', 'description']);
    const name = plain(view.name, 200);
    const site = /^https?:\/\//.test(row.href) ? `${name} — ${row.href}` : '';
    const content = [plain(view.tagline), plain(view.description), site]
      .filter(Boolean)
      .join('\n\n');
    return {
      id: `product:${row.productId}`,
      kind: 'product' as const,
      title: name,
      summary: plain(view.tagline, 500) || firstParagraph(content),
      content,
      url: knowledgeUrl(productPath(row.productId, row.landingUrl, row.href), language),
      tags: cleanTags([row.lifecycle, row.section]),
      locale: language,
      updatedAt: updatedAt.toISOString(),
    };
  });
}

/** The words a CMS page's sections show; its prompt phrases are not prose. */
const SECTION_TEXT = new Set([
  'heading',
  'subheading',
  'content',
  'title',
  'description',
  'body',
  'text',
  'question',
  'answer',
  'label',
]);

function sectionText(sections: unknown): string {
  const parts: string[] = [];
  const walk = (value: unknown, key: string): void => {
    if (typeof value === 'string') {
      if (SECTION_TEXT.has(key)) parts.push(plain(value));
    } else if (Array.isArray(value)) {
      for (const entry of value) walk(entry, key);
    } else if (value && typeof value === 'object') {
      for (const [name, entry] of Object.entries(value)) walk(entry, name);
    }
  };
  walk(sections, '');
  return parts.filter(Boolean).join('\n\n');
}

async function pageDocs(locale: string): Promise<{ pages: KnowledgeDoc[]; legal: KnowledgeDoc[] }> {
  const rows = await db
    .select({
      _id: pages._id,
      slug: pages.slug,
      title: pages.title,
      description: pages.description,
      sections: pages.sections,
      updatedAt: pages.updatedAt,
    })
    .from(pages);
  const wanted = rows.filter((row) => row.slug.startsWith(LEGAL_PREFIX) || PAGE_PATHS[row.slug]);
  const own = await translationsOf(
    'pages',
    locale,
    wanted.map((row) => row._id),
  );
  const result = { pages: [] as KnowledgeDoc[], legal: [] as KnowledgeDoc[] };
  for (const row of wanted) {
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, own.get(row._id), ['title', 'sections']);
    const body = sectionText(view.sections);
    const description = plain(view.description, 500);
    const content = clipText([description, body].filter(Boolean).join('\n\n'), MAX_CONTENT_CHARS);
    // A page with no words (the AI page holds only prompt phrases) says nothing to index.
    if (!content) continue;
    const legal = row.slug.startsWith(LEGAL_PREFIX);
    const slug = legal ? row.slug.slice(LEGAL_PREFIX.length) : row.slug;
    const target = legal ? result.legal : result.pages;
    target.push({
      id: `${legal ? 'legal' : 'page'}:${slug}`,
      kind: legal ? 'legal' : 'page',
      title: plain(view.title, 300),
      summary: description || firstParagraph(content),
      content,
      url: knowledgeUrl(
        legal ? `/transparency/legal/${slug}/` : (PAGE_PATHS[row.slug] ?? '/'),
        language,
      ),
      tags: cleanTags(legal ? ['legal'] : []),
      locale: language,
      updatedAt: updatedAt.toISOString(),
    });
  }
  return result;
}

/* ─── The version ─── */

/**
 * A hash that moves whenever any published document is added, changed or removed
 * in any locale, the core changes, or a deploy changes a file. It reads two
 * small columns of each published row, and one digest per translated
 * collection, never a body.
 */
export async function getKnowledgeVersion(): Promise<string> {
  const [help, posts, catalogue, cmsPages, translated] = await Promise.all([
    db
      .select({ id: helpArticles._id, updatedAt: helpArticles.updatedAt })
      .from(helpArticles)
      .where(eq(helpArticles.status, 'published')),
    db
      .select({ id: newsroomPosts._id, updatedAt: newsroomPosts.updatedAt })
      .from(newsroomPosts)
      .where(eq(newsroomPosts.status, 'published')),
    db
      .select({ id: products._id, updatedAt: products.updatedAt })
      .from(products)
      .where(PUBLIC_PRODUCT),
    db
      .select({ id: pages._id, slug: pages.slug, updatedAt: pages.updatedAt })
      .from(pages)
      .where(
        and(
          not(like(pages.slug, `${LEGAL_PREFIX}%`)),
          inArray(pages.slug, Object.keys(PAGE_PATHS)),
        ),
      ),
    db.execute<{ collection: string; digest: string }>(sql`
      select collection_name as collection,
             md5(string_agg(document_id || ':' || locale || ':' || updated_at::text, ',' order by document_id, locale)) as digest
      from translations
      where collection_name in ('help', 'newsroom', 'products', 'pages')
      group by collection_name
    `),
  ]);
  const legal = await db
    .select({ id: pages._id, updatedAt: pages.updatedAt })
    .from(pages)
    .where(like(pages.slug, `${LEGAL_PREFIX}%`));

  const lines: string[] = [];
  const add = (kind: string, rows: { id: string; updatedAt: Date }[]): void => {
    for (const row of rows) lines.push(`${kind}:${row.id}:${row.updatedAt.toISOString()}`);
  };
  add('help', help);
  add('newsroom', posts);
  add('product', catalogue);
  add('page', cmsPages);
  add('legal', legal);
  for (const row of translated) lines.push(`translations:${row.collection}:${row.digest}`);
  lines.sort();
  lines.push(`core:${CORE_REVISION}`);
  lines.push(`files:${loadFiles().help.revision}:${loadFiles().company.revision}`);
  return createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 32);
}

/* ─── The documents ─── */

function byKindThenId(a: KnowledgeDoc, b: KnowledgeDoc): number {
  if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

async function buildDocuments(locale: string): Promise<KnowledgeDoc[]> {
  const { help, company } = loadFiles();
  const fromFiles = fileDocs('help', help, locale, (slug) => `/help/${slug}/`);
  const [fromHelp, news, catalogue, cms] = await Promise.all([
    helpDocs(locale, fromFiles),
    newsroomDocs(locale),
    productDocs(locale),
    pageDocs(locale),
  ]);
  const institutional = fileDocs(
    'page',
    company,
    locale,
    (slug) => COMPANY_DOCUMENT_PATHS[slug] ?? null,
  );
  const taken = new Set(institutional.map((doc) => doc.id));
  return [
    ...buildCoreDocs(locale),
    ...fromFiles,
    ...fromHelp,
    ...news,
    ...institutional,
    // A CMS row and an institutional file never share a slug today; if they did, the file is the page.
    ...cms.pages.filter((doc) => !taken.has(doc.id)),
    ...catalogue,
    ...cms.legal,
  ]
    .filter((doc) => doc.title.length > 0 && doc.content.length > 0)
    .sort(byKindThenId);
}

const CACHE_SIZE = KNOWLEDGE_LOCALES.length + 1;
/** The text built for one `version:locale`, newest last. */
const built = new Map<string, KnowledgeDoc[]>();

/** For the tests, which change rows and read the feed again at once. */
export function resetKnowledgeCache(): void {
  built.clear();
}

async function documentsFor(version: string, locale: string): Promise<KnowledgeDoc[]> {
  const key = `${version}:${locale}`;
  const cached = built.get(key);
  if (cached) return cached;
  const documents = await buildDocuments(locale);
  built.set(key, documents);
  while (built.size > CACHE_SIZE) {
    const oldest = built.keys().next().value;
    if (oldest === undefined) break;
    built.delete(oldest);
  }
  return documents;
}

export interface KnowledgeQuery {
  locale?: unknown;
  page?: unknown;
  limit?: unknown;
}

function positiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, max) : fallback;
}

/** One page of the documents in a locale, with the version they belong to. */
export async function getKnowledgePage(query: KnowledgeQuery): Promise<KnowledgePage> {
  const locale = resolveKnowledgeLocale(query.locale);
  const limit = positiveInt(query.limit, KNOWLEDGE_PAGE_LIMIT, KNOWLEDGE_PAGE_LIMIT);
  const page = positiveInt(query.page, 1, Number.MAX_SAFE_INTEGER);
  const version = await getKnowledgeVersion();
  const documents = await documentsFor(version, locale);
  const pageCount = Math.max(1, Math.ceil(documents.length / limit));
  return {
    version,
    locale,
    page,
    pages: pageCount,
    total: documents.length,
    documents: documents.slice((page - 1) * limit, page * limit),
  };
}
