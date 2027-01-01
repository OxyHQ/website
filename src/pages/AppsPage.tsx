import PageShell from '../components/layout/PageShell';
import AppsContent from '../components/apps/AppsContent';
import { useTranslation } from '../lib/i18n';

export default function AppsPage() {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('appsPage.seoTitle'),
        description: t('appsPage.seoDescription'),
        canonicalPath: '/apps',
      }}
      className="bg-background"
      mainClassName="flex-1"
    >
      <AppsContent />
    </PageShell>
  );
}
