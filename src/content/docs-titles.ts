/**
 * The `<title>` of a synced documentation page.
 *
 * A page is titled `<page>, <package>`. A package's own index page is titled
 * with the package's name, so that rule read `Peable, Peable | Oxy` (and
 * `Mention, Mention`, `Bloom, Bloom`…): a title that repeats itself and says
 * nothing about the page. When the page's name IS the package's, the title says
 * what the page is instead.
 *
 * One function, because the build (`scripts/prerender.ts`) and the mounted page
 * (`src/pages/DocsPage.tsx`) both write this tag and must agree on it. The
 * documentation is English only (`UNTRANSLATED_PREFIXES`), so there is nothing
 * to localize yet; when the docs gain translated sources, this is the place.
 */

/** The titles of the index pages that say more than "<name> developer documentation". */
const INDEX_TITLES: Readonly<Record<string, string>> = {
  peable: 'Peable developer documentation: payments API',
};

/** True when a page carries the package's own name, i.e. it is the package's index. */
function isIndexPage(pageTitle: string, displayName: string): boolean {
  return pageTitle.trim().toLowerCase() === displayName.trim().toLowerCase();
}

export function docsPageTitle(
  pageTitle: string,
  pkg: { displayName: string; shortName: string },
): string {
  if (!isIndexPage(pageTitle, pkg.displayName)) return `${pageTitle}, ${pkg.displayName}`;
  return INDEX_TITLES[pkg.shortName] ?? `${pkg.displayName} developer documentation`;
}
