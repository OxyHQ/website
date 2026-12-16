import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import PageSection from '../layout/PageSection';

const PARTNER_EMAIL = 'partners@oxy.so';
const TEMPLATE = [
  'Hi Oxy team,',
  '',
  'Project and link:',
  'Who it serves:',
  'Oxy products involved:',
  'How we could work together:',
].join('\n');

export default function BecomeAPartnerSection() {
  return (
    <PageSection
      id="become-a-partner"
      className="scroll-mt-[var(--site-header-occlusion-bottom)] bg-primary text-primary-foreground"
      innerClassName="grid items-start gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12"
    >
      <h2 className="oxy-title max-w-[14ch]">What are you working on?</h2>
      <div>
        <p className="max-w-xl text-pretty text-lg leading-relaxed md:text-xl">
          Tell us who your project serves, which Oxy tools you have in mind and how we could work
          together. Include a link if you have one.
        </p>
        <a
          className="mt-7 inline-flex min-h-12 items-center gap-3 rounded-full bg-primary-foreground px-6 py-3 font-medium text-primary shadow-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-foreground"
          href={`mailto:${PARTNER_EMAIL}?subject=Partner%20application&body=${encodeURIComponent(TEMPLATE)}`}
        >
          {PARTNER_EMAIL}
          <RiArrowRightUpLine width={18} height={18} fill="currentColor" aria-hidden />
        </a>
      </div>
    </PageSection>
  );
}
