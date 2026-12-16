import PageShell from '../components/layout/PageShell';
import TNPInstallContent from '../components/tnp/TNPInstallPage';

export default function TNPInstallPage() {
  return (
    <PageShell
      seo={{
        title: 'Install TNP',
        description: 'Set up the TNP resolver on macOS, Linux or Windows to visit .ox addresses.',
        canonicalPath: '/tnp/install',
      }}
      className="tnp-theme bg-background"
      mainClassName="flex-1"
    >
      <TNPInstallContent />
    </PageShell>
  );
}
