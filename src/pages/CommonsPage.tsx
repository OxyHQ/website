import CommonsContent from '../components/commons/CommonsContent';
import PageShell from '../components/layout/PageShell';
import Navbar from '../components/layout/Navbar';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import '../styles/commons.css';

export default function CommonsPage() {
  return (
    <PageShell
      seo={{
        title: 'Commons, your Oxy ID on your phone',
        description:
          'Use Commons to sign in to Oxy apps, review requests and manage recovery from your phone.',
        canonicalPath: '/commons',
        ogImage: APP_CARD_IMAGES['/commons'],
      }}
      className="commons-theme bg-background"
      navbar={<Navbar transparent transparentOn="light" />}
      mainClassName="flex-1"
      hideFooterDivider
    >
      <CommonsContent />
    </PageShell>
  );
}
