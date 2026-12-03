import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { helpSocialImage } from '../src/data/helpSocialImages';

test.each([
  ['account', 'accounts'],
  ['auth', 'auth'],
  ['console', 'console'],
  ['inbox', 'inbox'],
  ['getting-started', 'oxy'],
  ['constructor', 'oxy'],
])('uses the published Help cover for %s', (category, product) => {
  const expectedPath = `/images/social/${product}.jpg`;
  expect(helpSocialImage(category)).toBe(`${expectedPath}?v=2`);
  expect(existsSync(new URL(`../public${expectedPath}`, import.meta.url))).toBe(true);
});

test('uses the Oxy cover when an article has no category', () => {
  expect(helpSocialImage(undefined)).toBe('/images/social/oxy.jpg?v=2');
});

test('keeps an explicit author cover URL or path', () => {
  for (const coverImage of ['https://example.com/article.jpg?v=3', '/images/article.jpg']) {
    expect(helpSocialImage('account', coverImage)).toBe(coverImage);
  }
  expect(helpSocialImage('auth', '')).toBe('/images/social/auth.jpg?v=2');
});
