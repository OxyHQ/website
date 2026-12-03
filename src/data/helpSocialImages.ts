import { socialCoverPath } from './appSocialImages';

const HELP_COVER_PRODUCTS = new Map([
  ['account', 'accounts'],
  ['auth', 'auth'],
  ['console', 'console'],
  ['inbox', 'inbox'],
]);

export function helpSocialImage(category: unknown, coverImage?: unknown): string {
  if (typeof coverImage === 'string' && coverImage.length > 0) return coverImage;

  const product = typeof category === 'string' ? HELP_COVER_PRODUCTS.get(category) : undefined;
  return socialCoverPath(product ?? 'oxy');
}
