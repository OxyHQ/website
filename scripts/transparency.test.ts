import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import crowdsourceApi from '../content/legal/crowdsource-api.cms.json';
import crowdsourceCatalog from '../content/legal/crowdsource-catalog.cms.json';
import crowdsourceCouncil from '../content/legal/crowdsource-council.cms.json';
import crowdsourceIntegrators from '../content/legal/crowdsource-integrators.cms.json';
import crowdsourcePrivacy from '../content/legal/crowdsource-privacy.cms.json';
import crowdsourceTerms from '../content/legal/crowdsource-terms.cms.json';
import ethosThresholdsCa from '../content/legal/ca/ethos-thresholds.cms.json';
import ethosThresholdsEs from '../content/legal/es/ethos-thresholds.cms.json';
import ethosThresholds from '../content/legal/ethos-thresholds.cms.json';
import privacy from '../content/legal/privacy.cms.json';
import terms from '../content/legal/terms.cms.json';
import { canonicalTo } from '../src/lib/canonicalPath';
import {
  ACCOUNT_DELETION_PAGE,
  CHILD_SAFETY_PAGE,
  COUNTER_NOTICE_PAGE,
  hasLegalTranslation,
  LEGAL_DOCUMENTS,
  LEGAL_TRANSLATION_LOCALES,
  legalTranslationNotice,
  localizeLegalHref,
  REPORT_CONTENT_PAGE,
  retiredLegalAnchor,
  TRANSLATED_LEGAL_SLUGS,
  TRANSPARENCY_DOCUMENTS,
  TRANSPARENCY_REDIRECTS,
  transparencyDestination,
} from '../src/lib/transparency';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import en from '../src/lib/i18n/locales/en';
import es from '../src/lib/i18n/locales/es';
import { LEGAL_TRANSLATION_LOCALES as SERVER_TRANSLATION_LOCALES } from '../server/services/legalContent';
import { readLegalPublication, renderLegalPublication } from './legal-prerender';
import { buildSitemapXml } from './sitemap';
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
      ['mention-terms', terms, 24, '23. Federation, recommendations, badges and paid promotion'],
      ['mention-privacy', privacy, 11, '10. Mention'],
      ['peable-terms', terms, 25, '24. Payments for merchants and wallets'],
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
    expect(terms.sections).toHaveLength(27);
    expect(terms.sections[25]?.heading).toBe('25. Bundles, credits and storage');
    expect(terms.sections[26]?.heading).toBe('Model withdrawal form');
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
  test('the Ethos dynamic thresholds page is published whole in English, Spanish and Catalan, with the figures of the rule', () => {
    const listed = LEGAL_DOCUMENTS.find(({ slug }) => slug === 'ethos-thresholds');
    expect(String(listed?.title)).toBe(ethosThresholds.title);
    expect(transparencyDestination('/legal/ethos-thresholds')).toBe(
      '/transparency/legal/ethos-thresholds/',
    );
    for (const locale of LEGAL_TRANSLATION_LOCALES) {
      expect(hasLegalTranslation('ethos-thresholds', locale)).toBe(true);
    }
    const names = {
      en: [ethosThresholds, 'Ethos by Oxy'],
      es: [ethosThresholdsEs, 'Ethos de Oxy'],
      ca: [ethosThresholdsCa, "Ethos d'Oxy"],
    } as const;
    for (const [document, name] of Object.values(names)) {
      expect(document.sections).toHaveLength(ethosThresholds.sections.length);
      expect(document.title).toContain(name);
      const text = document.sections.map(({ content }) => content).join('\n');
      expect(text).not.toMatch(/Mention Ethos|Ethos (?:de|d')\s*Mention/);
      // The figures of the rule, which the live endpoint serves: percentiles
      // 20/30/40, caps 5/10/20, floor 0, 1 point a day, 7 days, 1,000 accounts.
      for (const figure of [
        '<td>20 ',
        '<td>30 ',
        '<td>40 ',
        '<td>5</td>',
        '<td>10</td>',
        '<td>20</td>',
      ]) {
        expect(text).toContain(figure);
      }
      expect(text).toMatch(/<strong>7 (?:days|días|dies)<\/strong>/);
      expect(text).toMatch(/<strong>1[.,]000<\/strong>/);
      expect(text).toContain('<strong>0</strong>');
      expect(text).toContain('14');
      expect(text).toContain('16');
      expect(text).toContain('https://api.oxy.so/ethos/thresholds');
    }
    const [firstSection] = ethosThresholds.sections;
    expect(firstSection?.content).toContain('<strong>Version 1.0</strong>');
    expect(ethosThresholds.sections.at(-1)?.heading).toBe('9. Version history');
  });
  test('the Terms are one generic document: no per-product annex and every cross-reference resolves', () => {
    const text = terms.sections.map((section) => String(section.content)).join('\n');
    expect(text).not.toMatch(/\bAnnex\b/);
    expect(text).not.toMatch(
      /\b(?:Mention Plus|Allo Plus|Gemies credits|Oxy One|Mercaria)\b.*\bAnnex\b/,
    );
    const ids = new Set<string>();
    for (const section of terms.sections) {
      for (const match of String(section.content).matchAll(/<(?:p|h3)>(\d+(?:\.\d+)+A?)\s/g))
        ids.add(match[1]);
    }
    const sections = new Set(
      terms.sections
        .map((section) => /^(\d+)\./.exec(String(section.heading))?.[1])
        .filter(Boolean),
    );
    const plain = text.replace(/<[^>]+>/g, ' ');
    for (const match of plain.matchAll(
      /\bsections?\s+(\d+(?:\.\d+){0,2}A?(?:(?:,\s*|\s+and\s+|\s+to\s+)\d+(?:\.\d+){0,2}A?)*)/g,
    )) {
      for (const reference of match[1].match(/\d+(?:\.\d+){0,2}A?/g) ?? []) {
        expect(reference.includes('.') ? ids.has(reference) : sections.has(reference)).toBe(true);
      }
    }
  });
  test('the Terms keep the non-negotiable paid-feature protections in section 11', () => {
    const paid = String(terms.sections[11].content);
    expect(String(terms.sections[11].heading)).toBe('11. Paid services');
    for (const phrase of [
      'Cancel in one click',
      'Right of withdrawal (14 days)',
      'Immediate access',
      'I request immediate access to the credits and I acknowledge that I lose my 14-day right of withdrawal',
      'Paid plans never buy safety or Ethos',
    ]) {
      expect(paid).toContain(phrase);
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
  test('only the legal documents with translated sources have locale mirrors', () => {
    const paths = [
      ...TRANSPARENCY_DOCUMENTS.map(({ path }) => path),
      ...LEGAL_DOCUMENTS.map(({ slug }) => `/transparency/legal/${slug}`),
      REPORT_CONTENT_PAGE.path,
      COUNTER_NOTICE_PAGE.path,
      ACCOUNT_DELETION_PAGE.path,
      CHILD_SAFETY_PAGE.path,
      '/transparency',
      '/transparency/legal',
    ];
    expect(new Set(paths).size).toBe(paths.length);
    const translated = TRANSLATED_LEGAL_SLUGS.map((slug) => `/transparency/legal/${slug}`);
    for (const path of paths) {
      for (const locale of ['es', 'ca']) {
        expect(hasLocalizedVariants(path, locale)).toBe(translated.includes(path));
      }
      // A locale the site mirrors is not thereby one the document is translated into.
      expect(hasLocalizedVariants(path, 'fr')).toBe(false);
      expect(hasLocalizedVariants(`${path}/`)).toBe(translated.includes(path));
    }
    expect(hasLocalizedVariants('/company', 'fr')).toBe(true);
  });
  test('locale redirects skip the translated documents and cover every other page', () => {
    const sources = redirects.map(([from]) => from);
    expect(sources).not.toContain('/es/transparency/*');
    for (const slug of TRANSLATED_LEGAL_SLUGS) {
      expect(sources).not.toContain(`/es/transparency/legal/${slug}`);
      expect(sources).not.toContain(`/es/transparency/legal/${slug}/`);
    }
    for (const path of [
      '/transparency',
      '/transparency/legal',
      '/transparency/legal/cookies',
      '/transparency/manifesto',
      '/transparency/statements',
      CHILD_SAFETY_PAGE.path,
    ]) {
      expect(redirects).toContainEqual([`/es${path}/`, `${path}/`, '301']);
    }
    expect(redirects).toContainEqual([
      '/es/transparency/statements/*',
      '/transparency/statements/:splat',
      '301',
    ]);
  });
  test('the sitemap advertises only the translated locales of a legal document', () => {
    const xml = buildSitemapXml(
      [
        { path: '/transparency/legal/terms', changefreq: 'monthly', priority: 0.5 },
        { path: '/transparency/legal/cookies', changefreq: 'monthly', priority: 0.5 },
      ],
      { siteUrl: 'https://oxy.so', defaultLocale: 'en', localeCodes: ['es', 'ca', 'fr'] },
    );
    for (const code of ['en', 'es', 'ca']) {
      expect(xml).toContain(`hreflang="${code}"`);
    }
    expect(xml).toContain('https://oxy.so/es/transparency/legal/terms/');
    expect(xml).not.toContain('hreflang="fr"');
    expect(xml).not.toContain('/es/transparency/legal/cookies/');
  });
});

describe('translated legal documents', () => {
  const LEGAL = new URL('../content/legal/', import.meta.url);
  const sources = (folder: string) =>
    readdirSync(new URL(folder, LEGAL))
      .filter((name) => name.endsWith('.cms.json'))
      .map((name) => name.replace('.cms.json', ''))
      .sort();

  test('every English source has a copy in each translation locale', () => {
    expect([...LEGAL_TRANSLATION_LOCALES]).toEqual([...SERVER_TRANSLATION_LOCALES]);
    expect(sources('./')).toEqual([...TRANSLATED_LEGAL_SLUGS].sort());
    for (const locale of LEGAL_TRANSLATION_LOCALES) {
      expect(sources(`${locale}/`)).toEqual(sources('./'));
    }
  });
  test('translations keep the links and clause numbers of the English', async () => {
    const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).sort();
    const clauses = (html: string) => html.match(/\b[A-E]\d+\.\d+[A-Z]?\b/g)?.sort() ?? [];
    for (const slug of TRANSLATED_LEGAL_SLUGS) {
      const english = await readLegalPublication(slug, 'en');
      for (const locale of LEGAL_TRANSLATION_LOCALES) {
        const translated = await readLegalPublication(slug, locale);
        expect(translated.sections).toHaveLength(english.sections.length);
        for (const [index, section] of english.sections.entries()) {
          const copy = translated.sections[index]!.content;
          expect(clauses(copy)).toEqual(clauses(section.content));
          expect(new Set(hrefs(copy))).toEqual(new Set(hrefs(section.content)));
        }
      }
    }
  });
  test('no English document carries a second-language block', async () => {
    for (const slug of TRANSLATED_LEGAL_SLUGS) {
      const english = await readLegalPublication(slug, 'en');
      const text = JSON.stringify(english);
      expect(text).not.toMatch(/ESPAÑOL|Español|in English and Spanish|English summary|EN \/ ES/);
      expect(text).not.toMatch(/ \/ (Proveedor|Responsable|Reglas|Catálogo|Contenido)/);
    }
  });
  test('Bundles, credits and storage is English on the English Terms and Spanish on the Spanish ones', async () => {
    const english = await readLegalPublication('terms', 'en');
    const spanish = await readLegalPublication('terms', 'es');
    expect(english.sections[25]?.heading).toBe('25. Bundles, credits and storage');
    expect(english.sections[25]?.content).not.toContain('section-29');
    expect(spanish.sections[25]?.heading).toBe('25. Paquetes, créditos y almacenamiento');
    expect(spanish.sections[11]?.content).toContain(
      'Solicito el acceso inmediato a los créditos y reconozco que perderé mi derecho de desistimiento de 14 días',
    );
  });
  test('the static document names its language versions and which one prevails', async () => {
    const render = async (slug: string, locale: 'en' | 'es') =>
      renderLegalPublication({
        publication: await readLegalPublication(slug, locale),
        slug,
        locale,
        mirroredLocales: ['es', 'ca'],
        copy: (locale === 'es' ? es : en).legalDocument,
      });
    const english = await render('terms', 'en');
    expect(english).not.toContain('Paquetes, créditos y almacenamiento');
    expect(english).not.toContain('data-legal-translation-notice');
    expect(english).toContain('href="/es/transparency/legal/terms/" hreflang="es"');
    expect(english).toContain('href="/transparency/legal/privacy/"');
    const spanish = await render('terms', 'es');
    expect(spanish).toContain('25. Paquetes, créditos y almacenamiento');
    expect(spanish).toContain(es.legalDocument.englishPrevails);
    expect(spanish).toContain('href="/es/transparency/legal/privacy/"');
    // The policies without a translation keep their English address.
    expect(spanish).toContain('href="/transparency/legal/cookies/"');
    expect(await render('crowdsource-council', 'en')).toContain(
      'href="/es/transparency/legal/crowdsource-council/" hreflang="es"',
    );
    expect(await render('crowdsource-council', 'es')).not.toContain(
      'data-legal-translation-notice',
    );
  });
  test('notices, links and the retired Terms anchors', () => {
    expect(legalTranslationNotice('terms', 'es')).toBe('englishPrevails');
    expect(legalTranslationNotice('terms', 'en')).toBeNull();
    // French readers are shown the English text itself.
    expect(legalTranslationNotice('terms', 'fr')).toBeNull();
    expect(legalTranslationNotice('crowdsource-council', 'en')).toBe('spanishOriginal');
    expect(hasLegalTranslation('cookies', 'es')).toBe(false);
    expect(localizeLegalHref('/transparency/legal/terms/#section-12', 'ca')).toBe(
      '/ca/transparency/legal/terms/#section-12',
    );
    expect(localizeLegalHref('/transparency/legal/terms/', 'en')).toBe(
      '/transparency/legal/terms/',
    );
    // Annex F (Allo Plus) and the old Spanish-only Annex E go to the paid services section.
    expect(retiredLegalAnchor('terms', 'section-29')).toEqual({ anchor: 'section-12' });
    expect(retiredLegalAnchor('terms', 'section-29-heading-3')?.anchor).toBe('section-12');
    // Annex E (Gemies credits) goes to Credits; A8 goes to Our software.
    expect(retiredLegalAnchor('terms', 'section-28')).toEqual({ anchor: 'section-26-heading-4' });
    expect(retiredLegalAnchor('terms', 'section-24-heading-8')?.anchor).toBe('section-16');
    // Anchors that kept their place are never retired.
    for (const kept of [
      'section-12',
      'section-24',
      'section-25-heading-2',
      'section-26',
      'section-27',
    ]) {
      expect(retiredLegalAnchor('terms', kept)).toBeNull();
    }
    expect(retiredLegalAnchor('privacy', 'section-29')).toBeNull();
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
