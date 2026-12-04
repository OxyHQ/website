/**
 * The route stylesheets a server-rendered page needs.
 *
 * Page CSS is imported by lazy route modules, so Vite links it only once that
 * chunk loads. Without it the HTML a reader is first served is unstyled. A
 * stylesheet belongs to a page when the page's markup uses the classes only
 * that stylesheet defines.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const ASSETS = path.join('assets', 'v4');
/** How many of a sheet's own classes a page must use for it to be the page's. */
const MINIMUM_MATCHES = 3;

export function selectorClasses(css: string): Set<string> {
  const classes = new Set<string>();
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{};]+(?=\{)/g) ?? [];
  for (const selector of selectors) {
    for (const [, name] of selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) classes.add(name);
  }
  return classes;
}

export async function loadPageStyles(
  distDir: string,
  shell: string,
): Promise<(markup: string) => string> {
  const entryHrefs = new Set(
    [...shell.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1]),
  );
  const files = (await readdir(path.join(distDir, ASSETS))).filter((f) => f.endsWith('.css'));
  const sheets = await Promise.all(
    files.map(async (file) => ({
      href: `/${ASSETS.split(path.sep).join('/')}/${file}`,
      classes: selectorClasses(await readFile(path.join(distDir, ASSETS, file), 'utf8')),
    })),
  );
  const shared = new Set(
    sheets.filter((sheet) => entryHrefs.has(sheet.href)).flatMap((sheet) => [...sheet.classes]),
  );
  const routeSheets = sheets
    .filter((sheet) => !entryHrefs.has(sheet.href))
    .map(({ href, classes }) => ({ href, own: [...classes].filter((name) => !shared.has(name)) }))
    .filter((sheet) => sheet.own.length > 0)
    .sort((a, b) => a.href.localeCompare(b.href));

  return (markup) => {
    const used = new Set(
      [...markup.matchAll(/\sclass="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/)),
    );
    return routeSheets
      .filter(
        ({ own }) =>
          own.filter((name) => used.has(name)).length >= Math.min(MINIMUM_MATCHES, own.length),
      )
      .map(({ href }) => `<link rel="stylesheet" crossorigin href="${href}">`)
      .join('\n    ');
  };
}
