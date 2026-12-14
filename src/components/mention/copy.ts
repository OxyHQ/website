import en from '../../lib/i18n/locales/en';

/**
 * The English copy for the bare `/mention` route, which the prerender reads
 * without a React provider. Every other locale reads `mentionPage.*` through
 * `t()` and, for the meta tags, `scripts/localized-seo.ts`.
 */
export const MENTION_TITLE = en.mentionPage.title;

export const MENTION_DESCRIPTION = en.mentionPage.description;

export const MENTION_URL = 'https://mention.org/';
