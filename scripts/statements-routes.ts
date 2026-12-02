import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_LOCALE, StatementFrontmatter, parseLocaleFromPath } from '../src/content/schemas';
import {
  STATEMENT_SLUG,
  STATEMENTS_PATH,
  formatStatementDate,
  publishedStatements,
  statementDateline,
  statementPath,
} from '../src/lib/statements';
import { parseFrontmatter, stripFrontmatter } from './mdx-frontmatter';

/**
 * Build-time view of `src/content/statements/`: which documents the prerender
 * writes, and so what the sitemap lists. Nothing here is a flag. With no
 * published statement the list is empty and the area has no documents at all.
 */

export interface StatementFile {
  slug: string;
  locale: string;
  frontmatter: StatementFrontmatter;
  /** The document without its frontmatter. */
  markdown: string;
}

/** What the prerender needs of a route; `scripts/prerender.ts` adds its own types around it. */
export interface StatementRoute {
  url: string;
  seo: {
    title: string;
    description: string;
    canonicalPath: string;
    ogImage?: string;
    ogType?: string;
    publishedTime?: string;
  };
  body: { heading: string; meta?: string; standfirst?: string; markdown: string };
}

/**
 * Parse one statement file. Throws on anything malformed: a statement someone
 * meant to publish must fail the build loudly, not vanish from it.
 */
export function parseStatementFile(fileName: string, source: string): StatementFile {
  const { slug, locale } = parseLocaleFromPath(fileName);
  if (!STATEMENT_SLUG.test(slug)) {
    throw new Error(
      `[statements] "${fileName}": the slug must be lowercase letters, digits and hyphens`,
    );
  }
  const parsed = StatementFrontmatter.safeParse(parseFrontmatter(source));
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`[statements] "${fileName}" has invalid front matter (${problems})`);
  }
  return { slug, locale, frontmatter: parsed.data, markdown: stripFrontmatter(source) };
}

/** Every statement file in `dir`; an absent directory is an empty collection. */
export async function readStatementFiles(dir: string): Promise<StatementFile[]> {
  if (!existsSync(dir)) return [];
  const names = (await readdir(dir)).filter((name) => name.endsWith('.mdx')).sort();
  const files = await Promise.all(
    names.map(async (name) =>
      parseStatementFile(name, await readFile(path.join(dir, name), 'utf8')),
    ),
  );
  for (const file of files) {
    if (!files.some((other) => other.slug === file.slug && other.locale === DEFAULT_LOCALE)) {
      throw new Error(
        `[statements] "${file.slug}" has a translation but no ${DEFAULT_LOCALE} file`,
      );
    }
  }
  return files;
}

/**
 * The routes to prerender: the index and one document per published statement,
 * or nothing. The default-locale file decides whether a statement is published
 * and what its URL, date and metadata are; translations only supply body copy.
 * Locale-prefixed mirrors are not written, because `/transparency` is an
 * untranslated prefix (`src/lib/localizedRoute.ts`).
 */
export function buildStatementRoutes(files: readonly StatementFile[]): StatementRoute[] {
  const published = publishedStatements(
    files
      .filter(({ locale }) => locale === DEFAULT_LOCALE)
      .map((file) => ({ ...file, ...file.frontmatter })),
  );
  if (published.length === 0) return [];

  const index: StatementRoute = {
    url: STATEMENTS_PATH,
    seo: {
      title: 'Statements',
      description: 'Company statements, each published with its date and sources.',
      canonicalPath: STATEMENTS_PATH,
    },
    body: {
      heading: 'Statements',
      standfirst: 'Company statements, each published with its date and sources.',
      markdown: published
        .map(
          ({ slug, title, description, date }) =>
            `- [${title}](${statementPath(slug)}/): ${description} (${formatStatementDate(date, DEFAULT_LOCALE)})`,
        )
        .join('\n'),
    },
  };

  const details = published.map(({ slug, frontmatter, markdown }): StatementRoute => {
    const dateline = statementDateline(frontmatter, DEFAULT_LOCALE);
    return {
      url: statementPath(slug),
      seo: {
        title: frontmatter.title,
        description: frontmatter.description,
        canonicalPath: statementPath(slug),
        ogImage: frontmatter.ogImage,
        ogType: 'article',
        publishedTime: frontmatter.date,
      },
      body: {
        heading: frontmatter.title,
        meta: [dateline.date, dateline.asOf && `As of ${dateline.asOf}`]
          .filter(Boolean)
          .join(' · '),
        standfirst: frontmatter.description,
        markdown,
      },
    };
  });

  return [index, ...details];
}
