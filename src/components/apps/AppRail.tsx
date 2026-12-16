import { Children, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { RiArrowLeftSLine } from '@oxy.so/bloom/icons/RiArrowLeftSLine';
import { RiArrowRightSLine } from '@oxy.so/bloom/icons/RiArrowRightSLine';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import AppCard from './AppCard';
import type { ProductRecord } from '../../api/hooks';

interface AppRailProps {
  title: string;
  children: ReactNode;
  className?: string;
  more?: string;
  /** Use an existing heading and put the controls below the track. */
  labelledBy?: string;
}

/** Native snap scrolling works with touch, trackpads, keyboard focus and RTL. */
export function AppRail({ title, children, className = '', more, labelledBy }: AppRailProps) {
  const ref = useRef<HTMLUListElement>(null);
  const [start, setStart] = useState(true);
  const [end, setEnd] = useState(true);
  const id = useId();
  const { t } = useTranslation();

  const count = Children.count(children);
  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const update = () => {
      const position = Math.abs(track.scrollLeft);
      setStart(position < 2);
      setEnd(position >= track.scrollWidth - track.clientWidth - 2);
    };
    const observer = new ResizeObserver(update);
    observer.observe(track);
    if (count && track.firstElementChild) observer.observe(track.firstElementChild);
    track.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener('scroll', update);
    };
  }, [count]);

  function move(direction: number) {
    const track = ref.current;
    if (!track || track.children.length < 2) return;
    const [first, second] = track.children;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    track.scrollBy({ left: direction * step });
  }

  const control =
    'grid size-10 place-items-center rounded-full text-primary-text hover:bg-surface disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-ring rtl:rotate-180';

  return (
    <section
      aria-labelledby={labelledBy ?? id}
      className={labelledBy ? 'flex flex-col' : undefined}
    >
      <div
        className={
          labelledBy
            ? 'order-last mt-4 flex justify-end'
            : 'mb-3 flex min-h-10 items-center justify-between gap-2'
        }
      >
        {!labelledBy && (
          <h2 id={id} className="text-xl font-bold tracking-tight sm:text-2xl">
            {title}
          </h2>
        )}
        <div className="flex shrink-0 items-center">
          {more && (
            <Link
              to={more}
              className="me-1 text-sm font-semibold text-primary-text hover:underline"
            >
              {t('common.seeAll')}
            </Link>
          )}
          {!(start && end) && (
            <>
              <button
                type="button"
                className={control}
                aria-label={`${t('common.previous')} · ${title}`}
                disabled={start}
                onClick={() => move(-1)}
              >
                <RiArrowLeftSLine width={24} height={24} fill="currentColor" aria-hidden />
              </button>
              <button
                type="button"
                className={control}
                aria-label={`${t('common.next')} · ${title}`}
                disabled={end}
                onClick={() => move(1)}
              >
                <RiArrowRightSLine width={24} height={24} fill="currentColor" aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
      <ul
        ref={ref}
        className={`grid auto-cols-[92%] grid-flow-col snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-1 motion-safe:scroll-smooth [scrollbar-width:none] [&>li]:min-w-0 [&>li]:snap-start ${className}`}
      >
        {children}
      </ul>
    </section>
  );
}

export function AppShelf({
  title,
  products,
  more,
}: {
  title: string;
  products: ProductRecord[];
  more?: string;
}) {
  if (!products.length) return null;
  const rows = Math.min(3, Math.ceil(products.length / 3));
  return (
    <AppRail
      title={title}
      more={more}
      className="sm:auto-cols-[calc((100%-1.25rem)/2)] lg:auto-cols-[calc((100%-2.5rem)/3)]"
    >
      {Array.from({ length: Math.ceil(products.length / rows) }, (_, i) =>
        products.slice(i * rows, (i + 1) * rows),
      ).map((column) => (
        <li key={column[0].productId} className="divide-y divide-border/60">
          {column.map((item) => (
            <AppCard key={item.productId} product={item} />
          ))}
        </li>
      ))}
    </AppRail>
  );
}
