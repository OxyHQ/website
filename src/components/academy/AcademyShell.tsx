import { useMemo, useState, type ReactNode } from 'react';
import { GuideBar, GuideSidebar } from '../docs/GuideLayout';
import { Link } from '../../lib/navigation';
import { academyPath, coursePath } from './academyModel';
import { Button } from '@oxy.so/bloom/button';
import { Dialog } from '@oxy.so/bloom/dialog';
import { RiMenuLine } from '@oxy.so/bloom/icons/RiMenuLine';
import PageShell from '../layout/PageShell';
import type { SEOProps } from '../SEO';
import { useCurrentLocale, useTranslation } from '../../lib/i18n';
import { useSiteHeaderBottom } from '../../hooks/useSiteHeaderBottom';
import { loadCourses } from '../../content/academy-loader';
import { useAcademyAllProgress } from './useAcademyProgress';
import { AcademyRail } from './AcademyRail';

interface AcademyShellProps {
  seo: SEOProps;
  activeCourse?: string;
  activeLesson?: string;
  /** Controlled search, for the index — where the rail's search filters the catalog too. */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** What the compact bar says beside the course-menu button below lg. */
  context?: ReactNode;
  /** Right-hand column on xl+, pinned like the rail. */
  aside?: ReactNode;
  children: ReactNode;
}

export default function AcademyShell({
  seo,
  activeCourse,
  activeLesson,
  query: controlledQuery,
  onQueryChange,
  context,
  aside,
  children,
}: AcademyShellProps) {
  const { t } = useTranslation();
  const locale = useCurrentLocale();
  const courses = useMemo(() => loadCourses(locale), [locale]);
  const { data: progress } = useAcademyAllProgress();
  const [ownQuery, setOwnQuery] = useState('');
  const query = controlledQuery ?? ownQuery;
  const setQuery = onQueryChange ?? setOwnQuery;
  const [menuOpen, setMenuOpen] = useState(false);
  const headerBottom = useSiteHeaderBottom();
  const course = courses.find((entry) => entry.slug === activeCourse);

  const railProps = {
    courses,
    progress,
    query,
    onQueryChange: setQuery,
    activeCourse,
    activeLesson,
  };

  return (
    <PageShell
      seo={seo}
      className="docs-theme bg-background text-foreground"
      mainClassName="flex-1 bg-[color-mix(in_srgb,var(--primary)_5%,var(--background))]"
    >
      <GuideBar>
        <div className="flex min-w-0 flex-1 items-center gap-3 lg:hidden">
          <Button
            appearance="plain"
            tone="neutral"
            leadingIcon={RiMenuLine}
            onPress={() => setMenuOpen(true)}
            accessibilityLabel={t('academy.openMenuLabel')}
          >
            {t('academy.openMenu')}
          </Button>
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{context}</span>
        </div>
        <nav
          aria-label={t('navbar.resources')}
          className="hidden h-full shrink-0 items-stretch gap-6 text-sm lg:flex"
        >
          <Link
            to={academyPath}
            aria-current={!activeCourse ? 'page' : undefined}
            className="flex items-center border-b-2 border-primary font-medium text-foreground"
          >
            {t('academy.courses')}
          </Link>
          <Link
            to="/developers/docs/"
            className="flex items-center text-muted-foreground hover:text-foreground"
          >
            {t('academy.developerDocs')}
          </Link>
          <Link
            to="/help/"
            className="flex items-center text-muted-foreground hover:text-foreground"
          >
            {t('help.seoTitle')}
          </Link>
        </nav>
      </GuideBar>
      <div className="flex w-full">
        <GuideSidebar label={t('academy.navLabel')}>
          <AcademyRail {...railProps} />
        </GuideSidebar>
        <div className="min-w-0 flex-1 px-5 py-8 sm:px-10 sm:py-12">
          <div className="mx-auto flex max-w-[72rem] gap-12">
            <div className="min-w-0 flex-1">
              {course && (
                <nav
                  aria-label={t('academy.title')}
                  className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
                >
                  <Link to={academyPath} className="hover:text-primary-text hover:underline">
                    {t('academy.title')}
                  </Link>
                  <span aria-hidden>/</span>
                  {activeLesson ? (
                    <Link
                      to={coursePath(course.slug)}
                      className="hover:text-primary-text hover:underline"
                    >
                      {course.title}
                    </Link>
                  ) : (
                    <span aria-current="page">{course.title}</span>
                  )}
                </nav>
              )}
              {children}
            </div>
            {aside && (
              <aside
                className="sticky hidden w-[13rem] shrink-0 self-start overflow-y-auto xl:block"
                style={{
                  top: headerBottom + 80,
                  maxHeight: `calc(100dvh - ${headerBottom + 104}px)`,
                }}
              >
                {aside}
              </aside>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        placement="left"
        width={320}
        label={t('academy.navLabel')}
      >
        <AcademyRail
          {...railProps}
          onNavigate={() => setMenuOpen(false)}
          onClose={() => setMenuOpen(false)}
        />
      </Dialog>
    </PageShell>
  );
}
