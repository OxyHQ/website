import PageShell from '../components/layout/PageShell';
import CodeaContent from '../components/codea/CodeaPage';
import StructuredData from '../components/StructuredData';
import { softwareApplication } from '../lib/structuredData';

const DESCRIPTION =
  'Write, review and ship in the browser, on your machine or self-hosted. A professional AI editor you can read the source of.';

export default function CodeaPage() {
  return (
    <PageShell
      seo={{
        title: 'Codea, a source-available AI code editor',
        description: DESCRIPTION,
        canonicalPath: '/codea',
      }}
      className="bg-[#0a0a0b]"
      mainClassName="flex-1"
    >
      <StructuredData
        data={softwareApplication({
          name: 'Codea',
          path: '/codea',
          description: DESCRIPTION,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Web',
        })}
      />
      <div className="cursor-theme">
        <CodeaContent />
      </div>
    </PageShell>
  );
}
