/**
 * Pages of products that no longer exist, and where their addresses go.
 *
 * The Alia assistant and the Codea coding assistant (the VS Code extension and
 * the CLI) were retired on 2027-01-01; Gemies is the assistant now and lives on
 * its own site. Every address they had on oxy.so answers ONE permanent
 * redirect to it, whatever its locale prefix or trailing slash, so a link, a
 * bookmark or a search result from before lands on a page that exists instead
 * of a 404 or a chain of hops.
 *
 * Applied by `functions/_middleware.ts`, not `_redirects`, of which Pages reads
 * only part (see docs/agent-rules.md). There is no oxy.so page for Gemies, so
 * the target is gemies.ai.
 *
 * Codea Studio (the code editor) is a different product and has no entry here.
 */
export const GEMIES_URL = 'https://gemies.ai/';

/**
 * A path matches when it IS one of these or sits below one, without the locale
 * prefix. `/apps/*` entries are the product pages generated from the CMS;
 * `/developers/docs/alia` is the docs synced from the archived Alia repository.
 */
export const RETIRED_ASSISTANT_PATHS: readonly string[] = [
  '/alia',
  '/codea',
  '/apps/alia',
  '/apps/codea',
  '/apps/codex-extension',
  '/developers/docs/alia',
];

/** Where a retired assistant address goes, or `null` for any other path. */
export function retiredAssistantTarget(barePath: string): string | null {
  const path = barePath.replace(/\/+$/, '').toLowerCase();
  return RETIRED_ASSISTANT_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
    ? GEMIES_URL
    : null;
}

/** The CMS product ids of the retired assistants. Their rows stay (news posts point at them) but are never listed. */
export const RETIRED_ASSISTANT_PRODUCT_IDS: readonly string[] = [
  'alia',
  'codea',
  'codex-extension',
];

/**
 * A listing (menus, /apps, status, the sitemap) must not show a retired product,
 * whether or not the API has applied the migration that hides its row yet.
 */
export function isRetiredAssistantProduct(productId: string): boolean {
  return RETIRED_ASSISTANT_PRODUCT_IDS.includes(productId);
}
