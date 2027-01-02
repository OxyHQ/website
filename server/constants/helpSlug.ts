/**
 * A CMS help article lives at `/help/<slug>/`, one path segment: lowercase words
 * joined by hyphens. The pattern is what makes every published article a
 * reachable, canonical URL, and keeps it clear of the category-and-name slugs of
 * the articles kept in the repository (`account/add-recovery-email`).
 *
 * The site and the edge read the same rule from `src/lib/helpCms.ts`
 * (`scripts/help-cms.test.ts` fails when the two differ).
 */
export const HELP_ARTICLE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
