import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { usePage } from '../../api/hooks';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';

export default function HomeMission() {
  const { t, locale } = useTranslation();
  const { data } = usePage('home');
  const copy =
    locale === 'en' ? data?.sections?.find((section) => section.type === 'all-in-one') : undefined;
  const heading = copy?.heading?.split('|').join(' ') || t('home.valuesHeading');

  return (
    <>
      <h2 id="home-values-title" className="home-heading">
        {heading}
      </h2>
      <p>{copy?.content || t('home.valuesIntro')}</p>
      <Link to="/company/team/" className="home-story-link">
        {t('home.buildLinkTeam')}
        <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
      </Link>
    </>
  );
}
