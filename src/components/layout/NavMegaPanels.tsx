import type { NavDropdown, NavDropdownCard, NavDropdownSection } from '../../data/content';
import { Link } from '../../lib/navigation';
import { useLocalizedHref } from '../../lib/useLocalizedHref';
import { navText } from '../../data/navCopy';
import { useTranslation } from '../../lib/i18n';
import NavDropdownItem from '../ui/NavDropdownItem';

/* ─── Promo card ─── */

/**
 * The panel's large item: a picture over its own copy, sitting on the same grid
 * as the plain items and hovering the same way. There used to be a second shape
 * — one full-bleed image with the words laid over it — which at nav size read
 * as an advert and made the words fight the picture.
 */
export function NavCard({
  card,
  loadImage = true,
}: {
  card: NavDropdownCard;
  loadImage?: boolean;
}) {
  const { t } = useTranslation();
  const localizedHref = useLocalizedHref();
  const inner = (
    <>
      <span className="block aspect-[3/2] max-h-48 w-full overflow-hidden rounded-lg bg-surface">
        {loadImage ? (
          <img
            src={card.image}
            alt={card.alt ? navText(card.alt, t) : ''}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
          />
        ) : null}
      </span>
      <span className="flex flex-col gap-space-3xs">
        <span className="text-sm font-medium text-foreground">{navText(card.title, t)}</span>
        <span className="text-xs leading-body text-muted-foreground transition-colors duration-150 group-hover:text-foreground/80">
          {navText(card.description, t)}
        </span>
      </span>
    </>
  );
  const cardClass =
    'group flex min-w-0 h-fit flex-col gap-2 rounded-2xl p-2 outline-offset-2 transition-colors duration-150 hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/10';

  if (card.href.startsWith('/')) {
    return (
      <Link to={card.href} className={cardClass}>
        {inner}
      </Link>
    );
  }
  return (
    <a
      href={localizedHref(card.href)}
      target="_blank"
      rel="noopener noreferrer"
      className={cardClass}
    >
      {inner}
    </a>
  );
}

/** Keep each list together, including new categories from the product catalogue. */
function sectionColumns({ sections, sectionColumns: layout }: NavDropdown) {
  if (!layout?.length) return sections.map((section) => [section]);
  const pending = new Map(sections.map((section) => [section.heading, section]));
  const columns = layout.map((headings) =>
    headings.flatMap((heading) => {
      const section = pending.get(heading);
      if (!section) return [];
      pending.delete(heading);
      return [section];
    }),
  );
  const weight = (column: NavDropdownSection[]) =>
    column.reduce((total, entry) => total + entry.items.length + 1, 0);
  for (const section of pending.values()) {
    const shortest = columns.reduce((a, b) => (weight(a) <= weight(b) ? a : b));
    shortest.push(section);
  }
  return columns.filter((column) => column.length > 0);
}

const headingClass =
  'px-2 text-label-sm font-semibold uppercase tracking-wider text-muted-foreground';
const sideLinkClass =
  'flex min-h-9 items-start rounded-xl px-2 py-2 text-sm text-foreground wrap-anywhere outline-offset-2 transition-colors duration-150 hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring';

export function DropdownContent({
  dropdown,
  loadImages = true,
}: {
  dropdown: NavDropdown;
  loadImages?: boolean;
}) {
  const { t } = useTranslation();
  const localizedHref = useLocalizedHref();
  const { featureGrid, sidePanel } = dropdown;
  const cards = [
    ...(featureGrid?.cards ?? []),
    ...(dropdown.cards ?? []),
    ...(dropdown.card ? [dropdown.card] : []),
  ];
  return (
    <div
      className={`grid w-full grid-rows-[min-content_1fr] gap-x-3 gap-y-2 pt-6 pb-8 wrap-anywhere xl:gap-x-5 ${sidePanel ? 'grid-cols-5' : 'grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]'}`}
    >
      {/* A shared first row accommodates wrapped headings in any language. */}
      {sectionColumns(dropdown).map(([first, ...rest]) => (
        <div key={first.heading} className="row-span-2 grid min-w-0 grid-rows-subgrid">
          <p className={headingClass}>{navText(first.heading, t)}</p>
          <div className="flex min-w-0 flex-col gap-5">
            {[first, ...rest].map((section) => (
              <div key={section.heading} className="grid min-w-0 gap-2">
                {section !== first && <p className={headingClass}>{navText(section.heading, t)}</p>}
                <ul className="grid min-w-0 gap-1">
                  {section.items.map((item) => (
                    <li key={item.href} className="min-w-0">
                      <NavDropdownItem item={item} loadImage={loadImages} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}
      {featureGrid && (
        <ul className="col-span-2 row-span-2 grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 self-start xl:gap-x-5">
          {featureGrid.features.map((item) => (
            <li key={item.href} className="min-w-0">
              <NavDropdownItem item={item} loadImage={loadImages} />
            </li>
          ))}
        </ul>
      )}
      {cards.length > 0 && (
        <div
          className={`row-span-2 grid min-w-0 gap-3 self-start xl:gap-x-5 ${featureGrid ? 'col-span-2 grid-cols-2' : ''}`}
        >
          {cards.map((card) => (
            <NavCard key={card.href} card={card} loadImage={loadImages} />
          ))}
        </div>
      )}
      {sidePanel && (
        <div className="col-start-5 row-span-2 grid min-w-0 grid-rows-subgrid">
          <p className={`${headingClass} ${featureGrid ? 'pt-2' : ''}`}>
            {sidePanel.heading && navText(sidePanel.heading, t)}
          </p>
          <ul className="min-w-0">
            {sidePanel.links.map((link) => (
              <li key={link.href}>
                {link.href.startsWith('/') ? (
                  <Link to={link.href} className={sideLinkClass}>
                    {navText(link.label, t)}
                  </Link>
                ) : (
                  <a href={localizedHref(link.href)} className={sideLinkClass}>
                    {navText(link.label, t)}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
