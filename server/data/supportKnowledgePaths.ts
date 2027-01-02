/**
 * Where the documents of the support knowledge feed that are not table rows of
 * their own live on oxy.so. Kept apart from the service so a test can read them
 * without a database; `scripts/support-knowledge-core.test.ts` pins them to the
 * routes of the site.
 */

/** CMS `pages` rows that are public pages, by slug. Any other slug is not a page a visitor can open. */
export const PAGE_PATHS: Readonly<Record<string, string>> = {
  home: '/',
  newsroom: '/newsroom/',
  partners: '/partners/',
  referrals: '/referrals/',
  sustain: '/sustain/',
  ai: '/ai/',
};

/** A `pages` row whose slug starts with this is a legal document (`/transparency/legal/<rest>/`). */
export const LEGAL_PREFIX = 'legal-';

/**
 * `src/content/company/<slug>.mdx` and the page each is served at
 * (`TRANSPARENCY_DOCUMENTS` in `src/lib/transparency.ts`, which the server
 * cannot import).
 */
export const COMPANY_DOCUMENT_PATHS: Readonly<Record<string, string>> = {
  manifesto: '/transparency/manifesto/',
  charter: '/transparency/charter/',
  influence: '/transparency/influence/',
  business: '/transparency/business/',
  transparency: '/transparency/approach/',
};

/** Products whose page was folded into a product page of their own (`src/data/consolidatedApps.ts`). */
export const CONSOLIDATED_PRODUCT_PATHS: Readonly<Record<string, string>> = {
  mention: '/mention/',
};
