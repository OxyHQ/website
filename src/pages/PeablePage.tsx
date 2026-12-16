import PageShell from '../components/layout/PageShell';
import Navbar from '../components/layout/Navbar';
import PeableContent from '../components/peable/PeableContent';

export default function PeablePage() {
  return (
    <PageShell
      className="peable-theme bg-background text-foreground"
      navbar={<Navbar transparent transparentOn="dark" />}
      seo={{
        title: 'Peable',
        description:
          'Explore Peable, the payments platform for Oxy. See how payment links, checkout and Orbit work together in a sample order.',
        canonicalPath: '/peable/',
      }}
      mainClassName="flex-1"
    >
      <PeableContent />
    </PageShell>
  );
}
