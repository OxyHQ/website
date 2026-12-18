import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import PageSection from '../layout/PageSection';
import { homeProducts } from './homeProducts';
import './HomeApps.css';

export default function HomeApps({ withPhotos = true }: { withPhotos?: boolean }) {
  const { t } = useTranslation();
  return (
    <PageSection id="home-apps" className="home-apps" spacing="none">
      <div className="home-apps-heading">
        <h2 id="home-apps-title" className="oxy-title">
          {t('home.appsFeaturesTitle')}
        </h2>
        <Link to="/apps/" className="home-story-link">
          {t('home.exploreAllApps')}
          <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
        </Link>
      </div>
      <ul className="home-product-list">
        {homeProducts.map((app) => (
          <li key={app.id}>
            <Link to={app.href}>
              {withPhotos && 'photo' in app && (
                <span className="home-product-photo">
                  <img
                    src={app.photo}
                    width={1448}
                    height={1086}
                    loading="lazy"
                    decoding="async"
                    alt=""
                  />
                </span>
              )}
              <span
                className={`home-product-icon${app.id === 'faircoin' ? ' dark faircoin-theme' : ''}`}
                data-product={app.id}
              >
                <img src={app.icon} width={64} height={64} loading="lazy" alt="" />
              </span>
              <div>
                <h3>
                  <bdi>{app.name}</bdi>
                </h3>
                <p>{t(`home.appCaptions.${app.id}`)}</p>
              </div>
              <span>
                <span className="max-[380px]:sr-only">{t('common.explore')}</span>
                <span className="hidden max-[380px]:block" aria-hidden>
                  <RiArrowRightUpLine width={19} height={19} fill="currentColor" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}
