import { Suspense, createElement } from 'react';
import { MDXProvider } from '@mdx-js/react';
import { useParams } from 'react-router-dom';
import TransparencyDocument from '../components/slices/TransparencyDocument';
import { articleMdxComponents } from '../components/slices/articleMdxComponents';
import { loadStatement } from '../content/statements-loader';
import { useCurrentLocale } from '../lib/i18n';
import { formatStatementDate, statementPath } from '../lib/statements';
import NotFoundPage from './NotFoundPage';

const { p: Paragraph } = articleMdxComponents;

/**
 * One company statement, `/transparency/statements/<slug>/`.
 *
 * The copy is `src/content/statements/<slug>.mdx` (see `docs/statements.md`).
 * A slug with no published statement is a 404, like any other unknown URL.
 */
export default function StatementPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const locale = useCurrentLocale();
  const entry = loadStatement(slug, locale);
  if (!entry) return <NotFoundPage />;

  const { frontmatter, headings, Component } = entry;
  const isDraft = frontmatter.status !== 'published';
  return (
    <TransparencyDocument
      canonicalPath={statementPath(entry.slug)}
      ogImage={frontmatter.ogImage}
      ogType="article"
      noIndex={isDraft}
      title={frontmatter.title}
      eyebrow={isDraft ? 'Draft, not published' : 'Statement'}
      description={frontmatter.description}
      entries={headings}
      date={formatStatementDate(frontmatter.date, entry.locale)}
      cta={{
        title: 'Read the rest of what we publish.',
        label: 'Open the Transparency Center',
        href: '/transparency/',
      }}
    >
      {frontmatter.asOf && (
        <Paragraph>
          <em>As of {formatStatementDate(frontmatter.asOf, entry.locale)}.</em>
        </Paragraph>
      )}
      <MDXProvider components={articleMdxComponents}>
        <Suspense fallback={<Paragraph>Loading…</Paragraph>}>{createElement(Component)}</Suspense>
      </MDXProvider>
    </TransparencyDocument>
  );
}
