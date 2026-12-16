import { useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { localeFromPath } from '../../lib/i18n/locale-preference';
import { Link } from '../../lib/navigation';
import { GuideBar } from './GuideLayout';

interface DocsTab {
  label: string;
  to: string;
  /** A section can own multiple packages. */
  isActive: (pathname: string) => boolean;
}

const tabs: DocsTab[] = [
  {
    label: 'Overview',
    to: '/developers/docs',
    isActive: (pathname) => pathname === '/developers/docs',
  },
  {
    label: 'App SDK',
    to: '/developers/docs/services',
    isActive: (pathname) =>
      pathname.startsWith('/developers/docs/services') ||
      pathname.startsWith('/developers/docs/core') ||
      pathname.startsWith('/developers/docs/auth-sdk'),
  },
  {
    label: 'Bloom',
    to: '/developers/docs/bloom/components/',
    isActive: (pathname) => pathname.startsWith('/developers/docs/bloom'),
  },
  {
    label: 'REST API',
    to: '/developers/docs/api',
    isActive: (pathname) => pathname.startsWith('/developers/docs/api'),
  },
  {
    label: 'MCP',
    to: '/developers/docs/mcp',
    isActive: (pathname) => pathname.startsWith('/developers/docs/mcp'),
  },
];

export default function DocsSubNav({ overview = false }: { overview?: boolean }) {
  const { pathname } = useLocation();
  const locale = localeFromPath(pathname);
  const prefix = locale ? `/${locale}` : '';
  const path = pathname.slice(prefix.length).replace(/\/+$/, '');
  const active = tabs.find((tab) => tab.isActive(path));
  const bar = useRef<HTMLElement>(null);

  // On narrow screens keep the selected section visible without scrolling the page.
  useEffect(() => {
    if (!active) return;
    const row = bar.current;
    const current = row?.querySelector('[aria-current]');
    if (!row || !current) return;
    const bounds = row.getBoundingClientRect();
    const tab = current.getBoundingClientRect();
    if (tab.left < bounds.left || tab.right > bounds.right) {
      row.scrollBy({
        left: tab.left - bounds.left + (tab.width - bounds.width) / 2,
        behavior: 'instant',
      });
    }
  }, [active]);

  return (
    <GuideBar overview={overview}>
      <nav
        ref={bar}
        aria-label="Documentation sections"
        className="flex h-full min-w-0 gap-x-6 overflow-x-auto text-sm"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            to={prefix + tab.to}
            aria-current={
              tab === active
                ? path === tab.to.replace(/\/+$/, '')
                  ? 'page'
                  : 'location'
                : undefined
            }
            className="relative flex shrink-0 items-center font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&[aria-current]]:text-foreground"
          >
            {tab.label}
            {tab === active && (
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
            )}
          </Link>
        ))}
      </nav>
    </GuideBar>
  );
}
