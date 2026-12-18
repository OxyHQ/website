import type { SyncedPackage } from '../../../scripts/types';
import VersionSelector from '../docs-platform/VersionSelector';
import VersionBanner from '../docs-platform/VersionBanner';
import TableOfContents from '../ui/TableOfContents';
import { useContentHeadings } from '../../hooks/useContentHeadings';
import { useSiteHeaderBottom } from '../../hooks/useSiteHeaderBottom';
import DocsSubNav from './DocsSubNav';
import { DocsCopyPageMenu } from './DocsCopyPageMenu';
import { DocsPackageSidebar } from './DocsPackageSidebar';
import { BrandScope } from '../../theme/BrandScope';
import type { SidebarSection } from './docsTypes';

export interface DocsShellProps {
  sections: SidebarSection[];
  eyebrow: string;
  title: string;
  subtitle?: string;
  pkg?: SyncedPackage;
  currentVersion?: string;
  slug?: string;
  activePkg?: SyncedPackage;
  /**
   * Suppress the shell's eyebrow/title/subtitle header. Used by the REST
   * API route — Scalar renders its own H1 ("Oxy REST API") at the top of
   * the content area, so the shell's "API Reference" H1 would be a
   * duplicate.
   */
  hideHeader?: boolean;
  /**
   * Let an interactive canvas use the full article column while retaining the
   * package sidebar. The page-level table of contents is omitted because a
   * wide tool owns its own controls and responsive layout.
   */
  wideContent?: boolean;
  /**
   * Hide historical docs controls for a tool that always runs the Website's
   * installed Bloom release. Versioned aliases redirect to its canonical URL.
   */
  versionAgnostic?: boolean;
  /**
   * The synced source file behind the page (`SyncedPage.file`). Enables
   * "Copy as Markdown"; routes with no source of their own leave it unset.
   */
  sourceFile?: string;
  children: React.ReactNode;
}

export function DocsShell({
  sections,
  eyebrow,
  title,
  subtitle,
  pkg,
  currentVersion,
  slug,
  activePkg,
  hideHeader,
  wideContent,
  versionAgnostic,
  sourceFile,
  children,
}: DocsShellProps) {
  const { headings, contentRef } = useContentHeadings();
  // The rail pins under the header AND the docs sub-nav, both of which move
  // while the promo banner scrolls away. Same measured bottom the sub-nav
  // parks on, plus its own 48px row.
  const railTop = useSiteHeaderBottom() + 48;
  const showRail = !wideContent;
  // The version selector only makes sense for packages that opted into
  // versioning AND ship more than one version. Non-versioned packages
  // never show it; single-version versioned packages also hide it so the
  // header stays clean until a second version ships.
  const showVersionSelector =
    pkg !== undefined &&
    currentVersion !== undefined &&
    !versionAgnostic &&
    pkg.versioned &&
    pkg.versions.length > 1;
  return (
    <BrandScope className="docs-theme">
      <div className="docs-theme relative antialiased bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))]">
        <DocsSubNav />

        <div className="flex w-full flex-col lg:flex-row">
          <DocsPackageSidebar sections={sections} activePkg={activePkg} />

          <main className="relative grow box-border flex-col w-full min-w-0 bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))] px-6 pt-10 pb-14 sm:px-10">
            <div
              className={
                showRail
                  ? 'mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-x-12 xl:grid-cols-[minmax(0,900px)_180px]'
                  : 'mx-auto w-full max-w-[1480px]'
              }
            >
              {/*
              The contents rail. `col-start-2 row-start-1` puts it beside the
              article rather than after it, so it pins against the whole column
              instead of scrolling away with its own height.
            */}
              {showRail ? (
                <aside
                  className="sticky hidden self-start pb-6 xl:col-start-2 xl:row-start-1 xl:block"
                  style={{
                    top: railTop + 24,
                    maxHeight: `calc(100vh - ${railTop + 24}px)`,
                  }}
                >
                  <div
                    className="min-h-0 overflow-y-auto pr-1"
                    style={{ maxHeight: `calc(100dvh - ${railTop + 48}px)` }}
                  >
                    <TableOfContents headings={headings} variant="list" sticky={false} />
                  </div>
                </aside>
              ) : null}

              <div className="min-w-0 xl:col-start-1 xl:row-start-1">
                {hideHeader ? null : (
                  <header className="relative flex flex-col gap-3">
                    <div className="space-y-2.5">
                      <div className="text-xs text-muted-foreground">{eyebrow}</div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl leading-heading font-medium text-foreground [overflow-wrap:anywhere]">
                          {title}
                        </h1>
                        {showVersionSelector && pkg && currentVersion && (
                          <VersionSelector pkg={pkg} currentVersion={currentVersion} slug={slug} />
                        )}
                        <DocsCopyPageMenu title={title} sourceFile={sourceFile} />
                      </div>
                    </div>
                    {subtitle ? (
                      <div className="max-w-[900px] text-base leading-body text-muted-foreground">
                        <p>{subtitle}</p>
                      </div>
                    ) : null}
                  </header>
                )}

                <div
                  className={
                    hideHeader
                      ? 'relative isolate min-w-0 [contain:inline-size]'
                      : 'docs-article relative isolate mt-8 mb-14 [contain:inline-size] prose max-w-none prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground prose-strong:text-foreground prose-a:text-primary-text prose-code:text-foreground prose-code:before:content-none prose-code:after:content-none prose-pre:bg-card prose-pre:text-card-foreground'
                  }
                  data-docs-content
                  ref={showRail ? contentRef : undefined}
                >
                  {/* Below the rail's breakpoint the contents become a jump-to. */}
                  {showRail ? (
                    <div className="not-prose xl:hidden">
                      <TableOfContents headings={headings} variant="select" />
                    </div>
                  ) : null}
                  {pkg && currentVersion && !versionAgnostic ? (
                    <VersionBanner pkg={pkg} currentVersion={currentVersion} slug={slug} />
                  ) : null}
                  {children}
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </BrandScope>
  );
}
