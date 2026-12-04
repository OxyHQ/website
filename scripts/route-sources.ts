/**
 * When a hand-built route's content last changed.
 *
 * Read from the route table itself: the page component `src/App.tsx` mounts for
 * a path, plus the content modules it imports. The shared frame (layout, UI
 * primitives, navigation and artwork tables, libraries, dictionaries) is left
 * out on purpose — a navbar edit does not change what a page says, and counting
 * it would give every page the same date.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { matchPath } from 'react-router-dom';
import { gitDates } from './git-dates';

const CONTENT_ROOTS = ['src/pages/', 'src/components/', 'src/data/', 'src/content/'];
const SHARED = [
  'src/components/layout/',
  'src/components/ui/',
  'src/components/SEO.tsx',
  'src/components/StructuredData.tsx',
  'src/content/_synced/',
  // Regenerated at build time; `/changelog` is dated by its newest entry.
  'src/content/_changelog/',
  // Menus and footer links, and the path → artwork maps.
  'src/data/content.ts',
  'src/data/appCardImages.ts',
  'src/data/appSocialImages.ts',
  'src/data/helpSocialImages.ts',
];
const EXTENSIONS = ['', '.tsx', '.ts', '.json', '.mdx', '/index.tsx', '/index.ts'];

export interface PageRoute {
  /** A react-router pattern, with its leading slash. */
  pattern: string;
  /** Repository-relative path of the page module. */
  file: string;
}

/** The `<Route>` → page module table of `src/App.tsx`. */
export function pageRoutes(appSource: string): PageRoute[] {
  const modules = new Map<string, string>();
  for (const [, name, file] of appSource.matchAll(
    /const (\w+) = lazy\(\s*\(\)\s*=>\s*import\(\s*'\.\/([^']+)'/g,
  )) {
    modules.set(name, `src/${file}`);
  }
  for (const [, name, file] of appSource.matchAll(/^import (\w+) from '\.\/(pages\/[^']+)';/gm)) {
    modules.set(name, `src/${file}`);
  }
  const routes: PageRoute[] = [];
  for (const [, index, routePath, name] of appSource.matchAll(
    /<Route\s+(?:(index)|path="([^"]*)")\s+element=\{\s*(?:<(?:ErrorBoundary)>\s*)?<(\w+)/g,
  )) {
    const file = modules.get(name);
    if (!file) continue;
    const pattern = index ? '/' : `/${routePath.replace(/^\//, '')}`;
    // fairco.in mounts its own table at the same paths; oxy.so's wins.
    const existing = routes.findIndex((route) => route.pattern === pattern);
    if (existing >= 0) routes[existing] = { pattern, file };
    else routes.push({ pattern, file });
  }
  return routes;
}

export function matchPageRoute(routes: readonly PageRoute[], url: string): PageRoute | undefined {
  const pathname = url.length > 1 ? url.replace(/\/+$/, '') : url;
  const exact = routes.find((route) => route.pattern === pathname);
  if (exact) return exact;
  // Longest pattern first, so a specific splat beats a catch-all one.
  return [...routes]
    .sort((a, b) => b.pattern.length - a.pattern.length)
    .find((route) => matchPath(route.pattern, pathname));
}

function resolveImport(root: string, from: string, specifier: string): string | undefined {
  const base = path.resolve(root, path.dirname(from), specifier.split('?')[0]);
  for (const extension of EXTENSIONS) {
    const candidate = `${base}${extension}`;
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return path.relative(root, candidate).replace(/\\/g, '/');
    }
  }
  return undefined;
}

/** The page module and every content module it reaches. */
export function contentFiles(root: string, entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry.match(/\.\w+$/) ? entry : (resolveImport(root, '.', `./${entry}`) ?? entry)];
  while (queue.length > 0) {
    const file = queue.pop();
    if (!file || seen.has(file) || !existsSync(path.join(root, file))) continue;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) continue;
    const source = readFileSync(path.join(root, file), 'utf8');
    for (const [, specifier] of source.matchAll(
      /(?:from\s+|import\(\s*|^import\s+)['"](\.[^'"]+)['"]/gm,
    )) {
      const next = resolveImport(root, file, specifier);
      if (
        next &&
        CONTENT_ROOTS.some((prefix) => next.startsWith(prefix)) &&
        !SHARED.some((prefix) => next.startsWith(prefix))
      ) {
        queue.push(next);
      }
    }
  }
  return [...seen];
}

export function createSourceDates(root: string) {
  const dates = gitDates(root);
  const routes = pageRoutes(readFileSync(path.join(root, 'src', 'App.tsx'), 'utf8'));

  const newest = (files: readonly string[]): string =>
    files
      .map((file) => dates.files.get(file))
      .filter((date): date is string => Boolean(date))
      .sort((a, b) => Date.parse(a) - Date.parse(b))
      .at(-1) ?? dates.head;

  return {
    /** When one repository file last changed. */
    file: (file: string): string => newest([file]),
    /** When the content of the page mounted at `url` last changed. */
    route(url: string): string {
      const match = matchPageRoute(routes, url);
      return match ? newest(contentFiles(root, match.file)) : dates.head;
    },
  };
}
