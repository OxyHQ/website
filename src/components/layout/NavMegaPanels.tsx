import type { NavDropdownCard } from '../../data/content';
import { Link } from '../../lib/navigation';
import { navText } from '../../data/navCopy';
import { useTranslation } from '../../lib/i18n';
/* ─── Promo card ─── */

/**
 * The panel's large item: a picture over its own copy, sitting on the same grid
 * as the plain items and hovering the same way. There used to be a second shape
 * — one full-bleed image with the words laid over it — which at nav size read
 * as an advert and made the words fight the picture.
 */
export function NavCard({
  card,
  className = '',
  loadImage = true,
}: {
  card: NavDropdownCard;
  className?: string;
  loadImage?: boolean;
}) {
  const { t } = useTranslation();
  const inner = (
    <>
      <span className="block h-40 w-full overflow-hidden rounded-lg bg-surface">
        {loadImage ? (
          <img
            src={card.image}
            alt={card.alt ? navText(card.alt, t) : ''}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : null}
      </span>
      <span className="flex flex-col gap-space-3xs">
        <span className="text-body-md font-medium text-foreground">{navText(card.title, t)}</span>
        <span className="text-body-xs text-muted-foreground transition-colors duration-150 group-hover:text-foreground/80">
          {navText(card.description, t)}
        </span>
      </span>
    </>
  );
  const cardClass = `group flex h-fit flex-col gap-space-sm rounded-2xl p-space-sm outline-offset-2 transition-colors duration-150 hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/10 ${className}`;

  if (card.href.startsWith('/')) {
    return (
      <Link to={card.href} className={cardClass}>
        {inner}
      </Link>
    );
  }
  return (
    <a href={card.href} target="_blank" rel="noopener noreferrer" className={cardClass}>
      {inner}
    </a>
  );
}
