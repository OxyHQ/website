import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import PressLogoRow from './PressLogoRow';

export default function PressStrip() {
  const { t } = useTranslation();
  return (
    <div className="home-press">
      <div className="flex flex-wrap items-center gap-x-3">
        <h3 className="text-body-md font-medium">{t('press.featuredIn')}</h3>
        <PressLogoRow variant="muted" className="[&_img]:size-12" />
      </div>
      <Link
        to="/press/"
        className="inline-flex min-h-11 items-center text-body-md text-muted-foreground underline-offset-4 hover:underline"
      >
        {t('press.allCoverage')}
      </Link>
    </div>
  );
}
