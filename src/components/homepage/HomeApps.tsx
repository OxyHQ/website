import type { ReactNode } from 'react';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import PageSection from '../layout/PageSection';
import { homeProducts, productIcon, type HomeProduct } from './homeProducts';
import './HomeApps.css';

export function ProductIcon({ product }: { product: HomeProduct }) {
  return (
    <span
      className={`home-product-icon${product.id === 'faircoin' ? ' dark faircoin-theme' : ''}`}
      data-product={product.id}
    >
      <img src={productIcon(product)} width={64} height={64} loading="lazy" alt="" />
    </span>
  );
}

export function ProductList({ withPhotos = true }: { withPhotos?: boolean }) {
  const { t } = useTranslation();
  return (
    <ul className="home-product-list">
      {homeProducts.map((app, index) => (
        <li key={app.id}>
          <Link to={app.href}>
            {withPhotos && index < 2 && 'photo' in app && (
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
            <ProductIcon product={app} />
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
  );
}

export default function HomeApps({
  controls,
  children,
}: {
  controls?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <PageSection id="home-apps" className="home-apps" spacing="none">
      {controls}
      <div className="home-apps-heading">
        <h2 id="home-apps-title" className="oxy-title">
          {t('home.appsFeaturesTitle')}
        </h2>
        <Link to="/apps/" className="home-story-link">
          {t('home.exploreAllApps')}
          <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
        </Link>
      </div>
      {children ?? <ProductList />}
    </PageSection>
  );
}
