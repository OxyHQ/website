import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { DEFAULT_LOCALE, StatementFrontmatter, parseLocaleFromPath } from './schemas';
import { STATEMENT_SLUG, sortStatements, type StatementSummary } from '../lib/statements';
import type { MdxHeading } from '../../scripts/vite-mdx-headings';

/* ──────────────────────────────────────────────
 * statements-loader.ts
 *
 * Build-time loader for company statements, one MDX file per statement:
 *
 *   src/content/statements/<slug>.mdx        default locale
 *   src/content/statements/<slug>.es.mdx     translated body, same slug
 *
 * The directory ships empty. With no published statement `listStatements()` is
 * empty, which is what keeps the routes at 404 and the Transparency hub free of
 * links. Authoring guide: `docs/statements.md`.
 *
 * Drafts exist only in development, where an author previews them. A production
 * build empties them out (`scripts/vite-statement-drafts.ts`) and this loader
 * ignores them as well, so neither the text nor the entry can reach a visitor.
 * ──────────────────────────────────────────── */

export interface StatementEntry {
  slug: string;
  locale: string;
  frontmatter: StatementFrontmatter;
  /** The statement's own `##`–`####` headings, for a table of contents. */
  headings: MdxHeading[];
  Component: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
}

const frontmatterModules = import.meta.glob<unknown>('./statements/*.mdx', {
  eager: true,
  import: 'frontmatter',
});
const headingModules = import.meta.glob<MdxHeading[]>('./statements/*.mdx', {
  eager: true,
  import: 'headings',
});
const componentModules = import.meta.glob<{ default: ComponentType<Record<string, unknown>> }>(
  './statements/*.mdx',
);

const DRAFTS_VISIBLE = import.meta.env.DEV;

function buildIndex(): Map<string, Map<string, StatementEntry>> {
  const bySlug = new Map<string, Map<string, StatementEntry>>();

  for (const [file, rawFrontmatter] of Object.entries(frontmatterModules)) {
    const { slug, locale } = parseLocaleFromPath(file.replace(/^\.\/statements\//, ''));
    const status = (rawFrontmatter as { status?: unknown } | undefined)?.status;
    if (status !== 'published' && !DRAFTS_VISIBLE) continue;

    const parsed = StatementFrontmatter.safeParse(rawFrontmatter);
    const loadComponent = componentModules[file];
    if (!STATEMENT_SLUG.test(slug) || !parsed.success || !loadComponent) {
      console.error(`[statements-loader] ignoring invalid statement ${file}`);
      continue;
    }

    const locales = bySlug.get(slug) ?? new Map<string, StatementEntry>();
    locales.set(locale, {
      slug,
      locale,
      frontmatter: parsed.data,
      headings: headingModules[file] ?? [],
      Component: lazy(loadComponent),
    });
    bySlug.set(slug, locales);
  }

  return bySlug;
}

const index = buildIndex();

/**
 * One statement, in `locale` when a translation exists and in the default
 * locale otherwise. `null` when there is no such statement to show. The
 * default-locale file decides whether a statement exists and is published.
 */
export function loadStatement(slug: string, locale = DEFAULT_LOCALE): StatementEntry | null {
  const locales = index.get(slug);
  const base = locales?.get(DEFAULT_LOCALE);
  if (!locales || !base) return null;
  if (base.frontmatter.status !== 'published' && !DRAFTS_VISIBLE) return null;
  return locales.get(locale) ?? base;
}

/**
 * The statements to list, newest first. Published ones only unless `drafts` is
 * set, which only has an effect in development.
 */
export function listStatements(
  locale = DEFAULT_LOCALE,
  { drafts = false } = {},
): StatementSummary[] {
  const summaries: StatementSummary[] = [];
  for (const slug of index.keys()) {
    const base = loadStatement(slug);
    if (!base) continue;
    const { date, status } = base.frontmatter;
    if (status !== 'published' && !drafts) continue;
    const { title, description } = (loadStatement(slug, locale) ?? base).frontmatter;
    summaries.push({ slug, title, description, date, status });
  }
  return sortStatements(summaries);
}
