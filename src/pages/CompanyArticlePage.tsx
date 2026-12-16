import { Suspense, createElement } from 'react';
import { MDXProvider } from '@mdx-js/react';
import { documentDesign } from '../components/transparency/documentDesign';
import DocumentArt from '../components/transparency/DocumentArt';
import PageShell from '../components/layout/PageShell';
import TransparencyDocument from '../components/slices/TransparencyDocument';
import { useCurrentLocale } from '../lib/i18n';
import { loadCompanyPage } from '../content/company-loader';
import { articleMdxComponents } from '../components/slices/articleMdxComponents';

/* ──────────────────────────────────────────────
 * Long-form company documents: `/transparency/manifesto`, `/transparency/charter`.
 *
 * Copy lives in `src/content/company/<slug>.mdx` and its frontmatter supplies
 * the title, date and reading time. The table of contents is derived from the
 * rendered headings by `LongformArticle`, so editing the MDX is enough to
 * change the page's navigation.
 * ──────────────────────────────────────────── */

interface CompanyArticlePageProps {
  /** MDX file under `src/content/company/`. */
  slug: string;
  canonicalPath: string;
  /** Closing band under the body. */
  cta: { title: string; label: string; href: string; external?: boolean };
}

export default function CompanyArticlePage({ slug, canonicalPath, cta }: CompanyArticlePageProps) {
  const locale = useCurrentLocale();
  const entry = loadCompanyPage(slug, locale);
  const pageTheme = documentDesign(canonicalPath)?.theme ?? '';

  if (!entry) {
    // The MDX file is required — a hard failure during build/dev so missing
    // copy can't silently render nothing.
    return (
      <PageShell
        seo={{ title: 'Oxy', description: 'This page is missing its copy.', canonicalPath }}
        className={`${pageTheme} slice-theme bg-background text-foreground`}
        mainClassName="flex flex-1 items-center justify-center"
      >
        <p className="text-b3 text-muted-foreground">
          Copy missing — see <code>src/content/company/{slug}.mdx</code>.
        </p>
      </PageShell>
    );
  }

  const { frontmatter, headings, Component } = entry;
  return (
    <TransparencyDocument
      canonicalPath={canonicalPath}
      ogImage={frontmatter.ogImage}
      theme={pageTheme}
      title={frontmatter.title}
      headerArt={<DocumentArt path={canonicalPath} />}
      description={frontmatter.description}
      entries={headings}
      date={frontmatter.date}
      readingTime={frontmatter.readingTime}
      pdfHref={frontmatter.pdfHref}
      cta={cta}
    >
      <MDXProvider components={articleMdxComponents}>
        <Suspense
          fallback={
            <p data-route-body-loading className="text-b3 text-muted-foreground">
              Loading…
            </p>
          }
        >
          {createElement(Component)}
        </Suspense>
      </MDXProvider>
    </TransparencyDocument>
  );
}
