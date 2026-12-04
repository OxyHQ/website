import PageShell from '../components/layout/PageShell';
import Navbar from '../components/layout/Navbar';
import AstroPageContent from '../components/astro/AstroPage';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import StructuredData from '../components/StructuredData';
import { softwareApplication } from '../lib/structuredData';

const DESCRIPTION =
  'Browse with AI beside you: instant answers, smarter suggestions and help with tasks, with the privacy controls on your side.';

export default function AstroPage() {
  return (
    <PageShell
      seo={{
        title: 'Astro Browser',
        description: DESCRIPTION,
        canonicalPath: '/astro',
        ogImage: APP_CARD_IMAGES['/astro'],
      }}
      navbar={<Navbar transparent transparentOn="light" />}
      className="cursor-theme astro-theme bg-background"
      mainClassName="flex-1"
    >
      <StructuredData
        data={softwareApplication({
          name: 'Astro Browser',
          path: '/astro',
          description: DESCRIPTION,
          applicationCategory: 'BrowserApplication',
          operatingSystem: 'Linux, Windows, macOS',
        })}
      />
      <AstroPageContent />
    </PageShell>
  );
}
