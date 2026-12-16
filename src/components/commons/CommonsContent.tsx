import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import FaqSection from '../sections/FaqSection';
import CommonsHero from './CommonsHero';
import { AppChips, FingerprintChip } from './CommonsIllustrations';
import CommonsPreviews from './CommonsPreviews';
import { commonsFaqGroups } from './faqItems';

export default function CommonsContent() {
  return (
    <div className="commons-page text-foreground">
      <CommonsHero />
      <section id="commons-about" className="commons-manifesto" aria-label="About Commons">
        <p>
          Commons{' '}
          <a
            href="#commons-how-it-works"
            className="commons-manifesto-arrow commons-manifesto-chip"
            aria-label="See how Commons works"
          >
            <RiArrowRightLine fill="currentColor" width={42} height={42} />
          </a>{' '}
          is your
          <br className="hidden md:block" /> identity, held by you.
          <br className="hidden md:block" /> One key <AppChips /> for your
          <br className="hidden md:block" /> whole Oxy world. No
          <br className="hidden md:block" /> passwords to remember.
          <br className="hidden md:block" /> Your keys. Your choice.
          <br className="hidden md:block" /> Just <FingerprintChip /> you.
        </p>
      </section>
      <CommonsPreviews />
      <FaqSection
        id="commons-faq"
        title="Frequently asked questions"
        groups={commonsFaqGroups}
        className="commons-faq-theme flex min-h-[100svh] items-center bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
      />
    </div>
  );
}
