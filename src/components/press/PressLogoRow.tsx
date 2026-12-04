import { pressOutletsFor } from '../../data/press';
import { useCurrentLocale } from '../../lib/i18n';

/*
 * One logo per outlet, each linking to that outlet's article. `muted` is the
 * "Featured in" treatment: one quiet ink on the page itself, inverted in dark
 * mode. `chip` keeps the mark's own colours on a surface that is light in both
 * modes, because outlet marks are drawn for light backgrounds.
 */
const VARIANTS = {
  muted: {
    link: 'p-2',
    // Below the home hero, so it must not compete with the hero's own picture.
    loading: 'lazy',
    logo: 'opacity-60 grayscale transition-[filter,opacity] duration-200 group-hover:opacity-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:grayscale-0 dark:brightness-0 dark:invert',
  },
  chip: {
    link: 'border border-border bg-card p-3 dark:bg-foreground',
    logo: '',
    loading: 'eager',
  },
} as const;

export default function PressLogoRow({
  variant,
  className = '',
}: {
  variant: keyof typeof VARIANTS;
  className?: string;
}) {
  const outlets = pressOutletsFor(useCurrentLocale());
  const styles = VARIANTS[variant];
  return (
    <ul className={`flex flex-wrap items-center gap-x-8 gap-y-4 ${className}`}>
      {outlets.map((article) => (
        <li key={article.outlet}>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            hrefLang={article.locale}
            className={`group flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${styles.link}`}
          >
            <img
              src={article.logo}
              alt={article.outlet}
              width={80}
              height={80}
              decoding="async"
              loading={styles.loading}
              className={`size-20 object-contain ${styles.logo}`}
            />
          </a>
        </li>
      ))}
    </ul>
  );
}
