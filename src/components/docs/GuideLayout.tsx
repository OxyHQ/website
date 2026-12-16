import type { ReactNode } from 'react';
import { useSiteHeaderBottom } from '../../hooks/useSiteHeaderBottom';

/** Docs and Academy share the same reading frame, including the moving banner offset. */
export function GuideBar({
  overview = false,
  children,
}: {
  overview?: boolean;
  children: ReactNode;
}) {
  const headerBottom = useSiteHeaderBottom();
  return (
    <div
      className="sticky z-40 border-b border-border/60 bg-background/90 backdrop-blur-md"
      style={{ top: headerBottom }}
    >
      <div
        className={`${overview ? 'hidden lg:flex' : 'flex'} h-12 overflow-x-auto px-6 sm:px-10 lg:ps-[19.5rem]`}
      >
        {children}
      </div>
    </div>
  );
}

export function GuideSidebar({
  label,
  id,
  mobileOpen,
  toggle,
  children,
}: {
  label: string;
  id?: string;
  mobileOpen?: boolean;
  toggle?: ReactNode;
  children: ReactNode;
}) {
  const railTop = `calc(${useSiteHeaderBottom()}px + 3rem + 1px)`;
  return (
    <div
      className={`${toggle ? 'w-full px-6 pt-4 sm:px-10 lg:px-0 lg:pt-0' : 'hidden lg:block'} shrink-0 lg:w-[19.5rem] lg:self-stretch lg:border-e lg:border-border/60 lg:bg-[color-mix(in_srgb,var(--primary)_3%,var(--background))]`}
      data-docs-navigation
    >
      {toggle}
      <aside
        id={id}
        aria-label={label}
        className={`${mobileOpen ? 'flex' : 'hidden'} mt-3 max-h-[60dvh] flex-col gap-4 overflow-y-auto rounded-xl border border-border/60 bg-background p-4 lg:sticky lg:mt-0 lg:flex lg:max-h-none lg:rounded-none lg:border-0 lg:bg-transparent lg:p-6`}
        style={{ top: railTop, height: `calc(100dvh - ${railTop})` }}
      >
        {children}
      </aside>
    </div>
  );
}
