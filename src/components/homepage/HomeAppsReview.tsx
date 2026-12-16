import { useEffect, useId, useState } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useLocation } from 'react-router-dom';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { useTranslation } from '../../lib/i18n';
import { Link, useNavigate } from '../../lib/navigation';
import { AppRail } from '../apps/AppRail';
import HomeApps, { ProductIcon, ProductList } from './HomeApps';
import { homeProducts, type HomeProduct } from './homeProducts';
import './HomeAppsReview.css';

function ProductImage({ product }: { product: HomeProduct }) {
  return (
    <div className="home-product-art" aria-hidden>
      {'photo' in product ? (
        <>
          <img className="home-product-backdrop" alt="" loading="lazy" src={product.photo} />
          <img className="home-product-shot" alt="" loading="lazy" src={product.photo} />
        </>
      ) : (
        <div className="home-product-mark">
          <ProductIcon product={product} />
        </div>
      )}
    </div>
  );
}

function ProductStage() {
  const { t } = useTranslation();
  const [product, select] = useState<HomeProduct>(homeProducts[0]);
  const id = useId();
  return (
    <>
      <div id={id} aria-live="polite" aria-atomic="true">
        <Link to={product.href} className={`home-product-stage dark ${product.theme}`}>
          <ProductImage key={product.id} product={product} />
          <div className="home-product-copy" key={product.name}>
            <h3>
              <bdi>{product.name}</bdi>
            </h3>
            <p>{t(`home.appCaptions.${product.id}`)}</p>
            <span>
              {t('common.learnMore')}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </span>
          </div>
        </Link>
      </div>
      <div className="home-product-picker">
        {homeProducts.map((item) => (
          <button
            type="button"
            key={item.id}
            aria-label={item.name}
            aria-pressed={item === product}
            aria-controls={id}
            title={item.name}
            onClick={() => select(item)}
          >
            <ProductIcon product={item} />
          </button>
        ))}
      </div>
    </>
  );
}

function ProductCards() {
  const { t } = useTranslation();
  return (
    <AppRail
      title={t('home.appsFeaturesTitle')}
      labelledBy="home-apps-title"
      className="home-product-cards"
    >
      {homeProducts.map((app) => (
        <li key={app.id}>
          <Link to={app.href} className={`home-product-card dark ${app.theme}`}>
            <ProductImage product={app} />
            <div className="home-card-heading">
              <h3>
                <bdi>{app.name}</bdi>
              </h3>
              <RiArrowRightUpLine width={24} height={24} fill="currentColor" aria-hidden />
            </div>
            <p>{t(`home.appCaptions.${app.id}`)}</p>
          </Link>
        </li>
      ))}
    </AppRail>
  );
}

function featuredPhoto(app: HomeProduct, index: number) {
  if (index >= 2 || !('photo' in app)) return null;
  return (
    <span className="home-product-photo">
      <img src={app.photo} width={1448} height={1086} loading="lazy" decoding="async" alt="" />
    </span>
  );
}

const options = [
  ['focus', 'A · Foco'],
  ['cards', 'B · Tarjetas'],
  ['list', 'C · Lista'],
  ['mix', 'D · Mixta'],
] as const;

/** Loaded by the local Vite server only. Keep each design shareable. */
export default function HomeAppsReview() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const current = options.find(([id]) => id === params.get('apps'))?.[0] ?? 'list';

  useEffect(() => {
    if (hash !== '#home-apps') return;
    const frame = requestAnimationFrame(() => {
      document.getElementById('home-apps')?.scrollIntoView({ behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  const controls = (
    <fieldset className="home-apps-review" lang="es" dir="ltr">
      <legend className="sr-only">Comparar diseños de Apps en local</legend>
      {options.map(([value, label]) => (
        <label key={value}>
          <input
            type="radio"
            name="apps-layout"
            checked={current === value}
            onChange={() => {
              const next = new URLSearchParams(search);
              next.set('apps', value);
              navigate({ pathname, search: next.toString(), hash }, { replace: true });
            }}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );

  return (
    <HomeApps controls={controls}>
      {current === 'focus' ? (
        <ProductStage />
      ) : current === 'cards' ? (
        <ProductCards />
      ) : (
        <ProductList renderPreview={current === 'mix' ? featuredPhoto : undefined} />
      )}
    </HomeApps>
  );
}
