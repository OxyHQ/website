import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { usePage } from '../../api/hooks';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import PageSection from '../layout/PageSection';

export default function HomeMission() {
  const { t, locale } = useTranslation();
  const { data } = usePage('home');
  const copy =
    locale === 'en' ? data?.sections?.find((section) => section.type === 'all-in-one') : undefined;
  const heading =
    copy?.heading || [t('home.allInOneHeadingLine1'), t('home.allInOneHeadingLine2')].join('|');

  return (
    <PageSection
      id="build-for-everyone"
      spacing="none"
      className="home-band home-mission"
      innerClassName="home-columns"
    >
      <h2 className="home-heading">
        {heading.split('|').map((line, index) => (
          <span className="block" key={index}>
            {index > 0 && ' '}
            {line}
          </span>
        ))}
      </h2>
      <div>
        <p className="max-w-[52ch] text-pretty text-intro">
          {copy?.content || t('home.allInOneBody')}
        </p>
        <Link to="/company/team/" className="home-story-link mt-(--oxy-heading-gap)">
          {t('home.buildLinkTeam')}
          <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
        </Link>
      </div>
    </PageSection>
  );
}
