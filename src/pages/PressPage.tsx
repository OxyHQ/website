import PageShell from '../components/layout/PageShell';
import PressCard from '../components/press/PressCard';
import PressLogoRow from '../components/press/PressLogoRow';
import { pressArticlesFor } from '../data/press';
import { useTranslation } from '../lib/i18n';

/** `/press/`: what other publications have written, read on their sites. */
export default function PressPage() {
  const { t, locale } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('press.title'),
        description: t('press.description'),
        canonicalPath: '/press',
      }}
      mainClassName="flex-1"
    >
      <div className="container flex flex-col gap-10 pb-24 pt-20 md:pt-16">
        <h1 className="text-heading-responsive-lg text-foreground">{t('press.title')}</h1>
        <PressLogoRow variant="chip" />
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pressArticlesFor(locale).map((article) => (
            <li key={article.url}>
              <PressCard article={article} locale={locale} />
            </li>
          ))}
        </ul>
      </div>
    </PageShell>
  );
}
