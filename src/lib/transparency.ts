/** Shared catalogue for the collection, routes, search and prerendering. */
export const LEGAL_DOCUMENTS = [
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'How we collect, use, and protect your data.',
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
    description: 'The terms for people who use CrowdSource and for jurors, in English and Spanish.',
  },
  {
    slug: 'crowdsource-privacy',
    title: 'CrowdSource Privacy Notice',
    description:
      'How Oxy handles personal data in CrowdSource reputation, juries and appeals, in English and Spanish.',
  },
  {
    slug: 'crowdsource-api',
    title: 'CrowdSource API Terms and Data Processing Agreement (Template)',
    description:
      'Template API terms and data processing agreement for third parties that connect to CrowdSource. A template, not a signed agreement.',
  },
  {
    slug: 'crowdsource-integrators',
    title: 'CrowdSource reputation — legal rules for integrators',
    description:
      'The binding legal rules for apps, sites and services that send events to CrowdSource or read Oxy reputation.',
  },
  {
    slug: 'crowdsource-catalog',
    title: 'Points Catalog — Legal Rules',
    description:
      'The public legal rules and generic catalog that bind every version of the CrowdSource Points Catalog, in English and Spanish.',
  },
  {
    slug: 'crowdsource-council',
    title: 'Council Collaboration Agreement (Template)',
    description:
      'Template collaboration agreement between a council and Oxy for using CrowdSource. A template, not a signed agreement.',
  },
] as const;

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
