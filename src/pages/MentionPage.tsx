import Navbar from '../components/layout/Navbar';
import PageShell from '../components/layout/PageShell';
import MentionContent from '../components/mention/MentionContent';
import { MENTION_DESCRIPTION } from '../components/mention/copy';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import StructuredData from '../components/StructuredData';
import { mentionEntity } from '../lib/structuredData';

export default function MentionPage() {
  return (
    <PageShell
      seo={{
        title: 'Mention, an open social network',
        description: MENTION_DESCRIPTION,
        canonicalPath: '/mention',
        ogImage: APP_CARD_IMAGES['/mention'],
      }}
      className="mention-theme bg-background text-foreground"
      navbar={<Navbar transparent />}
      mainClassName="flex-1"
    >
      <StructuredData data={mentionEntity(MENTION_DESCRIPTION)} />
      <MentionContent />
    </PageShell>
  );
}
