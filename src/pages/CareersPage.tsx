import CareersContent from '../components/careers/CareersContent';
import PageShell from '../components/layout/PageShell';

export default function CareersPage() {
  return (
    <PageShell
      seo={{
        title: 'Careers',
        description:
          'See open roles at Oxy, explore the products we build and find out how to apply.',
        canonicalPath: '/company/careers',
      }}
      hideFooterDivider
      mainClassName="flex-1"
    >
      <CareersContent />
    </PageShell>
  );
}
