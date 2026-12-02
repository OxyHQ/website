import type { StatementFrontmatter } from '../content/schemas';

/**
 * Company statements: dated, sourced declarations under the Transparency Center.
 *
 * The collection is driven entirely by the files in `src/content/statements/`.
 * While none of them is `published` the area does not exist: no document, no
 * sitemap entry, no link, and both routes answer 404. This module is the one
 * place that rule lives, shared by the SPA loader, the prerender and the tests.
 */

export const STATEMENTS_PATH = '/transparency/statements';

/** One statement per file name; a slug is also its URL segment. */
export const STATEMENT_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const statementPath = (slug: string): string => `${STATEMENTS_PATH}/${slug}`;

export interface StatementSummary {
  slug: string;
  title: string;
  description: string;
  date: string;
  status: StatementFrontmatter['status'];
}

/** Newest first; the slug breaks ties so the order never depends on read order. */
export function sortStatements<T extends Pick<StatementSummary, 'slug' | 'date'>>(
  statements: readonly T[],
): T[] {
  return [...statements].sort(
    (a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug),
  );
}

/** The statements the public site may show. Drafts never appear here. */
export function publishedStatements<T extends Pick<StatementSummary, 'slug' | 'date' | 'status'>>(
  statements: readonly T[],
): T[] {
  return sortStatements(statements.filter(({ status }) => status === 'published'));
}

/** `2026-12-02` as a long date. The calendar date is read in UTC so no timezone shifts it. */
export function formatStatementDate(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** The dateline under a statement's title: when it was issued, and what it is accurate to. */
export function statementDateline(
  { date, asOf }: Pick<StatementFrontmatter, 'date' | 'asOf'>,
  locale: string,
): { date: string; asOf?: string } {
  return {
    date: formatStatementDate(date, locale),
    asOf: asOf ? formatStatementDate(asOf, locale) : undefined,
  };
}
