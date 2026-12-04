import { CoinGlyph } from './icons';
import type { HomiioListing } from './data';

interface HomiioPropertyCardProps {
  listing: HomiioListing;
  className?: string;
}

/**
 * A single rental listing tile. Used both as the centre-stage example card and,
 * cloned many times, as the spokes of the rotating hero wheel.
 *
 * These are real listings, so the tile opens the one it shows. The wheel sets
 * `pointer-events-none` on its own container, which keeps the decorative copies
 * out of the tab order without the card needing to know where it is.
 */
export default function HomiioPropertyCard({ listing, className = '' }: HomiioPropertyCardProps) {
  return (
    <a
      data-sample-content
      href={listing.href}
      target="_blank"
      rel="noopener noreferrer"
      className={`block w-[160px] rounded-2xl bg-card p-2 text-left shadow-[0_10px_30px_-12px_color-mix(in_srgb,var(--foreground)_35%,transparent)] ring-1 ring-foreground/5 transition-shadow hover:shadow-[0_16px_40px_-12px_color-mix(in_srgb,var(--foreground)_45%,transparent)] ${className}`}
    >
      <img
        src={listing.imageUrl}
        alt={listing.title}
        loading="lazy"
        draggable={false}
        className="h-[112px] w-full rounded-xl object-cover"
      />
      <h4 className="mt-2 line-clamp-2 px-1 text-body-xs font-semibold leading-tight text-foreground">
        {listing.title}
      </h4>
      <div className="mt-1 flex items-center gap-1 px-1 pb-1">
        <CoinGlyph className="h-4 w-4 text-foreground" />
        <span className="text-base font-extrabold tracking-tight text-foreground">
          {listing.monthlyAmount.toLocaleString('en-GB')}
        </span>
        <span className="text-label-sm font-semibold text-muted-foreground">/mo</span>
      </div>
    </a>
  );
}
