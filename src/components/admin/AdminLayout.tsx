import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useNavigate } from '../../lib/navigation';
import { useAuth, useOxy } from '@oxy.so/services/ui/client';
import { AppShell } from '@oxy.so/bloom/app-shell';
import { PageHeader } from '@oxy.so/bloom/page-header';
import { Screen, ScreenScrollView } from '@oxy.so/bloom/screen';
import type { SidebarNavItem, SidebarProps } from '@oxy.so/bloom/sidebar';
import { RiSettings4Line } from '@oxy.so/bloom/icons/RiSettings4Line';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiSparklingLine } from '@oxy.so/bloom/icons/RiSparklingLine';
import { RiFileTextLine } from '@oxy.so/bloom/icons/RiFileTextLine';
import { RiShoppingBag3Line } from '@oxy.so/bloom/icons/RiShoppingBag3Line';
import { RiAlarmWarningLine } from '@oxy.so/bloom/icons/RiAlarmWarningLine';
import { RiFolder6Line } from '@oxy.so/bloom/icons/RiFolder6Line';
import { RiNewspaperLine } from '@oxy.so/bloom/icons/RiNewspaperLine';
import { RiSchoolLine } from '@oxy.so/bloom/icons/RiSchoolLine';
import { RiBookOpenLine } from '@oxy.so/bloom/icons/RiBookOpenLine';
import { RiCustomerService2Line } from '@oxy.so/bloom/icons/RiCustomerService2Line';
import { RiPriceTag3Line } from '@oxy.so/bloom/icons/RiPriceTag3Line';
import { RiDoubleQuotesL } from '@oxy.so/bloom/icons/RiDoubleQuotesL';
import { RiHistoryLine } from '@oxy.so/bloom/icons/RiHistoryLine';
import { RiTeamLine } from '@oxy.so/bloom/icons/RiTeamLine';
import { RiImageLine } from '@oxy.so/bloom/icons/RiImageLine';
import { RiTranslate2 } from '@oxy.so/bloom/icons/RiTranslate2';
import { RiGitMergeLine } from '@oxy.so/bloom/icons/RiGitMergeLine';
import { RiArchiveLine } from '@oxy.so/bloom/icons/RiArchiveLine';
import { RiChat3Line } from '@oxy.so/bloom/icons/RiChat3Line';
import { RiLightbulbLine } from '@oxy.so/bloom/icons/RiLightbulbLine';
import { RiMedalLine } from '@oxy.so/bloom/icons/RiMedalLine';
import { RiUserAddLine } from '@oxy.so/bloom/icons/RiUserAddLine';
import { RiInbox2Line } from '@oxy.so/bloom/icons/RiInbox2Line';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';

interface AdminSection {
  id: string;
  label: string;
  icon: SidebarNavItem['icon'];
}

/**
 * `secondaryItems` reads as a visually distinct, pinned-to-bottom group —
 * the closest the sidebar's flat `items` list gets to the old panel's
 * "Developer" / "Community" headings, so the lower-traffic sections go there.
 */
const PRIMARY_SECTIONS: AdminSection[] = [
  { id: 'settings', label: 'Site Settings', icon: RiSettings4Line },
  { id: 'seo', label: 'SEO', icon: RiSearchLine },
  { id: 'hero', label: 'Hero', icon: RiSparklingLine },
  { id: 'pages', label: 'Pages', icon: RiFileTextLine },
  { id: 'products', label: 'Products', icon: RiShoppingBag3Line },
  { id: 'incidents', label: 'Incidents', icon: RiAlarmWarningLine },
  { id: 'categories', label: 'Categories', icon: RiFolder6Line },
  { id: 'newsroom', label: 'Newsroom', icon: RiNewspaperLine },
  { id: 'courses', label: 'Courses', icon: RiSchoolLine },
  { id: 'resources', label: 'Resources', icon: RiBookOpenLine },
  { id: 'help', label: 'Help Center', icon: RiCustomerService2Line },
  { id: 'pricing', label: 'Pricing', icon: RiPriceTag3Line },
  { id: 'testimonials', label: 'Testimonials', icon: RiDoubleQuotesL },
  { id: 'changelog', label: 'Changelog', icon: RiHistoryLine },
  { id: 'team', label: 'Team', icon: RiTeamLine },
  { id: 'media', label: 'Media', icon: RiImageLine },
  { id: 'locales', label: 'Locales', icon: RiTranslate2 },
];

/** Gated by Gemies, not by this site's key: see `support/SupportAdmin.tsx`. */
const SUPPORT_SECTION: AdminSection = { id: 'support', label: 'Support', icon: RiInbox2Line };

const SECONDARY_SECTIONS: AdminSection[] = [
  { id: 'repos', label: 'Repositories', icon: RiGitMergeLine },
  { id: 'backup', label: 'Backup', icon: RiArchiveLine },
  { id: 'comments', label: 'Comments', icon: RiChat3Line },
  { id: 'features', label: 'Feature Board', icon: RiLightbulbLine },
  { id: 'badges', label: 'Badges', icon: RiMedalLine },
  { id: 'referrals', label: 'Referrals', icon: RiUserAddLine },
];

const ALL_SECTIONS = [...PRIMARY_SECTIONS, ...SECONDARY_SECTIONS];

interface AdminLayoutProps {
  /** What the page shows; the site's own sections are routes and leave it out. */
  children?: ReactNode;
  /** For somebody who answers customers but does not administer the site. */
  supportOnly?: boolean;
  /** The support section's name in its own language; the other sections are in English. */
  supportLabel?: string;
}

function toNavItems(list: AdminSection[]): SidebarNavItem[] {
  return list.map((section) => ({
    key: section.id,
    label: section.label,
    icon: section.icon,
    href: `/admin/${section.id}`,
  }));
}

const PRIMARY_ITEMS = toNavItems(PRIMARY_SECTIONS);
const BACK_TO_SITE: SidebarNavItem = {
  key: 'back-to-site',
  label: 'Back to site',
  icon: RiArrowLeftLine,
  href: '/',
};
const SECONDARY_ITEMS: SidebarNavItem[] = [...toNavItems(SECONDARY_SECTIONS), BACK_TO_SITE];

/**
 * From this window width up the sidebar sits beside the page; below it, it is a
 * drawer. The same breakpoint as Nilo's shell (`SIDEBAR_IN_FLOW_FROM`), so the
 * two Oxy workspaces change shape at the same width.
 */
const SIDEBAR_IN_FLOW_FROM = 768;

const COLLAPSED_STORAGE_KEY = 'oxy:admin:sidebar-collapsed';

/** A remembered convenience only: storage can be blocked, and the admin works without it. */
function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
  } catch {
    // Not remembered; the state still holds for this visit.
  }
}

/**
 * The reading measure of an admin page, inside the body's own inset. Forms and
 * lists here are editing surfaces, so the column stays narrower than the window
 * on a wide screen instead of stretching every field across it.
 */
const CONTENT_MAX_WIDTH_CLASS = 'mx-auto w-full max-w-[56rem]';

export default function AdminLayout({
  children,
  supportOnly = false,
  supportLabel = SUPPORT_SECTION.label,
}: AdminLayoutProps = {}) {
  const { user } = useAuth();
  const { openAccountDialog } = useOxy();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // /admin is never prerendered, so the first render can read the remembered
  // choice directly.
  const [collapsed, setCollapsedState] = useState(() =>
    typeof window === 'undefined' ? false : readCollapsed(),
  );
  const setCollapsed = useCallback((next: boolean) => {
    setCollapsedState(next);
    writeCollapsed(next);
  }, []);

  const activeSectionId = pathname.split('/admin/')[1]?.split('/')[0] ?? 'settings';
  const support = useMemo(() => ({ ...SUPPORT_SECTION, label: supportLabel }), [supportLabel]);
  const supportItems = useMemo(() => toNavItems([support]), [support]);
  const activeSection = [...ALL_SECTIONS, support].find(
    (section) => section.id === activeSectionId,
  );

  const sidebar = useMemo<Omit<SidebarProps, 'mobile' | 'onClose'>>(
    () => ({
      variant: 'panel',
      surface: 'docked',
      size: 'sm',
      showSearch: false,
      showThemeToggle: false,
      collapsed,
      onCollapsedChange: setCollapsed,
      accessibilityLabel: 'Admin navigation',
      collapseLabel: 'Collapse sidebar',
      expandLabel: 'Expand sidebar',
      items: supportOnly ? supportItems : [...PRIMARY_ITEMS, ...supportItems],
      secondaryItems: supportOnly ? [BACK_TO_SITE] : SECONDARY_ITEMS,
      selected: activeSectionId,
      onNavigate: (item) => {
        if (!item.href) return;
        // On a phone the sidebar is a drawer: choosing where to go puts it away.
        setDrawerOpen(false);
        navigate(item.href);
      },
      account: {
        name: user?.username ? `@${user.username}` : 'Admin',
        avatar: { source: user?.avatar ?? undefined, color: 'neutral' },
        onManage: () => openAccountDialog(),
      },
      logo: {
        wordmark: 'Oxy Admin',
        href: '/admin/settings',
        accessibilityLabel: 'Oxy Admin home',
      },
    }),
    [
      activeSectionId,
      collapsed,
      navigate,
      openAccountDialog,
      setCollapsed,
      supportItems,
      supportOnly,
      user?.avatar,
      user?.username,
    ],
  );

  return (
    <AppShell
      layout="workspace"
      presentation="continuous"
      panels
      safeArea
      navFrom={SIDEBAR_IN_FLOW_FROM}
      drawerSwipe
      drawerOpen={drawerOpen}
      onDrawerOpenChange={setDrawerOpen}
      drawerOpenLabel="Open navigation"
      drawerCloseLabel="Close navigation"
      sidebar={sidebar}
    >
      <Screen
        scroll="auto"
        kind="collection"
        header={
          <PageHeader
            presentation="bar"
            border="always"
            // The shell already pads the route below the status bar.
            safeArea={false}
            onBack={null}
            title={activeSection?.label ?? 'Admin'}
          />
        }
      >
        <ScreenScrollView>
          <div className="px-4 py-4 md:px-8 md:py-6">
            <div className={CONTENT_MAX_WIDTH_CLASS}>{children ?? <Outlet />}</div>
          </div>
        </ScreenScrollView>
      </Screen>
    </AppShell>
  );
}
