import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import StructuredData from '../components/StructuredData';
import NewsroomIndex from '../components/newsroom/NewsroomIndex';
import { useNewsroomPosts, usePage } from '../api/hooks';
import { brandConfig } from '../lib/seo';
import { buildNewsroomCollectionStructuredData } from '../lib/newsroomSeo';
import { DEFAULT_LOCALE, useTranslation } from '../lib/i18n';

/* ──────────────────────────────────────────────────
 * /newsroom — full unscoped feed
 *
 * Renders the newsroom index over the real CMS feed. Article detail pages keep
 * their own route and reuse the same post records.
 * ────────────────────────────────────────────── */
export default function NewsroomPage() {
  const { t, locale } = useTranslation();
  const { data: pageData } = usePage('newsroom');
  // Uses the exact query key consumed by `NewsroomIndex`, so React Query
  // deduplicates the request while letting the page describe real articles.
  const { data: newsroomData } = useNewsroomPosts({ limit: 50 });
  // Host-aware so a page served on fairco.in never emits oxy.so JSON-LD.
  const brand = brandConfig(typeof window === 'undefined' ? undefined : window.location.hostname);
  // The `newsroom` CMS page is served untranslated to every other locale, so its
  // title and description only apply to the default one; a translated locale
  // reads the same dictionary entries the prerender's locale mirrors do.
  const cms = locale === DEFAULT_LOCALE ? pageData : undefined;
  const title = cms?.title ?? t('newsroom.seoTitle');
  const description = cms?.description ?? t('newsroom.seoDescription');

  return (
    <div className="flex min-h-screen max-w-screen flex-col overflow-x-clip bg-background">
      <SEO title={title} description={description} canonicalPath="/newsroom" />
      <StructuredData
        data={buildNewsroomCollectionStructuredData(
          newsroomData?.posts ?? [],
          brand,
          title,
          description,
          locale,
        )}
      />
      <Navbar />
      <NewsroomIndex />
      <Footer />
    </div>
  );
}
