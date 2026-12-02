import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  STATEMENTS_PATH,
  formatStatementDate,
  publishedStatements,
  statementPath,
} from '../src/lib/statements';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { classifyRoute, buildSitemapXml } from './sitemap';
import { buildStatementRoutes, parseStatementFile, readStatementFiles } from './statements-routes';
import statementDrafts, { STATEMENT_GLOB, publishedStatementFiles } from './vite-statement-drafts';

const FIXTURES = path.join(import.meta.dir, 'fixtures', 'statements');
const PRODUCTION_DIR = path.join(import.meta.dir, '..', 'src', 'content', 'statements');

const sitemapFor = (routes: ReturnType<typeof buildStatementRoutes>) =>
  buildSitemapXml(
    routes.map(({ url }) => ({ path: url, ...classifyRoute(url) })),
    { siteUrl: 'https://oxy.so', defaultLocale: 'en', localeCodes: ['es'] },
  );

describe('statements: empty state', () => {
  test('no files means no routes, so no document and no sitemap entry', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'statements-'));
    try {
      expect(buildStatementRoutes(await readStatementFiles(dir))).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true });
    }
    expect(buildStatementRoutes(await readStatementFiles(path.join(dir, 'missing')))).toEqual([]);
    expect(sitemapFor([])).not.toContain(STATEMENTS_PATH);
  });

  test('only drafts is also empty', async () => {
    const drafts = (await readStatementFiles(FIXTURES)).filter(
      ({ frontmatter }) => frontmatter.status === 'draft',
    );
    expect(drafts).toHaveLength(1);
    expect(buildStatementRoutes(drafts)).toEqual([]);
  });

  test('the production content directory holds no placeholder or fixture', async () => {
    const files = await readStatementFiles(PRODUCTION_DIR);
    expect(files.filter(({ slug }) => slug.startsWith('example'))).toEqual([]);
  });
});

describe('statements: published fixture', () => {
  test('writes an index and one document per published statement, never the draft', async () => {
    const routes = buildStatementRoutes(await readStatementFiles(FIXTURES));
    expect(routes.map(({ url }) => url)).toEqual([
      STATEMENTS_PATH,
      statementPath('example-statement'),
    ]);
    const xml = sitemapFor(routes);
    expect(xml).toContain('https://oxy.so/transparency/statements/');
    expect(xml).toContain('https://oxy.so/transparency/statements/example-statement/');
    expect(xml).not.toContain('example-draft');
  });

  test('the document carries the SEO and no-JavaScript prose', async () => {
    const [index, detail] = buildStatementRoutes(await readStatementFiles(FIXTURES));
    expect(detail?.seo).toMatchObject({
      title: 'Example statement',
      canonicalPath: '/transparency/statements/example-statement',
      ogType: 'article',
      publishedTime: '2026-01-15',
    });
    expect(detail?.seo).not.toHaveProperty('noIndex');
    expect(detail?.body.meta).toBe('January 15, 2026 · As of January 10, 2026');
    expect(detail?.body.markdown).toContain('## Sources');
    expect(detail?.body.markdown).not.toContain('status: published');
    // The translation supplies copy, never a second document.
    expect(detail?.body.markdown).not.toContain('marcador');
    expect(index?.body.markdown).toContain('(/transparency/statements/example-statement/)');
    expect(index?.body.markdown).not.toContain('Example draft');
  });

  test('statements stay out of locale mirrors while /transparency is untranslated', () => {
    expect(hasLocalizedVariants(statementPath('example-statement'))).toBe(false);
  });
});

describe('statements: content rules', () => {
  const valid = (extra = '') =>
    `---\ntitle: T\ndescription: D\ndate: 2026-01-01\nstatus: published\n${extra}---\nBody`;

  test('a malformed statement fails the build instead of vanishing', () => {
    expect(() => parseStatementFile('a.mdx', valid().replace('published', 'live'))).toThrow(
      /status/,
    );
    expect(() => parseStatementFile('a.mdx', valid().replace('2026-01-01', 'soon'))).toThrow(
      /date/,
    );
    expect(() => parseStatementFile('a.mdx', valid().replace('2026-01-01', '2026-02-30'))).toThrow(
      /calendar/,
    );
    expect(() => parseStatementFile('Bad_Slug.mdx', valid())).toThrow(/slug/);
    expect(() => parseStatementFile('a.mdx', '---\ntitle: T\n---\nBody')).toThrow(/front matter/);
  });

  test('a translation without a default-locale file is rejected', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'statements-'));
    try {
      await Bun.write(path.join(dir, 'only.es.mdx'), valid());
      await expect(readStatementFiles(dir)).rejects.toThrow(/no en file/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test('published statements are newest first and drafts are dropped', () => {
    const rows = [
      { slug: 'b', date: '2026-01-01', status: 'published' as const },
      { slug: 'draft', date: '2027-01-01', status: 'draft' as const },
      { slug: 'a', date: '2026-01-01', status: 'published' as const },
      { slug: 'c', date: '2026-06-01', status: 'published' as const },
    ];
    expect(publishedStatements(rows).map(({ slug }) => slug)).toEqual(['c', 'a', 'b']);
  });

  test('dates format by calendar day, in the requested locale', () => {
    expect(formatStatementDate('2026-01-01', 'en')).toBe('January 1, 2026');
    expect(formatStatementDate('2026-12-31', 'es')).toBe('31 de diciembre de 2026');
  });
});

describe('statements: production build', () => {
  const transform = statementDrafts().transform as (code: string, id: string) => unknown;
  const glob = `import.meta.glob(${STATEMENT_GLOB}); import.meta.glob(${STATEMENT_GLOB});`;

  test('the loader globs only published files, so a draft never enters the build', () => {
    expect(publishedStatementFiles(FIXTURES)).toEqual([
      './statements/example-statement.es.mdx',
      './statements/example-statement.mdx',
    ]);
    expect(publishedStatementFiles(path.join(FIXTURES, 'missing'))).toEqual([]);
  });

  test('a draft is absent from the rewritten loader', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'statements-'));
    try {
      const content = path.join(root, 'src', 'content');
      await Bun.write(
        path.join(content, 'statements', 'live.mdx'),
        '---\nstatus: published\n---\n',
      );
      await Bun.write(
        path.join(content, 'statements', 'secret-topic.mdx'),
        '---\nstatus: draft\n---\n',
      );
      const result = transform(glob, path.join(content, 'statements-loader.ts')) as {
        code: string;
      };
      expect(result.code).toContain('./statements/live.mdx');
      expect(result.code).not.toContain('secret-topic');
      expect(result.code).not.toContain('*.mdx');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('rewrites every glob in the real loader', () => {
    const loader = path.join(PRODUCTION_DIR, '..', 'statements-loader.ts');
    const source = readFileSync(loader, 'utf8');
    const result = transform(source, loader) as { code: string };
    expect(result.code).not.toContain(STATEMENT_GLOB);
    expect(source.split(STATEMENT_GLOB).length - 1).toBe(3);
  });

  test('fails the build if the loader stops carrying the glob, and ignores other files', () => {
    const loader = path.join(PRODUCTION_DIR, '..', 'statements-loader.ts');
    expect(() => transform('export {}', loader)).toThrow(/not found/);
    expect(transform(glob, '/repo/src/content/company-loader.ts')).toBeNull();
  });
});
