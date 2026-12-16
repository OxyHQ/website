import PageShell from '../components/layout/PageShell';
import AstroPageContent from '../components/astro/AstroPage';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import StructuredData from '../components/StructuredData';
import { softwareApplication } from '../lib/structuredData';

const DESCRIPTION =
  'Astro is a Chromium browser for Mac with a sidebar, split view, separate profiles and built-in content blocking.';

export default function AstroPage() {
  return (
    <PageShell
      seo={{
        title: 'Astro Browser',
        description: DESCRIPTION,
        canonicalPath: '/astro',
        ogImage: APP_CARD_IMAGES['/astro'],
      }}
      className="astro-theme bg-background"
      mainClassName="flex-1"
    >
      <StructuredData
        data={softwareApplication({
          name: 'Astro Browser',
          path: '/astro',
          description: DESCRIPTION,
          applicationCategory: 'BrowserApplication',
          operatingSystem: 'macOS 14 or later, Apple silicon',
        })}
      />
      <AstroPageContent />
    </PageShell>
  );
}
