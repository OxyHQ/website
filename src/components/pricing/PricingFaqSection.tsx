import type { PersonalPlanMode } from '../../data/pricing';
import FaqSection from '../sections/FaqSection';
import { getFaqGroups } from '../../data/pricingFaq';
import { useTranslation } from '../../lib/i18n';
import type { PlanAudience } from './OnePlansSection';

const FAQ_THEMES: Record<PlanAudience, string> = {
  personal: 'pricing-faq-theme',
  creator: 'pricing-creator-faq-theme',
  business: 'pricing-business-faq-theme',
};

export default function PricingFaqSection({
  audience = 'personal',
  personalMode = 'individual',
}: {
  audience?: PlanAudience;
  personalMode?: PersonalPlanMode;
}) {
  const { t, locale } = useTranslation();
  return (
    <FaqSection
      id="faq"
      title={t('pricing.faqHeading')}
      groups={getFaqGroups(audience, personalMode, { t, locale })}
      className={`${FAQ_THEMES[audience]} scroll-mt-[var(--site-header-occlusion-bottom)] bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]`}
    />
  );
}
