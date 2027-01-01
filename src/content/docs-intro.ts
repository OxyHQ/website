/**
 * The sentence that opens a product's documentation index and points at the
 * product itself.
 *
 * The documentation is synced from each repository, so its prose is not ours to
 * edit here; the pages a reader (and a crawler) reaches from the index should
 * still lead back to the product's own site and to its page on oxy.so. One
 * description, two renderers: `DocsProductIntro` for the mounted page and
 * `docsIntroMarkdown` for the document the build writes, so they cannot drift.
 */

export type DocsIntroPart = string | { readonly label: string; readonly href: string };

/** Keyed by a package's `shortName`. */
export const DOCS_PRODUCT_INTROS: Readonly<Record<string, readonly DocsIntroPart[]>> = {
  peable: [
    { label: 'Peable', href: 'https://peable.to/' },
    ' is the payments platform for Oxy. Read about the ',
    { label: 'Peable payment features', href: '/peable/' },
    ', then use this documentation to build with them.',
  ],
};

/** The intro's parts for a package's index page, or null when it has none. */
export function docsProductIntro(shortName: string): readonly DocsIntroPart[] | null {
  return DOCS_PRODUCT_INTROS[shortName] ?? null;
}

/**
 * `markdown` with the intro as its first paragraph. The page's own `# Title` is
 * dropped first: the document's `<h1>` is the page title already, and the
 * prerender only strips a title that is still the first line.
 */
export function withDocsIntro(shortName: string, markdown: string): string {
  const intro = docsProductIntro(shortName);
  if (!intro) return markdown;
  const sentence = intro
    .map((part) => (typeof part === 'string' ? part : `[${part.label}](${part.href})`))
    .join('');
  return `${sentence}\n\n${markdown.replace(/^\s*# .*\n/, '')}`;
}
