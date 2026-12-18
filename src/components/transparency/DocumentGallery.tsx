import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import DocumentArt from './DocumentArt';
import { Link } from '../../lib/navigation';
import type { TransparencyHeroProps } from './TransparencyHero';

export default function DocumentGallery({
  documents,
}: {
  documents: TransparencyHeroProps['featuredDocuments'];
}) {
  return (
    <nav className="container pb-20 lg:pb-32" aria-labelledby="featured-documents">
      <h2 id="featured-documents" className="mb-7 text-2xl font-medium tracking-tight sm:text-3xl">
        Featured documents
      </h2>
      <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {documents.map(({ path, title, description }) => (
          <Link
            key={path}
            to={path}
            className="oxy-contour-card oxy-reveal group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <DocumentArt path={path} cover />
            <span className="mt-5 flex items-start justify-between gap-4 text-xl font-medium leading-heading tracking-tight sm:text-2xl">
              {title}
              <span className="mt-1 inline-flex shrink-0 rtl:rotate-180" aria-hidden>
                <RiArrowRightLine width={21} height={21} fill="currentColor" />
              </span>
            </span>
            {description && (
              <span className="mt-2 block max-w-[38ch] text-pretty text-base leading-relaxed text-muted-foreground">
                {description}
              </span>
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}
