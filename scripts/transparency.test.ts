import { describe, expect, test } from 'bun:test';
import mentionPrivacy from '../content/legal/mention-privacy.cms.json';
import mentionTerms from '../content/legal/mention-terms.cms.json';
import { canonicalTo } from '../src/lib/canonicalPath';
import {
  ACCOUNT_DELETION_PAGE,
  CHILD_SAFETY_PAGE,
  COUNTER_NOTICE_PAGE,
  LEGAL_DOCUMENTS,
  REPORT_CONTENT_PAGE,
  TRANSPARENCY_DOCUMENTS,
  TRANSPARENCY_REDIRECTS,
  transparencyDestination,
} from '../src/lib/transparency';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { buildRedirectsFile } from './redirects';
import { articleReadingProgress } from '../src/lib/articleReadingProgress';

const redirects = buildRedirectsFile({
  supportedLocales: ['en', 'es'],
  defaultLocale: 'en',
  mirroredLocales: ['es'],
  localeReadinessKnown: true,
})
  .split('\n')
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => line.trim().split(/\s+/));

describe('transparency document migration', () => {
  test('every old document URL permanently redirects in either slash form, including locale bookmarks', () => {
    for (const [from, to] of TRANSPARENCY_REDIRECTS) {
      for (const prefix of ['', '/en', '/es']) {
        expect(redirects).toContainEqual([`${prefix}${from}`, to, '301']);
        expect(redirects).toContainEqual([`${prefix}${from}/`, to, '301']);
      }
      expect(canonicalTo(`${from}?source=footer#details`)).toBe(`${to}?source=footer#details`);
      expect(canonicalTo({ pathname: from, hash: '#details' })).toEqual({
        pathname: to,
        hash: '#details',
      });
    }
  });
  test('the Peable legal documents are public legal pages backed by their CMS slugs', () => {
    const peable = LEGAL_DOCUMENTS.filter(({ slug }) => slug.startsWith('peable-'));
    expect(peable.map(({ slug, title }) => [slug, title])).toEqual([
      ['peable-terms', 'Peable Merchant Terms'],
      ['peable-privacy', 'Peable Privacy Notice'],
    ]);
    for (const { slug } of peable) {
      expect(redirects).toContainEqual([`/legal/${slug}`, `/transparency/legal/${slug}/`, '301']);
    }
  });
  test('the Mention legal documents are public legal pages backed by their CMS slugs', () => {
    const mention = LEGAL_DOCUMENTS.filter(({ slug }) => slug.startsWith('mention-'));
    expect(mention.map(({ slug, title }) => [slug, title])).toEqual([
      ['mention-terms', 'Mention Terms of Service'],
      ['mention-privacy', 'Mention Privacy Policy'],
    ]);
    expect(mention.map(({ slug, title }) => [`legal-${slug}`, title])).toEqual(
      [mentionTerms, mentionPrivacy].map(({ slug, title }) => [slug, title]),
    );
    for (const { slug } of mention) {
      expect(redirects).toContainEqual([`/legal/${slug}`, `/transparency/legal/${slug}/`, '301']);
    }
  });
  test('company marketing routes and unknown documents are not redirected', () => {
    for (const path of [
      '/company',
      '/company/team',
      '/company/careers',
      '/company/news',
      '/legal/unknown',
    ]) {
      expect(transparencyDestination(path)).toBeUndefined();
      expect(canonicalTo(path)).toBe(`${path}/`);
    }
  });
  test('legal and institutional documents share the collection without untranslated mirrors', () => {
    const paths = [
      ...TRANSPARENCY_DOCUMENTS.map(({ path }) => path),
      ...LEGAL_DOCUMENTS.map(({ slug }) => `/transparency/legal/${slug}`),
      REPORT_CONTENT_PAGE.path,
      COUNTER_NOTICE_PAGE.path,
      ACCOUNT_DELETION_PAGE.path,
      CHILD_SAFETY_PAGE.path,
    ];
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) expect(hasLocalizedVariants(path)).toBe(false);
    expect(hasLocalizedVariants('/company')).toBe(true);
  });
});

describe('article-only reading progress', () => {
  test('starts at the article, not at the top of the page', () => {
    expect(articleReadingProgress(800, 2800, 900, 80)).toBe(0);
    expect(articleReadingProgress(80, 2080, 900, 80)).toBe(0);
  });
  test('measures halfway and finishes when the article bottom enters view', () => {
    expect(articleReadingProgress(-510, 1490, 900, 80)).toBe(50);
    expect(articleReadingProgress(-1100, 900, 900, 80)).toBe(100);
    expect(articleReadingProgress(-2000, 0, 900, 80)).toBe(100);
  });
  test('handles short, missing and offscreen bodies', () => {
    expect(articleReadingProgress(100, 400, 900, 80)).toBe(100);
    expect(articleReadingProgress(1000, 1300, 900, 80)).toBe(0);
    expect(articleReadingProgress(0, 0, 900, 80)).toBe(0);
  });
});
