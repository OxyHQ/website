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
  LEGAL_SLUGS,
  PAGE_PATHS,
  PRODUCT_ID_SEGMENT,
  PRODUCT_PAGE_PATHS,
  RETIRED_PRODUCT_IDS,
  type ServedIn,
  SLUG_SEGMENT,
  servedIn,
} from '../data/supportKnowledgePaths.js';
import {
  KNOWLEDGE_PAGE_LIMIT,
  type KnowledgeDoc,
  type KnowledgeKind,
  type KnowledgePage,
} from '../contracts/supportKnowledge.js';
import { db } from '../db/postgres.js';
import { helpArticles, newsroomPosts, pages, products, translations } from '../db/schema/index.js';
import { HELP_ARTICLE_SLUG } from '../constants/helpSlug.js';
import { applyTranslation } from '../utils/applyTranslation.js';
import { getEnabledLocalesWithReadiness } from '../utils/localeReadiness.js';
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
 * Every document's `url` is a page the site serves, in the document's language
 * (`data/supportKnowledgePaths.ts`): a row the site has no page for is not a
 * document, and a language the site does not serve a page in is English.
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
  served: ServedIn,
): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = [];
  for (const document of set.documents) {
    const route = pathOf(document.slug);
    if (!route) continue;
    // A translated copy is the page's text only where the page is served in that language.
    const own = served(route, locale) ? document.variants.get(locale) : undefined;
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
  served: boolean,
): Localized<Row> {
  // A page the site does not serve in `locale` shows the text as stored.
  if (!served || !translation || !hasText(translation.fields, readable)) {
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

/**
 * The help articles written in the CMS. The site serves one at `/help/<slug>/`
 * (a server-rendered page, `docs/agent-rules.md`) when its slug is one lowercase
 * hyphen segment and no file of the repository has that slug; any other row has
 * no page and is not a document. A translation is the page's text in a language
 * only where it carries a title and a body, as the page itself counts it
 * (`translatedLocales`).
 */
async function helpDocs(
  locale: string,
  served: ServedIn,
  fileSlugs: ReadonlySet<string>,
): Promise<KnowledgeDoc[]> {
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
    .where(eq(helpArticles.status, 'published'));
  const servable = rows.filter(
    (row) => HELP_ARTICLE_SLUG.test(row.slug) && !fileSlugs.has(row.slug),
  );
  const own = await translationsOf(
    'help',
    locale,
    servable.map((row) => row._id),
  );
  return servable.map((row) => {
    const translation = own.get(row._id);
    const written =
      translation &&
      hasText(translation.fields, ['title']) &&
      hasText(translation.fields, ['content'])
        ? translation
        : undefined;
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, written, ['title'], served(`/help/${row.slug}`, locale));
    const content = plain(view.content);
    return {
      id: `help:${row.slug}`,
      kind: 'help' as const,
      title: plain(view.title, 300),
      summary: plain(view.summary, 500) || firstParagraph(content),
      content,
      url: knowledgeUrl(`/help/${row.slug}/`, language),
      tags: cleanTags(stringTags(view.tags)),
      locale: language,
      updatedAt: updatedAt.toISOString(),
    };
  });
}

async function newsroomDocs(locale: string, served: ServedIn): Promise<KnowledgeDoc[]> {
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
  // `/newsroom/:slug` is one path segment: a slug with a slash is not a page.
  const servable = rows.filter((row) => SLUG_SEGMENT.test(row.slug));
  const own = await translationsOf(
    'newsroom',
    locale,
    servable.map((row) => row._id),
  );
  return servable.map((row) => {
    // The article's own words, as `translatedLocales` counts them: a title.
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, own.get(row._id), ['title'], served(`/newsroom/${row.slug}`, locale));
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

/**
 * The page that introduces a product on oxy.so, or null when it has none: a
 * retired assistant redirects away, and a catalogue id that is not one path
 * segment cannot be `/apps/:name`. A product has a page of its own where the
 * catalogue points at one the site routes (`landingUrl`, else `href`); any other
 * shown product is on its `/apps/<id>/` page, which renders the catalogue row.
 */
export function productPath(
  productId: string,
  landingUrl: string | null,
  href: string,
): string | null {
  if (RETIRED_PRODUCT_IDS.includes(productId)) return null;
  const consolidated = CONSOLIDATED_PRODUCT_PATHS[productId];
  if (consolidated) return consolidated;
  for (const candidate of [landingUrl, href]) {
    const own = candidate?.startsWith('/') ? `${candidate.replace(/\/+$/, '')}/` : null;
    if (own && PRODUCT_PAGE_PATHS.includes(own)) return own;
  }
  return PRODUCT_ID_SEGMENT.test(productId) ? `/apps/${productId}/` : null;
}

async function productDocs(locale: string, served: ServedIn): Promise<KnowledgeDoc[]> {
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
  const located = rows.flatMap((row) => {
    const route = productPath(row.productId, row.landingUrl, row.href);
    return route ? [{ row, route }] : [];
  });
  const own = await translationsOf(
    'products',
    locale,
    located.map(({ row }) => row._id),
  );
  return located.map(({ row, route }) => {
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(
      row,
      locale,
      own.get(row._id),
      ['name', 'tagline', 'description'],
      served(route, locale),
    );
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
      url: knowledgeUrl(route, language),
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

async function pageDocs(
  locale: string,
  served: ServedIn,
): Promise<{ pages: KnowledgeDoc[]; legal: KnowledgeDoc[] }> {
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
  const wanted = rows
    .map((row) => {
      const legal = row.slug.startsWith(LEGAL_PREFIX);
      const slug = legal ? row.slug.slice(LEGAL_PREFIX.length) : row.slug;
      const route = legal
        ? LEGAL_SLUGS.includes(slug)
          ? `/transparency/legal/${slug}/`
          : undefined
        : PAGE_PATHS[row.slug];
      return route ? { row, legal, slug, route } : null;
    })
    .filter((entry) => entry !== null);
  const own = await translationsOf(
    'pages',
    locale,
    wanted.map(({ row }) => row._id),
  );
  const result = { pages: [] as KnowledgeDoc[], legal: [] as KnowledgeDoc[] };
  for (const { row, legal, slug, route } of wanted) {
    const {
      row: view,
      locale: language,
      updatedAt,
    } = localize(row, locale, own.get(row._id), ['title', 'sections'], served(route, locale));
    const body = sectionText(view.sections);
    const description = plain(view.description, 500);
    const content = clipText([description, body].filter(Boolean).join('\n\n'), MAX_CONTENT_CHARS);
    // A page with no words (the AI page holds only prompt phrases) says nothing to index.
    if (!content) continue;
    const target = legal ? result.legal : result.pages;
    target.push({
      id: `${legal ? 'legal' : 'page'}:${slug}`,
      kind: legal ? 'legal' : 'page',
      title: plain(view.title, 300),
      summary: description || firstParagraph(content),
      content,
      url: knowledgeUrl(route, language),
      tags: cleanTags(legal ? ['legal'] : []),
      locale: language,
      updatedAt: updatedAt.toISOString(),
    });
  }
  return result;
}

/* ─── The version ─── */

/**
 * The locales that have pages on the site (`translationReady`: the build mirrors
 * only those at `/<code>/…`, and the edge redirects every other prefix to the
 * English page). The same answer as `/api/locales`, which the prerender, the
 * sitemap and the redirects read.
 */
async function readyLocales(): Promise<string[]> {
  const locales = await getEnabledLocalesWithReadiness();
  return locales
    .filter((locale) => locale.translationReady)
    .map((locale) => locale.code)
    .sort();
}

/**
 * A hash that moves whenever any published document is added, changed or removed
 * in any locale, the core changes, a deploy changes a file, or a locale gains or
 * loses its pages (which moves the addresses of its documents). It reads two
 * small columns of each published row, and one digest per translated
 * collection, never a body.
 */
async function computeVersion(): Promise<{ version: string; ready: string[] }> {
  const [ready, posts, catalogue, cmsPages, translated, helpRows] = await Promise.all([
    readyLocales(),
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
    db
      .select({ id: helpArticles._id, slug: helpArticles.slug, updatedAt: helpArticles.updatedAt })
      .from(helpArticles)
      .where(eq(helpArticles.status, 'published')),
  ]);
  const fileSlugs = new Set(loadFiles().help.documents.map((document) => document.slug));
  const legal = await db
    .select({ id: pages._id, updatedAt: pages.updatedAt })
    .from(pages)
    .where(like(pages.slug, `${LEGAL_PREFIX}%`));

  const lines: string[] = [];
  const add = (kind: string, rows: { id: string; updatedAt: Date }[]): void => {
    for (const row of rows) lines.push(`${kind}:${row.id}:${row.updatedAt.toISOString()}`);
  };
  add(
    'help',
    helpRows.filter((row) => HELP_ARTICLE_SLUG.test(row.slug) && !fileSlugs.has(row.slug)),
  );
  add('newsroom', posts);
  add('product', catalogue);
  add('page', cmsPages);
  add('legal', legal);
  for (const row of translated) lines.push(`translations:${row.collection}:${row.digest}`);
  lines.sort();
  lines.push(`core:${CORE_REVISION}`);
  lines.push(`files:${loadFiles().help.revision}:${loadFiles().company.revision}`);
  lines.push(`locales:${ready.join(',')}`);
  return {
    version: createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 32),
    ready,
  };
}

export async function getKnowledgeVersion(): Promise<string> {
  return (await computeVersion()).version;
}

/* ─── The documents ─── */

function byKindThenId(a: KnowledgeDoc, b: KnowledgeDoc): number {
  if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

async function buildDocuments(locale: string, ready: readonly string[]): Promise<KnowledgeDoc[]> {
  const served = servedIn(new Set(ready));
  const { help, company } = loadFiles();
  // The help centre is its MDX files and the CMS articles the site serves at
  // `/help/<slug>/`; a file is the page when both have a slug.
  const fromFiles = fileDocs('help', help, locale, (slug) => `/help/${slug}/`, served);
  const [fromCms, news, catalogue, cms] = await Promise.all([
    helpDocs(locale, served, new Set(help.documents.map((document) => document.slug))),
    newsroomDocs(locale, served),
    productDocs(locale, served),
    pageDocs(locale, served),
  ]);
  const institutional = fileDocs(
    'page',
    company,
    locale,
    (slug) => COMPANY_DOCUMENT_PATHS[slug] ?? null,
    served,
  );
  const taken = new Set(institutional.map((doc) => doc.id));
  return [
    ...buildCoreDocs(locale, served),
    ...fromFiles,
    ...fromCms,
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

async function documentsFor(
  version: string,
  locale: string,
  ready: readonly string[],
): Promise<KnowledgeDoc[]> {
  const key = `${version}:${locale}`;
  const cached = built.get(key);
  if (cached) return cached;
  const documents = await buildDocuments(locale, ready);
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
  const { version, ready } = await computeVersion();
  const documents = await documentsFor(version, locale, ready);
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
