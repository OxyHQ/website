import PageShell from '../components/layout/PageShell';
import CodeaContent from '../components/codea/CodeaPage';
import StructuredData from '../components/StructuredData';
import { softwareApplication } from '../lib/structuredData';
import { CODEA_SEO } from '../data/codea';

export default function CodeaPage() {
  return (
    <PageShell
      seo={CODEA_SEO}
      className="bg-background text-foreground"
      mainClassName="flex-1"
      hideFooterDivider
    >
      <StructuredData
        data={softwareApplication({
          name: 'Codea',
          path: CODEA_SEO.canonicalPath,
          description: CODEA_SEO.description,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'macOS, Windows, Linux',
        })}
      />
      <CodeaContent />
    </PageShell>
  );
}
