import { Badge } from '@oxy.so/bloom/badge';
import { Meter } from '@oxy.so/bloom/stat-bar';
import { RiBookOpenLine } from '@oxy.so/bloom/icons/RiBookOpenLine';
import { RiTimeLine } from '@oxy.so/bloom/icons/RiTimeLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { Link } from '../../lib/navigation';
import { useTranslation } from '../../lib/i18n';
import type { CourseLevel } from '../../content/academy-courses';
import type { CourseWithLessons } from '../../content/academy-loader';
import type { CourseProgress } from './progressStorage';
import { coursePath, isCourseAvailable, summarizeCourse } from './academyModel';
import { lessonCountLabel } from './academyLabels';

/* ──────────────────────────────────────────────
 * Pieces the index and the course page share: the level badge, the meta row,
 * the labelled progress bar and the catalog card.
 * ──────────────────────────────────────────── */

function LevelBadge({ level }: { level: CourseLevel }) {
  const { t } = useTranslation();
  const label =
    level === 'beginner'
      ? t('academy.levelBeginner')
      : level === 'intermediate'
        ? t('academy.levelIntermediate')
        : t('academy.levelAdvanced');
  return (
    <Badge
      content={label}
      appearance="subtle"
      tone={level === 'beginner' ? 'success' : level === 'intermediate' ? 'info' : 'warning'}
      size="label-small"
    />
  );
}

/** Level, duration and lesson count, on one wrapping line. */
export function CourseMeta({ course }: { course: CourseWithLessons }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted-foreground">
      <LevelBadge level={course.level} />
      {course.duration ? (
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="inline-flex">
            <RiTimeLine width={14} height={14} fill="currentColor" />
          </span>
          {course.duration}
        </span>
      ) : null}
      {course.lessons.length > 0 ? (
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="inline-flex">
            <RiBookOpenLine width={14} height={14} fill="currentColor" />
          </span>
          {lessonCountLabel(t, course.lessons.length)}
        </span>
      ) : null}
    </div>
  );
}

/** A course's bar with its reading beside it: "2 of 3 lessons completed". */
export function CourseProgressBar({
  completed,
  total,
  className = '',
  decorative = false,
}: {
  completed: number;
  total: number;
  className?: string;
  /** Inside a link that already says the progress in words. */
  decorative?: boolean;
}) {
  const { t } = useTranslation();
  const reading = t('academy.courseProgress', { done: completed, total });
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        {decorative ? (
          <Meter
            value={completed}
            max={Math.max(total, 1)}
            height={6}
            transitionMs={0}
            decorative
          />
        ) : (
          <Meter
            value={completed}
            max={Math.max(total, 1)}
            height={6}
            transitionMs={0}
            accessibilityLabel={t('academy.yourProgress')}
            valueText={reading}
          />
        )}
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-hidden="true">
        {completed}/{total}
      </span>
    </div>
  );
}

export function CourseCover({ course }: { course: CourseWithLessons }) {
  if (!course.coverImage) return null;
  return (
    <div className="aspect-[2/1] w-full overflow-hidden rounded-2xl bg-muted">
      <img
        className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
        src={course.coverImage}
        alt=""
        decoding="async"
      />
    </div>
  );
}

export function CourseCredits({ course }: { course: CourseWithLessons }) {
  const { t } = useTranslation();
  if (!course.contributors?.length) return null;
  return (
    <ul className="flex flex-wrap gap-4">
      {course.contributors.map(({ name, portrait }) => (
        <li key={name} className="flex items-center gap-2.5">
          <img
            className="size-9 shrink-0 rounded-full object-cover object-[30%_center]"
            src={portrait}
            alt=""
            loading="lazy"
          />
          <span className="flex flex-col">
            <span className="text-sm font-medium text-foreground">{name}</span>
            <span className="text-xs text-muted-foreground">{t('academy.contributor')}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function CourseCard({
  course,
  progress,
  startHere = false,
}: {
  course: CourseWithLessons;
  progress: CourseProgress | undefined;
  startHere?: boolean;
}) {
  const { t } = useTranslation();
  const available = isCourseAvailable(course);
  const summary = summarizeCourse(course, progress);

  if (!available) {
    return (
      <article className="grid items-center gap-5 border-t border-border/60 pt-8 sm:grid-cols-[35%_1fr] sm:gap-8">
        <CourseCover course={course} />
        <div className="flex flex-col items-start gap-2">
          <Badge
            content={t('academy.comingSoon')}
            appearance="subtle"
            tone="neutral"
            size="label-small"
          />
          <h3 className="text-xl font-semibold tracking-tight">{course.title}</h3>
          <p className="text-pretty leading-relaxed text-muted-foreground">{course.summary}</p>
        </div>
      </article>
    );
  }

  return (
    <Link
      to={coursePath(course.slug)}
      className="group flex h-full flex-col gap-4 rounded-2xl outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <div className="relative">
        <CourseCover course={course} />
        {startHere && (
          <span className="absolute start-4 top-4 rounded-full bg-background px-3 py-1.5 text-xs font-semibold text-primary-text">
            {t('academy.startHere')}
          </span>
        )}
      </div>
      <CourseMeta course={course} />
      <div className="flex flex-col gap-1.5">
        <h3 className="flex items-center justify-between gap-2 text-balance text-xl font-semibold tracking-tight text-foreground group-hover:text-primary-text sm:text-2xl">
          {course.title}
          <span
            aria-hidden
            className="inline-flex shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 rtl:rotate-180"
          >
            <RiArrowRightLine width={20} height={20} fill="currentColor" />
          </span>
        </h3>
        <p className="text-pretty leading-relaxed text-muted-foreground">{course.summary}</p>
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <CourseCredits course={course} />
        {summary.status === 'in-progress' && (
          <>
            <CourseProgressBar completed={summary.completed} total={summary.total} decorative />
            <span className="sr-only">
              {t('academy.courseProgress', { done: summary.completed, total: summary.total })}
            </span>
          </>
        )}
        {summary.status === 'completed' && (
          <span className="text-sm font-medium text-primary-text">
            {t('academy.statusCompleted')}
          </span>
        )}
      </div>
    </Link>
  );
}
