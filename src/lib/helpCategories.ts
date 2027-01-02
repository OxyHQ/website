/**
 * The topics the help centre is organised in, in the order it lists them.
 *
 * Ids only: a topic's name is a dictionary entry (`help.categories.<id>`), so it
 * is written in the reader's language like the rest of the page. This file is
 * shared by the SPA, the build and the edge renderer, none of which can import
 * the other's loader.
 */
export const HELP_CATEGORY_IDS = [
  'getting-started',
  'account',
  'inbox',
  'console',
  'auth',
] as const;

export type HelpCategoryId = (typeof HELP_CATEGORY_IDS)[number];

export function isHelpCategoryId(value: unknown): value is HelpCategoryId {
  return (HELP_CATEGORY_IDS as readonly unknown[]).includes(value);
}
