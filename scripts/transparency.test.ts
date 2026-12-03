import { describe, expect, test } from 'bun:test';
import crowdsourceApi from '../content/legal/crowdsource-api.cms.json';
import crowdsourceCatalog from '../content/legal/crowdsource-catalog.cms.json';
import crowdsourceCouncil from '../content/legal/crowdsource-council.cms.json';
import crowdsourceIntegrators from '../content/legal/crowdsource-integrators.cms.json';
import crowdsourcePrivacy from '../content/legal/crowdsource-privacy.cms.json';
import crowdsourceTerms from '../content/legal/crowdsource-terms.cms.json';
import privacy from '../content/legal/privacy.cms.json';
import terms from '../content/legal/terms.cms.json';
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
  test('document migrations permanently redirect in either slash form, including locale bookmarks', () => {
    for (const [from, to] of TRANSPARENCY_REDIRECTS) {
      for (const prefix of ['', '/en', '/es']) {
        expect(redirects).toContainEqual([`${prefix}${from}`, to, '301']);
        expect(redirects).toContainEqual([`${prefix}${from}/`, to, '301']);
      }
      const [pathname, section] = to.split('#');
      const hash = section ? `#${section}` : '#details';
      expect(canonicalTo(`${from}?source=footer#details`)).toBe(`${pathname}?source=footer${hash}`);
      expect(canonicalTo({ pathname: from, hash: '#details' })).toEqual({ pathname, hash });
    }
  });
  test('retired legal pages fall through and the unified CMS sections stay anchored', () => {
    for (const [slug, document, index, heading] of [
      ['mention-terms', terms, 24, 'Annex A: Mention'],
      ['mention-privacy', privacy, 11, '10. Mention'],
      ['peable-terms', terms, 25, 'Annex B: Peable'],
      ['peable-privacy', privacy, 12, '11. Peable'],
    ] as const) {
      expect(LEGAL_DOCUMENTS.some((document) => document.slug.startsWith(slug))).toBe(false);
      expect(document.sections[index - 1]?.heading).toBe(heading);
      for (const prefix of ['/legal', '/transparency/legal']) {
        for (const suffix of ['', '/']) {
          const path = `${prefix}/${slug}${suffix}`;
          expect(transparencyDestination(path)).toBeUndefined();
          for (const locale of ['', '/en', '/es']) {
            expect(redirects.some(([from]) => from === `${locale}${path}`)).toBe(false);
          }
        }
      }
    }
    expect(terms.sections).toHaveLength(29);
    expect(terms.sections[25]?.heading).toBe('Annex D: Oxy One');
    expect(terms.sections[26]?.heading).toBe('Annex C: Model withdrawal form');
    expect(terms.sections[27]?.heading).toBe('Annex E: Gemies credits');
    // The Spanish convenience translation, linked from the English annex.
    expect(terms.sections[27]?.content).toContain('<a href="#section-29">');
    expect(terms.sections[28]?.heading).toBe('Anexo E: Créditos de Gemies');
    expect(privacy.sections).toHaveLength(22);
  });
  test('the CrowdSource legal documents are listed, redirected from /legal and published from their CMS files', () => {
    for (const [slug, document] of [
      ['crowdsource-terms', crowdsourceTerms],
      ['crowdsource-privacy', crowdsourcePrivacy],
      ['crowdsource-api', crowdsourceApi],
      ['crowdsource-integrators', crowdsourceIntegrators],
      ['crowdsource-catalog', crowdsourceCatalog],
      ['crowdsource-council', crowdsourceCouncil],
    ] as const) {
      const listed = LEGAL_DOCUMENTS.find((entry) => entry.slug === slug);
      expect(String(listed?.title)).toBe(document.title);
      expect(document.slug).toBe(`legal-${slug}`);
      expect(transparencyDestination(`/legal/${slug}`)).toBe(`/transparency/legal/${slug}/`);
      expect(document.sections.length).toBeGreaterThan(0);
    }
    expect(crowdsourceCouncil.description).toContain('template');
    expect(crowdsourceApi.description).toContain('template');
  });
  test('Annex A lists the paid Mention tools without a theme perk', () => {
    const annex = String(terms.sections[23].content);
    const benefits = annex.match(/<p>A5\.3 .*?<\/p>/)?.[0];
    expect(benefits).toContain('advanced insights');
    expect(benefits).toContain('scheduled posts');
    expect(benefits).toContain('editing posts');
    expect(benefits).toContain('longer videos');
    expect(benefits).not.toMatch(/theme|monochrome/i);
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
