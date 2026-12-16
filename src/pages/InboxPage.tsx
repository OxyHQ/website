import PageShell from '../components/layout/PageShell';
import InboxPageContent from '../components/inbox/InboxPage';
import { APP_CARD_IMAGES } from '../data/appCardImages';

export default function InboxPage() {
  return (
    <PageShell
      seo={{
        title: 'Inbosh, email with room to think',
        description:
          'Read, organise and reply to email with Inbosh by Oxy on the web and Android. Try a sample mailbox and explore labels, snoozing and scheduled replies.',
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
