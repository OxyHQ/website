import type { ReactNode } from 'react';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import DocumentGallery from './DocumentGallery';
import Button from '../ui/Button';
import { Link } from '../../lib/navigation';
import { markBrand } from '../../lib/trademark';

export interface TransparencyHeroProps {
  titleLines: readonly [string, string];
  introduction: string;
  featuredDocuments: readonly { path: string; title: string; description?: string }[];
  actionLabel: string;
  gallery?: boolean;
  headerArt?: ReactNode;
}

export default function TransparencyHero({
  titleLines,
  introduction,
  featuredDocuments,
  actionLabel,
  gallery,
  headerArt,
}: TransparencyHeroProps) {
  const [firstLine, secondLine, lead] = markBrand(
    'Oxy',
    titleLines[0],
    titleLines[1],
    introduction,
  );
  return (
    <section
      aria-labelledby="transparency-title"
      className={`${gallery ? 'bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))]' : 'bg-background'} pt-[calc(var(--site-header-height)+var(--bloom-connection-notice-height,0px))] text-foreground [body:has(.site-banner)_&]:pt-[calc(var(--site-header-height)+var(--site-header-banner-visible-height)+var(--bloom-connection-notice-height,0px))]`}
    >
      <div
        className={
          gallery
            ? 'container grid gap-10 py-12 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-x-(--layout-column-gap) lg:py-28'
            : 'container flex flex-col items-center gap-12 pt-8 pb-16 md:pt-12 md:pb-24'
        }
      >
        <div className={gallery ? 'contents' : 'flex flex-col items-center text-center'}>
          <h1 id="transparency-title" className="text-page font-medium tracking-[-0.045em]">
            {firstLine} <span className={gallery ? 'block' : undefined}>{secondLine}</span>
          </h1>
          {headerArt}
          <div>
            <p className="mt-6 max-w-[29rem] text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">
              {lead}
            </p>
            <div className="mt-8">
              <Button href="#documents" responsive className="!min-h-12 !px-6 !text-base shadow-sm">
                {actionLabel}
                <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
        {!gallery && (
          <nav
            aria-label="Featured documents"
            className="w-full max-w-[46rem] divide-y divide-border border-y border-border"
          >
            {featuredDocuments.map(({ path, title, description }) => (
              <Link
                key={path}
                to={path}
                className="group flex items-center justify-between gap-6 py-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:py-6"
              >
                <span className="min-w-0">
                  <span className="block text-xl font-medium tracking-tight text-primary-text group-hover:underline group-hover:underline-offset-4 sm:text-2xl">
                    {title}
                  </span>
                  {description && (
                    <span className="mt-1 block text-pretty text-base leading-relaxed text-muted-foreground">
                      {description}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden
                  className="shrink-0 text-primary-text motion-safe:transition-transform motion-safe:group-hover:translate-x-1 rtl:rotate-180"
                >
                  <RiArrowRightLine width={22} height={22} fill="currentColor" />
                </span>
              </Link>
            ))}
          </nav>
        )}
      </div>
      {gallery && <DocumentGallery documents={featuredDocuments} />}
    </section>
  );
}
