/** Shared catalogue for the collection, routes, search and prerendering. */
export const LEGAL_DOCUMENTS = [
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'How we collect, use, and protect your data.',
  },
  {
    slug: 'health-privacy',
    title: 'Washington and Nevada Consumer Health Data Privacy Policy',
    description:
      'How Oxy handles consumer health data under the Washington My Health My Data Act and Nevada SB 370, and how to use your rights.',
  },
  {
    slug: 'cookies',
    title: 'Cookie Policy',
    description: 'How we use cookies and similar technologies.',
  },
  {
    slug: 'terms',
    title: 'Terms & Conditions',
    description: 'The terms governing your use of Oxy.',
  },
  {
    slug: 'dpa',
    title: 'Data Processing Agreement',
    description: 'The processing terms for organisations using Oxy on behalf of their users.',
  },
  { slug: 'aup', title: 'Acceptable Use Policy', description: 'The rules for using Oxy services.' },
  {
    slug: 'security',
    title: 'Security',
    description: 'Security information and vulnerability reporting.',
  },
  {
    slug: 'accessibility',
    title: 'Accessibility',
    description: 'Our commitment to digital accessibility.',
  },
  { slug: 'llms', title: 'LLMs', description: 'How Oxy uses large language models.' },
  {
    slug: 'crowdsource-terms',
    title: 'CrowdSource Terms of Use — User & Juror Terms',
    description: 'The terms for people who use CrowdSource and for jurors.',
  },
  {
    slug: 'crowdsource-privacy',
    title: 'CrowdSource Privacy Notice',
    description: 'How Oxy handles personal data in Ethos by Oxy, CrowdSource juries and appeals.',
  },
  {
    slug: 'crowdsource-api',
    title: 'CrowdSource API Terms and Data Processing Agreement (Template)',
    description:
      'Template API terms and data processing agreement for third parties that connect to CrowdSource. A template, not a signed agreement.',
  },
  {
    slug: 'crowdsource-integrators',
    title: 'Ethos by Oxy — legal rules for CrowdSource integrators',
    description:
      'The binding legal rules for apps, sites and services that send events to CrowdSource or read Ethos by Oxy.',
  },
  {
    slug: 'crowdsource-catalog',
    title: 'Points Catalog — Legal Rules',
    description:
      'The public legal rules and generic catalog that bind every version of the CrowdSource Points Catalog.',
  },
  {
    slug: 'crowdsource-council',
    title: 'Council Collaboration Agreement (Template)',
    description:
      'Template collaboration agreement between a council and Oxy for using CrowdSource. A template, not a signed agreement.',
  },
  {
    slug: 'ethos-thresholds',
    title: 'Ethos by Oxy — dynamic thresholds',
    description:
      'The exact rule for the minimum Ethos by Oxy that posting links, messaging people who do not follow you and creating communities ask for. Versioned, with its change log.',
  },
] as const;

/**
 * The documents with a source in `content/legal/`. English is the source and
 * each has a translated copy in `content/legal/<locale>/`, so these are the only
 * Transparency pages with locale mirrors (`./localizedRoute`). The rest of
 * `LEGAL_DOCUMENTS` lives only in the CMS, in English.
 */
export const TRANSLATED_LEGAL_SLUGS: readonly string[] = [
  'terms',
  'privacy',
  'health-privacy',
  'crowdsource-terms',
  'crowdsource-privacy',
  'crowdsource-api',
  'crowdsource-integrators',
  'crowdsource-catalog',
  'crowdsource-council',
  'ethos-thresholds',
];

/** Mirrors `LEGAL_TRANSLATION_LOCALES` in `server/services/legalContent.ts`. */
export const LEGAL_TRANSLATION_LOCALES: readonly string[] = ['es', 'ca'];

/** True when `slug` has a translated copy in `locale`. */
export function hasLegalTranslation(slug: string, locale: string): boolean {
  return TRANSLATED_LEGAL_SLUGS.includes(slug) && LEGAL_TRANSLATION_LOCALES.includes(locale);
}

/**
 * What a reader in `locale` must be told about the text in front of them, or
 * null when it is the original. English prevails (Terms, section 1.5), except
 * for the council template, which is drafted in Spanish under Spanish law.
 */
export function legalTranslationNotice(
  slug: string,
  locale: string,
): 'englishPrevails' | 'spanishOriginal' | null {
  if (!TRANSLATED_LEGAL_SLUGS.includes(slug)) return null;
  if (slug === 'crowdsource-council') return locale === 'es' ? null : 'spanishOriginal';
  return hasLegalTranslation(slug, locale) ? 'englishPrevails' : null;
}

/** Keeps a link between legal documents in the language the reader is reading. */
export function localizeLegalHref(href: string, locale: string): string {
  const slug = /^\/transparency\/legal\/([^/?#]+)/.exec(href)?.[1];
  return slug && hasLegalTranslation(slug, locale) ? `/${locale}${href}` : href;
}

/**
 * Anchors of the Terms that left the page when the per-product annexes became
 * one generic document (12 December 2026) and are still linked from outside.
 * Each rule applies only when the anchor no longer exists on the page, so the
 * anchors that kept their place (sections 12, 24, 25, 26 and 27, and their
 * sub-headings) never reach it.
 */
const RETIRED_TERMS_ANCHORS: ReadonlyArray<readonly [RegExp, string]> = [
  // Annex F (Allo Plus) and the old Spanish-only Annex E: paid plans are section 11.
  [/^section-29(?:$|-)/, 'section-12'],
  // Annex E (Gemies credits): credits are section 25.4.
  [/^section-28(?:$|-)/, 'section-26-heading-4'],
  // A8 (Mention's software): our software is section 15.
  [/^section-24-heading-8$/, 'section-16'],
];

/**
 * Where a retired anchor of `slug` lives now, in the same language the reader
 * is reading, or null when the anchor was never retired.
 */
export function retiredLegalAnchor(slug: string, anchor: string): { anchor: string } | null {
  if (slug !== 'terms') return null;
  const moved = RETIRED_TERMS_ANCHORS.find(([pattern]) => pattern.test(anchor));
  return moved ? { anchor: moved[1] } : null;
}

/**
 * The public "Report content / rights claim" form (ADR 0043 D10 in Oxy core).
 * A real page beside the legal collection, not a CMS document: it is not in
 * `LEGAL_DOCUMENTS`, so `LegalPage` never asks the CMS for it and no `/legal/…`
 * migration redirect is invented for a URL that never existed.
 */
export const REPORT_CONTENT_PAGE = {
  slug: 'report-content',
  path: '/transparency/legal/report-content',
  title: 'Report content or a rights claim',
  description:
    'Ask Oxy to remove content that infringes your copyright or trademark, exposes your personal data or breaks the law.',
} as const;

/**
 * The owner's counter-notice to a takedown (ADR 0043 D10 in Oxy core): the
 * signed-in owner of content a claim removed disputes it. A form like
 * {@link REPORT_CONTENT_PAGE}, outside the CMS collection for the same reason.
 * `?reference=OXY-XXXX-XXXX` fills in the claim the owner was emailed about.
 */
export const COUNTER_NOTICE_PAGE = {
  slug: 'counter-notice',
  path: '/transparency/legal/counter-notice',
  title: 'Send a counter-notice',
  description:
    'If Oxy removed your content after a claim and you believe that was a mistake, ask for it to be restored.',
} as const;

/**
 * How to delete an Oxy account and what happens to the data. Google Play needs
 * this URL to render without signing in and on a fresh database, so it is a
 * static page in the Transparency Center, not a CMS document: it is not in
 * `LEGAL_DOCUMENTS`, so `LegalPage` never asks the CMS for it. `/account-deletion`
 * is the address the Play Console form and older links carry; it redirects here.
 */
export const ACCOUNT_DELETION_PAGE = {
  slug: 'account-deletion',
  path: '/transparency/account-deletion',
  title: 'Delete your Oxy account',
  description:
    'How to permanently delete your Oxy account and identity, what data is removed, and what is kept.',
} as const;

/**
 * Child safety standards against child sexual abuse and exploitation (CSAE).
 * Google Play asks for this public URL, so like {@link ACCOUNT_DELETION_PAGE}
 * it is a static page, not a CMS document. The Oxy services app and older
 * links carry `/company/transparency/policies/child-safety`, which redirects here.
 */
export const CHILD_SAFETY_PAGE = {
  slug: 'child-safety',
  path: '/transparency/child-safety',
  title: 'Child safety standards',
  description:
    'Our standards against child sexual abuse and exploitation, how to report it, and what we do when we find it.',
} as const;

export const TRANSPARENCY_DOCUMENTS = [
  {
    slug: 'manifesto',
    path: '/transparency/manifesto',
    title: 'The Oxy Manifesto',
    description: 'Why we build the way we do, and what we refuse to trade away.',
  },
  {
    slug: 'charter',
    path: '/transparency/charter',
    title: 'Founding Charter',
    description: 'The commitments Oxy is built on, and the limits on its power.',
  },
  {
    slug: 'influence',
    path: '/transparency/influence',
    title: 'Influence and Responsibility',
    description: 'Freedom to create, responsibility for consequences, and fair treatment.',
  },
  {
    slug: 'business',
    path: '/transparency/business',
    title: 'How our business works',
    description: 'Where the money comes from, where it goes, and what we refuse to earn it from.',
  },
  {
    slug: 'transparency',
    path: '/transparency/approach',
    title: 'What we publish, and why',
    description: 'Our approach to openness: code, decisions, incidents and money.',
  },
] as const;

/** Every document route of the Transparency Center; statements are listed apart. */
export const TRANSPARENCY_ROUTES: readonly string[] = [
  '/transparency',
  ...TRANSPARENCY_DOCUMENTS.map(({ path }) => path),
  '/transparency/legal',
  ...LEGAL_DOCUMENTS.map(({ slug }) => `/transparency/legal/${slug}`),
  REPORT_CONTENT_PAGE.path,
  COUNTER_NOTICE_PAGE.path,
  ACCOUNT_DELETION_PAGE.path,
  CHILD_SAFETY_PAGE.path,
];

/** Retired legal paths that need the normal 404 even under locale redirects. */
export const RETIRED_PRODUCT_LEGAL_PATHS = [
  'mention-terms',
  'mention-privacy',
  'peable-terms',
  'peable-privacy',
].flatMap((slug) => [`/legal/${slug}`, `/transparency/legal/${slug}`]);

/** Exact migrations only: unknown document names must still return a 404. */
export const TRANSPARENCY_REDIRECTS: ReadonlyArray<readonly [string, string]> = [
  ['/company/transparency', '/transparency/'],
  ...TRANSPARENCY_DOCUMENTS.filter(({ slug }) => slug !== 'transparency').map(
    ({ slug, path }) => [`/company/${slug}`, `${path}/`] as const,
  ),
  ['/legal', '/transparency/legal/'],
  ...LEGAL_DOCUMENTS.map(({ slug }) => [`/legal/${slug}`, `/transparency/legal/${slug}/`] as const),
  ['/account-deletion', `${ACCOUNT_DELETION_PAGE.path}/`],
  ['/company/transparency/policies/child-safety', `${CHILD_SAFETY_PAGE.path}/`],
  ['/company/transparency/policies/privacy', '/transparency/legal/privacy/'],
  ['/company/transparency/policies/terms-of-service', '/transparency/legal/terms/'],
  ['/company/transparency/policies/cookies', '/transparency/legal/cookies/'],
];

/** Also normalises persisted CMS navigation, without changing stored content. */
export function transparencyDestination(pathname: string): string | undefined {
  const bare = pathname.replace(/\/+$/, '');
  return TRANSPARENCY_REDIRECTS.find(([from]) => from === bare)?.[1];
}
