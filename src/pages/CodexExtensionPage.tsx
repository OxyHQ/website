import PageShell from '../components/layout/PageShell';
import CodeaExtensionContent from '../components/codea/CodexExtensionPage';
import { CODEA_EXTENSION_SEO } from '../data/codea';

export default function CodexExtensionPage() {
  return (
    <PageShell
      seo={CODEA_EXTENSION_SEO}
      className="bg-background text-foreground"
      mainClassName="flex-1"
      hideFooterDivider
    >
      <CodeaExtensionContent />
    </PageShell>
  );
}
