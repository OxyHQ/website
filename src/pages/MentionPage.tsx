import Navbar from '../components/layout/Navbar';
import PageShell from '../components/layout/PageShell';
import MentionContent from '../components/mention/MentionContent';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import StructuredData from '../components/StructuredData';
import { softwareApplication } from '../lib/structuredData';

const DESCRIPTION =
  "Mention is Oxy's open social network. Posts, communities, feeds, photos, polls, streams, questions, videos and chat — every one of your posts displayed in an intelligent feed. Claim your unique link, the good ones are still free.";

export default function MentionPage() {
  return (
    <PageShell
      seo={{
        title: 'Mention, an open social network',
        description: DESCRIPTION,
        canonicalPath: '/mention',
        ogImage: APP_CARD_IMAGES['/mention'],
      }}
      className="mention-theme bg-background text-foreground"
      navbar={<Navbar transparent />}
      mainClassName="flex-1"
    >
      <StructuredData
        data={softwareApplication({
          name: 'Mention',
          path: '/mention',
          description: DESCRIPTION,
          applicationCategory: 'SocialNetworkingApplication',
          operatingSystem: 'Web',
        })}
      />
      <MentionContent />
    </PageShell>
  );
}
