import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { pressOutletsFor } from '../../data/press';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';

/** Coverage also appears in the prerender, before any newsroom posts arrive. */
export default function PressStrip() {
  const { t, locale } = useTranslation();
  return (
    <div className="home-press">
      {pressOutletsFor(locale).map((article) => (
        <a
          key={article.outlet}
          href={article.url}
          hrefLang={article.locale}
          target="_blank"
          rel="noopener noreferrer"
          className="home-update"
        >
          <img
            src={article.logo}
            alt=""
            className="home-press-logo dark:brightness-0 dark:invert"
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
          <div>
            <p className="text-body-sm text-muted-foreground">
              <bdi>{article.outlet}</bdi>
            </p>
            <h3 lang={article.locale} dir="auto">
              {article.headline}
            </h3>
          </div>
        </a>
      ))}
      <Link to="/press/" className="home-story-link">
        {t('press.allCoverage')}
        <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
      </Link>
    </div>
  );
}
