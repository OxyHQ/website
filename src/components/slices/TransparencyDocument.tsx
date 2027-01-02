import PageShell from '../layout/PageShell';
import Navbar from '../layout/Navbar';
import { useTheme } from '@oxy.so/bloom/theme';
import LongformArticle, { type LongformArticleProps } from './LongformArticle';
import { useCurrentLocale } from '../../lib/i18n';
import { canonicalHref } from '../../lib/canonicalPath';

type Props = Omit<LongformArticleProps, 'locale' | 'shareUrl'> & {
  canonicalPath: string;
  ogImage?: string;
  ogType?: 'website' | 'article';
  /** For a page that must not be indexed, such as a draft previewed in development. */
  noIndex?: boolean;
  theme?: string;
  /** The locales a data-driven document is really translated into; see `<SEO>`. */
  translatedLocales?: readonly string[];
  publishedTime?: string;
  modifiedTime?: string;
};

/** One reading screen for institutional MDX and CMS legal documents. */
export default function TransparencyDocument({
  canonicalPath,
  ogImage,
  ogType,
  noIndex,
  theme = '',
  translatedLocales,
  publishedTime,
  modifiedTime,
  ...article
}: Props) {
  const locale = useCurrentLocale();
  const { isDark } = useTheme();
  return (
    <PageShell
      seo={{
        title: article.title,
        description: article.description ?? '',
        canonicalPath,
        ogImage,
        ogType,
        noIndex,
        translatedLocales,
        publishedTime,
        modifiedTime,
      }}
      className={`${theme} slice-theme bg-background text-foreground`}
      mainClassName="flex-1"
      navbar={<Navbar transparent transparentOn={isDark ? 'dark' : 'light'} />}
    >
      <LongformArticle
        {...article}
        headerOverlay
        locale={locale}
        shareUrl={
          typeof window === 'undefined' ? canonicalHref(canonicalPath)! : window.location.href
        }
      />
    </PageShell>
  );
}
