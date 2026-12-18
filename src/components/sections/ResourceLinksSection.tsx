import type { BloomIconComponent } from '@oxy.so/bloom/icons';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import FaqSection, { FAQ_SURFACE } from './FaqSection';
import { Link } from '../../lib/navigation';

interface ResourceLink {
  href: string;
  label: string;
  external?: boolean;
  icon?: BloomIconComponent;
}

interface ResourceGroup {
  id?: string;
  title: string;
  links: readonly ResourceLink[];
}

export function ResourceLinks({ links }: { links: readonly ResourceLink[] }) {
  return (
    <ul className="divide-y divide-border">
      {links.map(({ href, label, external, icon: Icon }) => (
        <li key={href}>
          <Link
            to={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="group flex items-center gap-4 px-4 py-5 text-lg font-medium leading-label text-primary-text transition-colors hover:bg-background/40 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring md:text-xl"
          >
            {Icon && (
              <span className="shrink-0" aria-hidden>
                <Icon width={24} height={24} fill="currentColor" />
              </span>
            )}
            <span className="min-w-0 grow [overflow-wrap:anywhere]">{label}</span>
            <span
              aria-hidden="true"
              className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1 rtl:scale-x-[-1] rtl:motion-safe:group-hover:-translate-x-1"
            >
              <RiArrowRightLine width={20} height={20} fill="currentColor" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The FAQ layout with direct resource links and a section palette chosen by its caller. */
export default function ResourceLinksSection({
  id,
  title,
  groups,
  className = '',
}: {
  id?: string;
  title: string;
  groups: readonly ResourceGroup[];
  className?: string;
}) {
  return (
    <FaqSection
      id={id}
      title={title}
      className={`${className} flex min-h-[100svh] items-center ${FAQ_SURFACE}`}
      groups={groups.map((group) => ({
        id: group.id,
        title: group.title,
        content: <ResourceLinks links={group.links} />,
      }))}
    />
  );
}
