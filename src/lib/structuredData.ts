import { withDocumentTrailingSlash } from './seoUrl';

/**
 * Escape JSON for a `<script>` raw-text element so CMS content cannot close
 * the element or alter the surrounding document.
 */
export function serializeStructuredData(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

const SITE_ORIGIN = 'https://oxy.so';

/** Oxy, as everything it publishes refers to it: the node `buildSiteIdentity` declares. */
export const OXY_ORGANIZATION_REF = { '@id': `${SITE_ORIGIN}/#organization` };

interface SoftwareApplicationInput {
  name: string;
  /** The product page's path on oxy.so. */
  path: string;
  description: string;
  applicationCategory: string;
  operatingSystem: string;
}

/** A product page's subject. No offer or rating: neither is published. */
export function softwareApplication({
  path,
  ...application
}: SoftwareApplicationInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    ...application,
    url: `${SITE_ORIGIN}${withDocumentTrailingSlash(path)}`,
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
  };
}

/**
 * Who Mention is, for `/mention`. The `@id`s are the ones mention.org publishes
 * about itself, so both sites describe one entity, owned by the Oxy
 * organization the site identity declares.
 */
export function mentionEntity(description: string): Record<string, unknown> {
  const url = 'https://mention.org/';
  const page = `${SITE_ORIGIN}/mention/`;
  const organization = { '@id': `${url}#organization` };
  const oxy = { '@id': `${SITE_ORIGIN}/#organization` };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'Brand'],
        ...organization,
        name: 'Mention',
        url,
        logo: `${url}icons/icon-512.png`,
        parentOrganization: oxy,
        sameAs: ['https://github.com/OxyHQ/Mention', 'https://x.com/MentionbyOxy', page],
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${url}#webapp`,
        name: 'Mention',
        url,
        description,
        applicationCategory: 'SocialNetworkingApplication',
        operatingSystem: 'Web, Android',
        installUrl: 'https://play.google.com/store/apps/details?id=org.mention.app',
        publisher: organization,
        // The application's own site is its main page; oxy.so's product page is
        // one of the places that describes it (`sameAs` above).
        mainEntityOfPage: url,
      },
    ],
  };
}

/** The questions a page shows its reader, in the order it shows them. */
export function faqPage(
  groups: readonly { items: readonly { question: string; answer: string }[] }[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: groups.flatMap((group) =>
      group.items.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    ),
  };
}

/**
 * The pages other pages sit under. A path segment that is not itself a page
 * (`/help/auth`, a docs package) has no entry and gets no crumb.
 */
const SECTION_NAMES: Record<string, string> = {
  '/academy': 'Academy',
  '/ai': 'Oxy AI',
  '/ai/models': 'AI models',
  '/apps': 'Apps',
  '/codea': 'Codea',
  '/company': 'Company',
  '/company/careers': 'Careers',
  '/developers': 'Developers',
  '/developers/docs': 'Documentation',
  '/developers/docs/bloom/components': 'Bloom components',
  '/faircoin': 'FairCoin',
  '/features': 'Feature requests',
  '/help': 'Help Center',
  '/newsroom': 'Newsroom',
  '/os': 'Oxy OS',
  '/peable': 'Peable',
  '/store': 'The Oxy Store',
  '/tnp': 'TNP',
  '/transparency': 'Transparency Center',
  '/transparency/legal': 'Legal documents',
};

/**
 * The trail from the home page to a nested route, or null for a top-level one.
 * It is data about where a page sits; the site draws no breadcrumb navigation.
 */
export function breadcrumbList(
  canonicalPath: string,
  title: string,
  urlFor: (path: string) => string,
): Record<string, unknown> | null {
  const segments = canonicalPath.split('/').filter(Boolean);
  if (segments.length < 2) return null;
  const ancestors = segments
    .slice(0, -1)
    .map((_segment, index) => `/${segments.slice(0, index + 1).join('/')}`)
    .filter((path) => path in SECTION_NAMES);
  const crumbs = [
    { name: 'Oxy', path: '/' },
    ...ancestors.map((path) => ({ name: SECTION_NAMES[path], path })),
    { name: title, path: canonicalPath },
  ];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: urlFor(path),
    })),
  };
}
