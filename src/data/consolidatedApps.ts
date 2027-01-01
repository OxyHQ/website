/**
 * Apps whose page on oxy.so is the product page, not a second "app detail" one.
 *
 * `/apps/mention/` said the same thing as `/mention/` with less: two oxy.so
 * documents competing for one product, and neither could be the page that ranks
 * for it. The product page keeps the name; the detail URL is retired with a
 * permanent redirect (`functions/_middleware.ts`), is never prerendered or put
 * in the sitemap (`scripts/prerender.ts`), and nothing on the site links to it
 * (`appDetailPath`).
 */
export const CONSOLIDATED_APP_PATHS: Readonly<Record<string, string>> = {
  mention: '/mention/',
};

/** Where an app's page lives: its product page when it has one, else `/apps/<id>/`. */
export function appDetailPath(productId: string): string {
  return CONSOLIDATED_APP_PATHS[productId] ?? `/apps/${productId}/`;
}

/** True for an app whose `/apps/<id>/` detail page was retired. */
export function isConsolidatedApp(productId: string): boolean {
  return Object.hasOwn(CONSOLIDATED_APP_PATHS, productId);
}
