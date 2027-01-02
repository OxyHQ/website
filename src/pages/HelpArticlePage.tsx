import { Suspense, createElement } from 'react';
import { useParams } from 'react-router-dom';
import { MDXProvider } from '@mdx-js/react';
import HelpArticleFooter from '../components/help/HelpArticleFooter';
import PageShell from '../components/layout/PageShell';
import TransparencyDocument from '../components/slices/TransparencyDocument';
import ArticleMarkdown from '../components/newsroom/article/ArticleMarkdown';
import { extractHeadings } from '../components/newsroom/article/headings';
import { articleMdxComponents } from '../components/slices/articleMdxComponents';
import { ARTICLE_BLOCK } from '../components/slices/articleBlock';
import { Link } from '../lib/navigation';
import { useCurrentLocale, useTranslation } from '../lib/i18n';
import { HELP_CATEGORIES, helpTranslatedLocales, loadHelpBySlug } from '../content/help-loader';
import { helpSocialImage } from '../data/helpSocialImages';
import { useHelpCmsArticle } from '../api/hooks';
import { errorStatus } from '../api/client';
import {
  HELP_ARTICLE_SLUG,
  helpCmsCategoryId,
  helpCmsDescription,
  helpCmsReadingMinutes,
} from '../lib/helpCms';

/** Help and institutional documents share one reading screen and MDX renderer. */
export default function HelpArticlePage() {
  const params = useParams<{ '*': string }>();
  const locale = useCurrentLocale();
  const slug = (params['*'] ?? '').replace(/\/+$/, '');
  const entry = loadHelpBySlug(slug, locale);
  if (entry) return <HelpMdxArticle entry={entry} />;
  return <HelpCmsArticle slug={slug} />;
}

function HelpNotFound({ slug }: { slug: string }) {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('errors.notFoundTitle'),
        description: t('errors.notFoundDescription'),
        canonicalPath: `/help/${slug}/`,
        noIndex: true,
      }}
      className="help-theme bg-background text-foreground"
      mainClassName="container flex flex-1 flex-col items-center justify-center gap-6 py-32 text-center"
    >
      <h1 className="text-heading-responsive-lg">{t('errors.notFoundTitle')}</h1>
      <p className="text-muted-foreground">{t('errors.notFoundDescription')}</p>
      <Link to="/help/" className="text-primary underline underline-offset-4">
        {t('help.seoTitle')}
      </Link>
    </PageShell>
  );
}

function lastUpdated(
  t: ReturnType<typeof useTranslation>['t'],
  locale: string,
  value: string | undefined,
): string | undefined {
  const updated = value ? new Date(value) : null;
  return updated && !Number.isNaN(updated.getTime())
    ? t('help.lastUpdated', {
        date: new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
          updated,
        ),
      })
    : undefined;
}

function HelpMdxArticle({ entry }: { entry: NonNullable<ReturnType<typeof loadHelpBySlug>> }) {
  const locale = useCurrentLocale();
  const { t } = useTranslation();
  const { frontmatter, headings, Component } = entry;
  const category = HELP_CATEGORIES.find((item) => item.id === frontmatter.category);

  return (
    <TransparencyDocument
      key={`${locale}:${entry.slug}`}
      canonicalPath={`/help/${entry.slug}/`}
      ogImage={helpSocialImage(frontmatter.category, frontmatter.coverImage)}
      ogType="article"
      theme="help-theme"
      translatedLocales={helpTranslatedLocales(entry.slug)}
      title={frontmatter.title}
      eyebrow={category ? t(`help.categories.${category.id}`) : undefined}
      description={frontmatter.description}
      entries={headings}
      date={lastUpdated(t, locale, frontmatter.updated)}
      readingTime={t('help.readTime', { count: entry.readingMinutes })}
      cta={{
        title: t('help.seoTitle'),
        label: t('help.allArticles'),
        href: '/help/?all=1#help-results',
      }}
    >
      <MDXProvider components={articleMdxComponents}>
        <Suspense
          fallback={
            <p data-route-body-loading className={`${ARTICLE_BLOCK} text-muted-foreground`}>
              {t('common.loading')}
            </p>
          }
        >
          {createElement(Component)}
        </Suspense>
      </MDXProvider>
      <HelpArticleFooter slug={entry.slug} locale={entry.locale} category={frontmatter.category} />
    </TransparencyDocument>
  );
}

/**
 * An article written in the CMS. The build and the edge have already served it
 * as a complete document, so a direct visit seeds this query from that document
 * (`seedHelpBootstrap`) and never waits on it; a visit from inside the app
 * fetches it once.
 */
function HelpCmsArticle({ slug }: { slug: string }) {
  const locale = useCurrentLocale();
  const { t } = useTranslation();
  const { data: article, error, isPending } = useHelpCmsArticle(slug);

  if (!HELP_ARTICLE_SLUG.test(slug) || errorStatus(error) === 404)
    return <HelpNotFound slug={slug} />;
  if (isPending) {
    return (
      <PageShell
        seo={{
          title: t('help.seoTitle'),
          description: t('help.seoDescription'),
          canonicalPath: `/help/${slug}/`,
        }}
        className="help-theme bg-background text-foreground"
        mainClassName="container flex flex-1 items-center justify-center py-32"
      >
        <p data-route-body-loading role="status" className="text-muted-foreground">
          {t('common.loading')}
        </p>
      </PageShell>
    );
  }
  if (!article) {
    return (
      <PageShell
        seo={{
          title: t('errors.notFoundTitle'),
          description: t('errors.notFoundDescription'),
          canonicalPath: `/help/${slug}/`,
          noIndex: true,
        }}
        className="help-theme bg-background text-foreground"
        mainClassName="container flex flex-1 flex-col items-center justify-center gap-6 py-32 text-center"
      >
        <p role="alert" className="text-muted-foreground">
          {t('help.articleUnavailable')}
        </p>
        <Link to="/help/" className="text-primary underline underline-offset-4">
          {t('help.seoTitle')}
        </Link>
      </PageShell>
    );
  }

  const content = article.content ?? '';
  const categoryId = helpCmsCategoryId(article);
  const written = (article.translatedLocales ?? []).includes(locale) ? locale : 'en';
  return (
    <TransparencyDocument
      key={`${locale}:${article.slug}`}
      canonicalPath={`/help/${article.slug}/`}
      ogImage={helpSocialImage(categoryId)}
      ogType="article"
      theme="help-theme"
      translatedLocales={['en', ...(article.translatedLocales ?? [])]}
      publishedTime={article.publishedAt}
      modifiedTime={article.updatedAt}
      title={article.title}
      eyebrow={categoryId ? t(`help.categories.${categoryId}`) : undefined}
      description={helpCmsDescription(article)}
      entries={extractHeadings(content).map((heading) => ({
        id: heading.id,
        label: heading.text,
        level: heading.level,
      }))}
      date={lastUpdated(t, locale, article.updatedAt ?? article.publishedAt)}
      readingTime={t('help.readTime', { count: helpCmsReadingMinutes(content) })}
      cta={{
        title: t('help.seoTitle'),
        label: t('help.allArticles'),
        href: '/help/?all=1#help-results',
      }}
    >
      <ArticleMarkdown content={content} />
      <HelpArticleFooter slug={article.slug} locale={written} category={categoryId} />
    </TransparencyDocument>
  );
}
