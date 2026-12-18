import { getBrandMark } from '../../data/brand-assets';
import type { HelpCategoryId } from '../../content/help-loader';

/* ──────────────────────────────────────────────
 * Map a help category to the Oxy ecosystem product logo it represents.
 * Mirrors `src/components/docs/getPackageLogo.ts` so the help center
 * and the dev docs surface the same brand assets.
 * ──────────────────────────────────────────── */

const HELP_CATEGORY_LOGO: Record<HelpCategoryId, string | undefined> = {
  account: getBrandMark('accounts'),
  inbox: getBrandMark('inbox'),
  auth: getBrandMark('auth'),
  console: getBrandMark('console'),
  'getting-started': undefined,
};

export function getHelpProductLogo(category: HelpCategoryId): string | undefined {
  return HELP_CATEGORY_LOGO[category];
}
