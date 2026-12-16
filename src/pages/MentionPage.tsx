import { useTheme } from '@oxy.so/bloom/theme';
import Navbar from '../components/layout/Navbar';
import PageShell from '../components/layout/PageShell';
import MentionContent from '../components/mention/MentionContent';
import { useTranslation } from '../lib/i18n';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import StructuredData from '../components/StructuredData';
import { mentionEntity } from '../lib/structuredData';

export default function MentionPage() {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const description = t('mentionPage.description');
  return (
    <PageShell
      seo={{
        title: t('mentionPage.title'),
        description,
        canonicalPath: '/mention',
        ogImage: APP_CARD_IMAGES['/mention'],
      }}
      className="mention-theme bg-background text-foreground"
      navbar={<Navbar transparent transparentOn={isDark ? 'dark' : 'light'} />}
      mainClassName="flex-1"
    >
      <StructuredData data={mentionEntity(description)} />
      <MentionContent />
    </PageShell>
  );
}
