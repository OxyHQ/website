import PageShell from '../components/layout/PageShell';
import PartnersHeroSection from '../components/sections/PartnersHeroSection';
import PartnerProgramsGrid from '../components/partners/PartnerProgramsGrid';
import PartnerPillarsSection from '../components/partners/PartnerPillarsSection';
import BecomeAPartnerSection from '../components/partners/BecomeAPartnerSection';
import PartnerFaqSection from '../components/partners/PartnerFaqSection';
import '../components/partners/partners.css';

export default function PartnersPage() {
  return (
    <PageShell
      className="partners-theme bg-background text-foreground"
      seo={{
        title: 'Partners',
        description:
          'Explore Oxy partner programs for developers, communities, educators and startups. Find a program and share your project with the team.',
        canonicalPath: '/partners',
      }}
    >
      <PartnersHeroSection />
      <PartnerProgramsGrid />
      <BecomeAPartnerSection />
      <PartnerPillarsSection />
      <PartnerFaqSection />
    </PageShell>
  );
}
