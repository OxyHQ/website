import TransparencyCollection, {
  type TransparencyCollectionProps,
} from '../components/transparency/TransparencyCollection';
import { listStatements } from '../content/statements-loader';
import { STATEMENTS_PATH, statementPath } from '../lib/statements';
import {
  ACCOUNT_DELETION_PAGE,
  CHILD_SAFETY_PAGE,
  COUNTER_NOTICE_PAGE,
  LEGAL_DOCUMENTS,
  REPORT_CONTENT_PAGE,
  TRANSPARENCY_DOCUMENTS,
} from '../lib/transparency';

const legalDocuments = LEGAL_DOCUMENTS.map((document) => ({
  ...document,
  path: `/transparency/legal/${document.slug}/`,
}));

/**
 * Published statements, as a group for the hub. Empty while there are none, so
 * the hub links nowhere until the first one is published.
 */
const statements = listStatements();
const statementsGroups: TransparencyCollectionProps['groups'] =
  statements.length === 0
    ? []
    : [
        {
          id: 'statements',
          title: 'Statements',
          documents: [
            { title: 'All statements', path: `${STATEMENTS_PATH}/` },
            ...statements.map(({ slug, title }) => ({ title, path: `${statementPath(slug)}/` })),
          ],
        },
      ];

const transparencyCollection: TransparencyCollectionProps = {
  canonicalPath: '/transparency/',
  description:
    'Our principles, policies and decisions, in one place. Read what we commit to and follow the work behind it.',
  hero: {
    titleLines: ['Transparency', 'Center'],
    introduction:
      'Read how we make decisions at Oxy, what we do with your data and where to raise a concern.',
    gallery: true,
    featuredDocuments: [
      ...TRANSPARENCY_DOCUMENTS,
      {
        path: '/transparency/legal/',
        title: 'Legal & policies',
        description: 'Find the terms that apply to you and how we protect your data.',
      },
    ],
    actionLabel: 'Explore the collection',
  },
  resourcesTitle: 'Explore our principles, policies and decisions',
  resourcesTheme: 'transparency-resources-theme',
  groups: [
    { id: 'foundations', title: 'Principles & governance', documents: TRANSPARENCY_DOCUMENTS },
    {
      id: 'legal',
      title: 'Legal & policies',
      documents: [{ title: 'Legal documents', path: '/transparency/legal/' }],
    },
    ...statementsGroups,
    {
      id: 'safety',
      title: 'Safety & your data',
      documents: [
        { title: CHILD_SAFETY_PAGE.title, path: `${CHILD_SAFETY_PAGE.path}/` },
        { title: ACCOUNT_DELETION_PAGE.title, path: `${ACCOUNT_DELETION_PAGE.path}/` },
      ],
    },
    {
      id: 'operations',
      title: 'Operations & updates',
      documents: [
        { title: 'Service status', path: '/status/' },
        { title: 'Changelog', path: '/changelog/' },
      ],
    },
  ],
};

const legalCollection: TransparencyCollectionProps = {
  canonicalPath: '/transparency/legal/',
  description: 'The policies and terms that shape your relationship with Oxy.',
  hero: {
    titleLines: ['Legal', 'documents'],
    introduction:
      'Find the terms for each service, how we handle personal data and how to report a problem.',
    featuredDocuments: ['privacy', 'terms', 'security'].map(
      (slug) => legalDocuments.find((document) => document.slug === slug)!,
    ),
    actionLabel: 'Explore the policies',
  },
  resourcesTitle: 'Understand your rights and our responsibilities',
  resourcesTheme: 'legal-resources-theme',
  groups: [
    {
      id: 'privacy',
      title: 'Privacy & data',
      documents: legalDocuments.filter(({ slug }) => ['privacy', 'cookies', 'dpa'].includes(slug)),
    },
    {
      id: 'terms',
      title: 'Terms & acceptable use',
      documents: legalDocuments.filter(({ slug }) => ['terms', 'aup'].includes(slug)),
    },
    {
      id: 'protections',
      title: 'Security & accessibility',
      documents: legalDocuments.filter(({ slug }) => ['security', 'accessibility'].includes(slug)),
    },
    {
      id: 'ai',
      title: 'AI transparency',
      documents: legalDocuments.filter(({ slug }) => slug === 'llms'),
    },
    {
      id: 'crowdsource',
      title: 'CrowdSource',
      documents: legalDocuments.filter(({ slug }) => slug.startsWith('crowdsource-')),
    },
    {
      id: 'ethos',
      title: 'Ethos by Oxy',
      documents: legalDocuments.filter(({ slug }) => slug === 'ethos-thresholds'),
    },
    {
      id: 'report',
      title: 'Report content',
      documents: [
        { path: `${REPORT_CONTENT_PAGE.path}/`, title: REPORT_CONTENT_PAGE.title },
        { path: `${COUNTER_NOTICE_PAGE.path}/`, title: COUNTER_NOTICE_PAGE.title },
      ],
    },
  ],
};

export default function TransparencyPage({ legal = false }: { legal?: boolean }) {
  return <TransparencyCollection {...(legal ? legalCollection : transparencyCollection)} />;
}
