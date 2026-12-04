import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import PressLogoRow from './PressLogoRow';

/** The home page's "Featured in" row, under the hero. */
export default function PressStrip() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="press-strip-heading" className="bg-background">
      <div className="container flex flex-col items-center gap-4 py-10">
        <h2
          id="press-strip-heading"
          className="font-mono text-label-sm uppercase text-muted-foreground"
        >
          {t('press.featuredIn')}
        </h2>
        <PressLogoRow variant="muted" className="justify-center" />
        <Link
          to="/press"
          className="text-body-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
        >
          {t('press.allCoverage')}
        </Link>
      </div>
    </section>
  );
}
