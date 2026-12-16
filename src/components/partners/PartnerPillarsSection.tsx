import ResourceLinksSection from '../sections/ResourceLinksSection';

export default function PartnerPillarsSection() {
  return (
    <ResourceLinksSection
      className="partners-faq-theme"
      title="Resources for partners"
      groups={[
        {
          title: 'Build and teach',
          links: [
            { label: 'Developer documentation', href: '/developers/docs/' },
            { label: 'Oxy Academy', href: '/academy/' },
            { label: 'Explore Oxy apps', href: '/apps/' },
          ],
        },
        {
          title: 'How Oxy works',
          links: [
            { label: 'Transparency Center', href: '/transparency/' },
            { label: 'Product updates', href: '/changelog/' },
            { label: 'Newsroom', href: '/newsroom/' },
          ],
        },
      ]}
    />
  );
}
