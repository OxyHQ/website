import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search } from '@oxy.so/bloom/search';
import { GuideSidebar } from './GuideLayout';
import { useLocation } from 'react-router-dom';
import { docsNavigationPrefix } from './docsNavigation';
import { Link } from '../../lib/navigation';
import { buildDocsHref, getPackages } from '../../content/docs-loader';
import type { SyncedPackage, SyncedPage, SyncedVersion } from '../../../scripts/types';
import { RiArrowDownSLine } from '@oxy.so/bloom/icons/RiArrowDownSLine';
import { getPackageLogo } from './getPackageLogo';
import {
  categoryLabels,
  categoryOrder,
  type SidebarGroup,
  type SidebarNode,
  type SidebarPackage,
  type SidebarSection,
} from './docsTypes';

function pageHref(pkg: SyncedPackage, version: string, slug: string): string {
  return buildDocsHref(pkg, version, slug);
}

/**
 * Map a slug segment to a human-readable label. Split on `-` / `_`,
 * capitalize the first word, lowercase the rest, and join with spaces.
 * Examples: `functions` → `Functions`, `type-aliases` → `Type aliases`.
 */
function formatGroupLabel(segment: string): string {
  const words = segment.split(/[-_]/).filter((w) => w.length > 0);
  if (words.length === 0) return segment;
  const head = words[0];
  const headCased = head.charAt(0).toUpperCase() + head.slice(1).toLowerCase();
  if (words.length === 1) return headCased;
  const tail = words
    .slice(1)
    .map((w) => w.toLowerCase())
    .join(' ');
  return `${headCased} ${tail}`;
}

/**
 * Build a tree of `SidebarNode`s from a flat list of synced pages by
 * splitting each slug on `/`. Non-final segments become groups; the page
 * itself is attached as a leaf at the terminal segment.
 *
 * The intermediate tree is built with insertion-order `Map`s so each child
 * segment appears exactly once (no parallel `orderedKeys` array — that was
 * the source of duplicate group rows). When a leaf's segment later turns
 * out to also host children (e.g. an `api` README plus deeper pages under
 * `api/functions/...`), we convert the leaf to a group in-place — the
 * `Map` slot is reused, preserving insertion order.
 */
function buildPageTree(pkg: SyncedPackage, version: SyncedVersion): SidebarNode[] {
  interface TreeGroup {
    /** Raw slug segment (pre-formatting). */
    segment: string;
    /** Stable key — `pkg.shortName` + fullPath, or `pkg.shortName` for root. */
    key: string;
    /** Insertion-ordered children. */
    children: Map<string, TreeNode>;
    /**
     * Optional page anchored at this group's own slug (e.g. the `api`
     * README that sits at the same path as the `api/` group). Rendered as
     * an `Overview` entry when present.
     */
    page?: SyncedPage;
  }
  interface TreeLeafEntry {
    label: string;
    href: string;
    slug: string;
  }
  type TreeNode = { kind: 'leaf'; leaf: TreeLeafEntry } | { kind: 'group'; group: TreeGroup };

  const root: TreeGroup = {
    segment: '',
    key: pkg.shortName,
    children: new Map(),
  };

  function ensureGroup(parent: TreeGroup, segment: string, fullPath: string): TreeGroup {
    const existing = parent.children.get(segment);
    if (existing && existing.kind === 'group') {
      return existing.group;
    }
    const group: TreeGroup = {
      segment,
      key: `${pkg.shortName}/${fullPath}`,
      children: new Map(),
    };
    // If `existing` is a leaf, promote it: the page becomes the new group's
    // anchor (rendered as "Overview" below). `Map.set` on an existing key
    // overwrites the value while keeping the original insertion slot.
    if (existing && existing.kind === 'leaf') {
      const synced = version.pages.find((p) => p.slug === existing.leaf.slug);
      if (synced) group.page = synced;
    }
    parent.children.set(segment, { kind: 'group', group });
    return group;
  }

  for (const page of version.pages) {
    if (!page.slug) {
      // Index page — anchored at the root group; the package row links to it.
      root.page = page;
      continue;
    }
    const segments = page.slug.split('/').filter((s) => s.length > 0);
    if (segments.length === 0) continue;
    let node: TreeGroup = root;
    for (let i = 0; i < segments.length - 1; i += 1) {
      const segment = segments[i];
      const fullPath = segments.slice(0, i + 1).join('/');
      node = ensureGroup(node, segment, fullPath);
    }
    const lastSegment = segments[segments.length - 1];
    const leaf: TreeLeafEntry = {
      label: page.title,
      href: pageHref(pkg, version.version, page.slug),
      slug: page.slug,
    };
    const existing = node.children.get(lastSegment);
    if (existing && existing.kind === 'group') {
      // Deeper pages were processed first — this page sits at the group's
      // own slug. Anchor it as the group's overview page.
      existing.group.page = page;
      continue;
    }
    // Either no existing entry, or an existing leaf at the same slug
    // (duplicate — last write wins, matching the input order).
    node.children.set(lastSegment, { kind: 'leaf', leaf });
  }

  function materialize(group: TreeGroup): SidebarNode[] {
    const out: SidebarNode[] = [];
    for (const [, child] of group.children) {
      if (child.kind === 'leaf') {
        out.push({
          kind: 'leaf',
          label: child.leaf.label,
          href: child.leaf.href,
          slug: child.leaf.slug,
        });
        continue;
      }
      const childNodes = materialize(child.group);
      if (childNodes.length === 0 && !child.group.page) continue;
      const overview = child.group.page
        ? {
            label: 'Overview',
            href: pageHref(pkg, version.version, child.group.page.slug),
            slug: child.group.page.slug,
          }
        : undefined;
      const leafCount = countLeaves(childNodes) + (overview ? 1 : 0);
      out.push({
        kind: 'group',
        label: formatGroupLabel(child.group.segment),
        key: child.group.key,
        children: childNodes,
        leafCount,
        ...(overview ? { overview } : {}),
      });
    }
    return out;
  }

  return materialize(root);
}

function countLeaves(nodes: SidebarNode[]): number {
  let total = 0;
  for (const node of nodes) {
    if (node.kind === 'leaf') total += 1;
    else total += node.leafCount;
  }
  return total;
}

function normalizeDocsPath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/**
 * Common-prefix elimination: if a node has exactly one non-leaf child and
 * no leaf children, drop the wrapper and recurse into the child. Applied
 * to the package's children so `api/functions/...` shows up directly as
 * `Functions` under the package row — the `api/` wrapper is redundant
 * when every page sits under it.
 */
function collapseSingleWrapper(nodes: SidebarNode[]): SidebarNode[] {
  let current = nodes;
  while (
    current.length === 1 &&
    current[0].kind === 'group' &&
    !current.some((n) => n.kind === 'leaf')
  ) {
    const only = current[0];
    if (only.kind !== 'group') break;
    current = only.children;
  }
  return current.map((n) =>
    n.kind === 'group'
      ? ({ ...n, children: collapseSingleWrapper(n.children) } as SidebarGroup)
      : n,
  );
}

/**
 * Build a docs sidebar grouped by category. Every package emits its own
 * page-tree (after common-prefix elimination) so any package row can be
 * expanded in place via its chevron without first navigating into the
 * package. The active package's tree is auto-expanded by the renderer
 * via `collectActivePath`; non-active packages stay collapsed until the
 * user clicks their chevron.
 */
// Co-located with the sidebar component because it shares the tree-building
// helpers above. Fast refresh isn't relevant for this pure function — it has
// no React state to preserve across edits.
// biome-ignore lint/style/useComponentExportOnlyModules: pure function sharing the tree-building helpers above; fast refresh has no React state to preserve here
export function buildSidebar(
  activePkg?: SyncedPackage,
  activeVersion?: SyncedVersion,
): SidebarSection[] {
  const sections: SidebarSection[] = [];
  const grouped = new Map<SyncedPackage['category'], SyncedPackage[]>();
  for (const pkg of getPackages()) {
    const list = grouped.get(pkg.category) ?? [];
    list.push(pkg);
    grouped.set(pkg.category, list);
  }
  for (const cat of categoryOrder) {
    const pkgs = grouped.get(cat);
    if (!pkgs || pkgs.length === 0) continue;
    const nodes: SidebarPackage[] = [];
    for (const pkg of pkgs) {
      const isActive = activePkg?.shortName === pkg.shortName;
      const version =
        isActive && activeVersion
          ? activeVersion
          : (pkg.versions.find((v) => v.version === pkg.latestVersion) ??
            pkg.versions.find((v) => v.version === pkg.defaultVersion) ??
            pkg.versions[0]);
      if (!version) continue;
      const children = collapseSingleWrapper(buildPageTree(pkg, version));
      if (pkg.shortName === 'bloom') {
        children.unshift(
          {
            kind: 'leaf',
            label: 'Components',
            href: '/developers/docs/bloom/components/',
            slug: 'components',
          },
          {
            kind: 'leaf',
            label: 'Color system playground',
            href: '/developers/docs/bloom/color-system',
            slug: 'color-system',
          },
        );
      }
      nodes.push({
        kind: 'package',
        label: pkg.displayName,
        href: pageHref(pkg, version.version, ''),
        shortName: pkg.shortName,
        key: pkg.shortName,
        children,
        leafCount: countLeaves(children),
      });
    }
    if (nodes.length === 0) continue;
    sections.push({ category: cat, title: categoryLabels[cat], nodes });
  }
  return sections;
}

/**
 * Walk `nodes` and collect the keys of every group/package that lies on
 * the path from the root to a leaf matching `activePath`. Used to seed
 * the initial expand state so the active page is always visible without
 * forcing every group open.
 *
 * When a package row is itself the active path (i.e. user is on the
 * package's overview / landing page rather than a deep page), the whole
 * sub-tree of that package is expanded — every descendant group key is
 * added — so users see the full table of contents on first paint. For
 * deep leaves only the ancestor groups are expanded.
 */
function collectActivePath(nodes: SidebarNode[], activePath: string): Set<string> {
  const out = new Set<string>();
  function addAllGroupKeys(children: SidebarNode[]): void {
    for (const child of children) {
      if (child.kind === 'leaf') continue;
      out.add(child.key);
      addAllGroupKeys(child.children);
    }
  }
  function visit(node: SidebarNode): boolean {
    if (node.kind === 'leaf') {
      return normalizeDocsPath(node.href) === activePath;
    }
    const selfMatches = node.kind === 'package' && normalizeDocsPath(node.href) === activePath;
    let containsActive = selfMatches;
    for (const child of node.children) {
      if (visit(child)) containsActive = true;
    }
    if (containsActive) out.add(node.key);
    // If the package row itself is the active path (overview landing),
    // expand every descendant group so the full TOC is visible. This
    // doesn't apply to inner groups — we want deep-page navigation to
    // only expand the ancestor path, not blow open every sibling group.
    if (selfMatches) addAllGroupKeys(node.children);
    return containsActive;
  }
  for (const node of nodes) visit(node);
  return out;
}

/* -------------------------- Sidebar UI -------------------------------- */

/** Letter avatar fallback used when no logo asset exists for a package. */
function PackageLogo({ shortName, label }: { shortName: string; label: string }) {
  const src = getPackageLogo(shortName);
  if (src) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className="size-5 shrink-0 rounded-md object-contain"
        loading="lazy"
        decoding="async"
      />
    );
  }
  const letter =
    label
      .replace(/^@[^/]+\//, '')
      .charAt(0)
      .toUpperCase() || '?';
  return (
    <span
      aria-hidden="true"
      className="size-5 shrink-0 inline-flex items-center justify-center rounded-full bg-primary/15 text-primary text-[10px] font-medium leading-none"
    >
      {letter}
    </span>
  );
}

/** Same indentation in the overview, individual packages and Bloom catalog. */
const treeIndent = ['ps-4', 'ps-8', 'ps-12', 'ps-16', 'ps-20', 'ps-24', 'ps-28', 'ps-32'];

function childKey(child: SidebarNode): string {
  if (child.kind === 'leaf') return `leaf:${child.href}`;
  if (child.kind === 'group') return `group:${child.key}`;
  return `package:${child.key}`;
}

function SidebarTreeNode({
  node,
  depth,
  expanded,
  toggle,
  activePath,
  prefix,
}: {
  node: SidebarNode;
  depth: number;
  expanded: ReadonlySet<string>;
  toggle: (key: string) => void;
  activePath: string;
  prefix: string;
}) {
  const pad = treeIndent[Math.min(depth, treeIndent.length - 1)];
  if (node.kind === 'leaf') {
    const isActive = activePath === normalizeDocsPath(node.href);
    return (
      <li>
        <Link
          aria-current={isActive ? 'page' : undefined}
          className={
            isActive
              ? `group flex items-start pe-3 py-1.5 ${pad} cursor-pointer gap-x-3 text-start break-words hyphens-auto rounded-xl w-full outline-offset-[-1px] bg-primary/8 text-primary-text [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor]`
              : `group flex items-start pe-3 py-1.5 ${pad} cursor-pointer gap-x-3 text-start rounded-xl w-full outline-offset-[-1px] hover:bg-surface text-muted-foreground hover:text-foreground`
          }
          to={prefix + node.href}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <div className="min-w-0 [overflow-wrap:anywhere]">{node.label}</div>
          </div>
        </Link>
      </li>
    );
  }
  if (node.kind === 'package') {
    // The package row is a link (logo + label) that navigates to the
    // package overview, with an optional sibling chevron button that
    // toggles the sub-tree in place. The two are siblings (not nested) so
    // clicking the chevron never triggers navigation. Hover styling is
    // shared across the row via a peer-group pattern using `group/row`.
    const isActive = activePath === normalizeDocsPath(node.href);
    // Show a chevron when the package has any non-leaf descendant, or more
    // than one child total — i.e. anything worth expanding. A single leaf
    // child stands on its own without an extra wrapper toggle.
    const hasGroup = node.children.some((c) => c.kind !== 'leaf');
    const hasChevron = hasGroup || node.children.length > 1;
    const isOpen = expanded.has(node.key);
    const showChildren = node.children.length > 0 && (!hasChevron || isOpen);
    return (
      <li>
        <div
          className={
            isActive
              ? `group/row flex items-stretch rounded-xl bg-primary/8 text-primary-text [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor]`
              : `group/row flex items-stretch rounded-xl hover:bg-surface text-muted-foreground hover:text-foreground`
          }
        >
          <Link
            aria-current={isActive ? 'page' : undefined}
            to={prefix + node.href}
            className={`flex-1 min-w-0 flex items-start ${hasChevron ? 'pe-2' : 'pe-3'} py-1.5 ${pad} cursor-pointer gap-x-3 text-start break-words hyphens-auto rounded-xl outline-offset-[-1px]`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <PackageLogo shortName={node.shortName} label={node.label} />
              <div className="min-w-0 [overflow-wrap:anywhere]">{node.label}</div>
            </div>
          </Link>
          {hasChevron ? (
            <button
              type="button"
              onClick={() => toggle(node.key)}
              aria-expanded={isOpen}
              aria-label={`Toggle ${node.label} pages`}
              className="shrink-0 flex items-center justify-center pe-3 ps-2 py-1.5 rounded-xl cursor-pointer"
            >
              <span
                aria-hidden="true"
                className={
                  isOpen
                    ? 'inline-flex rotate-0 motion-safe:transition-transform text-muted-foreground group-hover/row:text-foreground'
                    : 'inline-flex -rotate-90 motion-safe:transition-transform text-muted-foreground group-hover/row:text-foreground'
                }
              >
                <RiArrowDownSLine width={16} height={16} fill="currentColor" />
              </span>
            </button>
          ) : null}
        </div>
        {showChildren ? (
          <ul className="space-y-px mt-px">
            {node.children.map((child) => (
              <SidebarTreeNode
                key={childKey(child)}
                node={child}
                depth={depth + 1}
                expanded={expanded}
                toggle={toggle}
                activePath={activePath}
                prefix={prefix}
              />
            ))}
          </ul>
        ) : null}
      </li>
    );
  }
  const isOpen = expanded.has(node.key);
  return (
    <li>
      <button
        type="button"
        onClick={() => toggle(node.key)}
        aria-expanded={isOpen}
        className={`group flex items-center justify-between pe-3 py-1.5 ${pad} cursor-pointer gap-x-3 text-start rounded-xl w-full outline-offset-[-1px] hover:bg-surface text-muted-foreground hover:text-foreground`}
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">{node.label}</span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-muted-foreground tabular-nums">({node.leafCount})</span>
          <span
            aria-hidden="true"
            className={
              isOpen
                ? 'inline-flex rotate-0 motion-safe:transition-transform text-muted-foreground group-hover:text-foreground'
                : 'inline-flex -rotate-90 motion-safe:transition-transform text-muted-foreground group-hover:text-foreground'
            }
          >
            <RiArrowDownSLine width={16} height={16} fill="currentColor" />
          </span>
        </span>
      </button>
      {isOpen ? (
        <ul className="space-y-px">
          {node.overview ? (
            <SidebarTreeNode
              key={`leaf:${node.overview.href}`}
              node={{
                kind: 'leaf',
                label: node.overview.label,
                href: node.overview.href,
                slug: node.overview.slug,
              }}
              depth={depth + 1}
              expanded={expanded}
              toggle={toggle}
              activePath={activePath}
              prefix={prefix}
            />
          ) : null}
          {node.children.map((child) => (
            <SidebarTreeNode
              key={childKey(child)}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              toggle={toggle}
              activePath={activePath}
              prefix={prefix}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function DocsPackageSidebar({
  sections,
  activePkg,
  overview = false,
  onCategoryPreview,
}: {
  sections: SidebarSection[];
  activePkg?: SyncedPackage;
  /** The overview already lists all packages on small screens. */
  overview?: boolean;
  onCategoryPreview?: (category?: SyncedPackage['category']) => void;
}) {
  const { pathname } = useLocation();
  const prefix = docsNavigationPrefix(pathname);
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const panelId = useId();
  const searchRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const toggle = toggleRef.current;
      if (
        event.key === 'Escape' &&
        mobileOpen &&
        toggle?.offsetWidth &&
        event.target instanceof Node &&
        toggle.parentElement?.contains(event.target)
      ) {
        event.preventDefault();
        setMobileOpen(false);
        toggle.focus();
      }
      // The API viewer handles its own operation search shortcut.
      if (activePkg?.shortName === 'api') return;
      if (overview && !searchRef.current?.offsetWidth) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setMobileOpen(true);
        requestAnimationFrame(() => searchRef.current?.querySelector('input')?.focus());
      }
    };
    // Bloom's web text input stops keydown bubbling, including Escape.
    window.addEventListener('keydown', shortcut, true);
    return () => window.removeEventListener('keydown', shortcut, true);
  }, [activePkg, overview, mobileOpen]);
  const matches = useMemo(() => {
    if (!query.trim()) return [];
    const leaves: Array<{ label: string; href: string; parent: string }> = [];
    const visit = (nodes: SidebarNode[], parent = '') =>
      nodes.forEach((node) => {
        if (node.kind !== 'group') leaves.push({ label: node.label, href: node.href, parent });
        if (node.kind !== 'leaf') visit(node.children, node.label);
      });
    for (const section of sections) visit(section.nodes, section.title);
    const needle = query.trim().toLowerCase();
    return leaves.filter((item) => `${item.label} ${item.parent}`.toLowerCase().includes(needle));
  }, [sections, query]);
  const activePath = normalizeDocsPath(pathname.slice(prefix.length));
  // Default expansion: only the category containing the active package is
  // expanded; all others collapsed. Computed once per `activePkg`/`sections`
  // shape change via `useMemo` — no `useEffect`.
  const initialExpanded = useMemo<Record<SyncedPackage['category'], boolean>>(() => {
    const out: Record<SyncedPackage['category'], boolean> = {
      'ui-library': false,
      sdk: false,
      app: false,
      service: false,
    };
    if (activePkg) {
      out[activePkg.category] = true;
    } else if (sections.length > 0) {
      // No active package (e.g. docs hub) — expand the first non-empty section
      // so the sidebar isn't entirely closed on first load.
      out[sections[0].category] = true;
    }
    return out;
  }, [activePkg, sections]);
  const [expanded, setExpanded] =
    useState<Record<SyncedPackage['category'], boolean>>(initialExpanded);

  function toggle(cat: SyncedPackage['category']) {
    setExpanded((prev) => ({ ...prev, [cat]: !prev[cat] }));
  }

  // Independent expand state for tree branches inside each section. The
  // initial set contains every branch on the path from the section root
  // down to the active page, so the active link is visible on first paint
  // without forcing every other branch open.
  const activePathKeys = useMemo<Set<string>>(() => {
    const out = new Set<string>();
    for (const section of sections) {
      for (const key of collectActivePath(section.nodes, activePath)) {
        out.add(key);
      }
    }
    return out;
  }, [sections, activePath]);
  const [treeExpanded, setTreeExpanded] = useState<Set<string>>(activePathKeys);
  // Derived-state pattern (no useEffect): on pathname change, merge the new
  // active-path keys into the user's expand set so navigating to a new
  // package auto-expands its tree without clobbering the user's own toggles.
  const [prevActivePath, setPrevActivePath] = useState<string>(activePath);
  if (prevActivePath !== activePath) {
    setPrevActivePath(activePath);
    setMobileOpen(false);
    setQuery('');
    setExpanded((previous) => ({
      ...previous,
      ...Object.fromEntries(Object.entries(initialExpanded).filter(([, open]) => open)),
    }));
    setTreeExpanded((prev) => {
      const next = new Set(prev);
      for (const key of activePathKeys) next.add(key);
      return next;
    });
  }

  function toggleTree(key: string) {
    setTreeExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const tree = (
    <>
      {sections.map((section, sectionIdx) => {
        const isOpen = expanded[section.category];
        return (
          <div key={section.category} className={sectionIdx === 0 ? '' : 'mt-6'}>
            <button
              type="button"
              onClick={() => toggle(section.category)}
              onMouseEnter={() => onCategoryPreview?.(section.category)}
              onMouseLeave={() => onCategoryPreview?.()}
              onFocus={() => onCategoryPreview?.(section.category)}
              onBlur={() => onCategoryPreview?.()}
              aria-expanded={isOpen}
              className="group mb-2.5 flex w-full items-center justify-between rounded-lg py-1 ps-4 pe-3 hover:bg-primary/8"
            >
              <span className="text-start font-semibold text-primary-text">{section.title}</span>
              <span
                aria-hidden="true"
                className={
                  isOpen
                    ? 'inline-flex rotate-0 motion-safe:transition-transform text-muted-foreground group-hover:text-foreground'
                    : 'inline-flex -rotate-90 motion-safe:transition-transform text-muted-foreground group-hover:text-foreground'
                }
              >
                <RiArrowDownSLine width={16} height={16} fill="currentColor" />
              </span>
            </button>
            {isOpen ? (
              <ul className="space-y-px">
                {section.nodes.map((node) => (
                  <SidebarTreeNode
                    key={childKey(node)}
                    node={node}
                    depth={0}
                    expanded={treeExpanded}
                    toggle={toggleTree}
                    activePath={activePath}
                    prefix={prefix}
                  />
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}
    </>
  );

  return (
    <GuideSidebar
      label="Documentation navigation"
      id={panelId}
      mobileOpen={mobileOpen}
      toggle={
        !overview && (
          <button
            type="button"
            ref={toggleRef}
            aria-expanded={mobileOpen}
            aria-controls={panelId}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3 text-start text-sm text-foreground lg:hidden"
            onClick={() => setMobileOpen((open) => !open)}
          >
            Documentation navigation
            <RiArrowDownSLine aria-hidden width={16} height={16} fill="currentColor" />
          </button>
        )
      }
    >
      <div ref={searchRef} className="min-h-9 shrink-0">
        {/* Bloom's search field needs its browser styles. Keep the static links
            unobstructed before the client starts or when scripts are blocked. */}
        {typeof window !== 'undefined' && (
          <Search
            label="Search documentation"
            accessibilityLabel="Search documentation"
            placeholder="Quick search…"
            value={query}
            onChangeText={setQuery}
            onClearText={() => setQuery('')}
          />
        )}
      </div>
      <div className="min-h-0 overflow-y-auto text-sm leading-body" data-docs-sidebar-scroll>
        {query.trim() ? (
          <div>
            <p className="px-2 py-2 text-xs text-muted-foreground" role="status">
              {matches.length} results
            </p>
            <ul className="space-y-1">
              {matches.slice(0, 80).map((item) => (
                <li key={item.href}>
                  <Link
                    to={prefix + item.href}
                    className="block rounded-lg px-2 py-2 text-foreground hover:bg-surface"
                  >
                    <span className="block [overflow-wrap:anywhere]">{item.label}</span>
                    <span className="text-xs text-muted-foreground">{item.parent}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {!matches.length && (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                No matching pages. Try another search.
              </p>
            )}
          </div>
        ) : (
          tree
        )}
      </div>
    </GuideSidebar>
  );
}
