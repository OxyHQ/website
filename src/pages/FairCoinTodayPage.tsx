import PageShell from '../components/layout/PageShell';
import FairCoinSection from '../components/sections/FairCoinSection';
import { FAIRCOIN_TODAY_PATH, faircoinTodayTitle } from '../data/faircoinToday';
import { useTranslation } from '../lib/i18n';
import '../styles/landing.css';

/** `/faircoin-today/`: the "FairCoin today" band on a page of its own, linked from the footer. */
export default function FairCoinTodayPage() {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: faircoinTodayTitle(t('home.faircoinTitle')),
        description: t('home.faircoinDescription'),
        canonicalPath: FAIRCOIN_TODAY_PATH,
      }}
      // The scope the section's links and images were styled in.
      mainClassName="oxy-landing flex-1"
    >
      <FairCoinSection />
    </PageShell>
  );
}
