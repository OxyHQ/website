import TransparencyCollection from '../components/transparency/TransparencyCollection';
import { listStatements } from '../content/statements-loader';
import { useCurrentLocale } from '../lib/i18n';
import { STATEMENTS_PATH, statementPath } from '../lib/statements';
import NotFoundPage from './NotFoundPage';

/**
 * `/transparency/statements/`: every published statement, newest first.
 *
 * Until one is published the page does not exist (404), and the Transparency
 * Center does not link here.
 */
export default function StatementsPage() {
  const locale = useCurrentLocale();
  // Drafts are listed in development only, so an author can reach one to preview it.
  const statements = listStatements(locale, { drafts: true });
  if (statements.length === 0) return <NotFoundPage />;

  const documents = statements.map(({ slug, title, status }) => ({
    path: `${statementPath(slug)}/`,
    title: status === 'published' ? title : `${title} (draft)`,
  }));
  return (
    <TransparencyCollection
      canonicalPath={`${STATEMENTS_PATH}/`}
      description="Company statements, each published with its date and sources."
      hero={{
        titleLines: ['Company', 'statements'],
        introduction:
          'What Oxy has said on the record, in writing, with the date it was said and the sources behind it.',
        cornerLead: 'On the record.',
        cornerText: 'Each statement is dated, and says what it is accurate to.',
        featuredDocuments: documents.slice(0, 3),
        actionLabel: 'Read the statements',
      }}
      resourcesTitle="Our statements"
      resourcesTheme="transparency-resources-theme"
      groups={[{ id: 'statements', title: 'Statements', documents }]}
    />
  );
}
