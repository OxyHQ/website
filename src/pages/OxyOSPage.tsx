import PageShell from '../components/layout/PageShell';
import OxyOSContent from '../components/oxyos/OxyOSPage';
import { APP_CARD_IMAGES } from '../data/appCardImages';
import StructuredData from '../components/StructuredData';
import { softwareApplication } from '../lib/structuredData';

const DESCRIPTION =
  'OxyOS is a new operating system built in the open: its own compositor, apps drawn natively with Bloom, and your Oxy account at the login.';

export default function OxyOSPage() {
  return (
    <PageShell
      seo={{
        title: 'Oxy OS',
        description: DESCRIPTION,
        canonicalPath: '/os',
        ogImage: APP_CARD_IMAGES['/os'],
      }}
      className="oxyos-theme bg-background"
      mainClassName="flex-1"
    >
      <StructuredData
        data={softwareApplication({
          name: 'Oxy OS',
          path: '/os',
          description: DESCRIPTION,
          applicationCategory: 'OperatingSystem',
          operatingSystem: 'Linux',
        })}
      />
      <div className="cursor-theme">
        <OxyOSContent />
      </div>
    </PageShell>
  );
}
