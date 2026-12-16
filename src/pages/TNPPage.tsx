import PageShell from '../components/layout/PageShell';
import TNPContent from '../components/tnp/TNPPage';

export default function TNPPage() {
  return (
    <PageShell
      seo={{
        title: 'TNP, The Network Protocol',
        description:
          'Register a .ox name with your Oxy account, manage DNS records and visit TNP addresses on your devices.',
        canonicalPath: '/tnp',
      }}
      className="tnp-theme bg-background"
      mainClassName="flex-1"
    >
      <TNPContent />
    </PageShell>
  );
}
