import PageShell from '../components/layout/PageShell';
import InboxPageContent from '../components/inbox/InboxPage';
import { APP_CARD_IMAGES } from '../data/appCardImages';

export default function InboxPage() {
  return (
    <PageShell
      seo={{
        title: 'Inbosh, email with room to think',
        description:
          'Inbosh by Oxy. Read, organise and reply to your email in a familiar, source-available client.',
        canonicalPath: '/inbox',
        ogImage: APP_CARD_IMAGES['/inbox'],
      }}
      className="bg-background"
      mainClassName="flex-1"
    >
      <InboxPageContent />
    </PageShell>
  );
}
