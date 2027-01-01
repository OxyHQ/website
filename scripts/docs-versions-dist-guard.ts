/**
 * What a retired docs version's URL becomes, asserted against the artifact about
 * to be uploaded: the edge middleware runs over the built `dist/`, so a change
 * to the build (a page the current version stops writing, a version bump that
 * `src/lib/docsVersions.ts` missed) fails here rather than in Search Console.
 *
 *  - every page of a current version is where a retired version's URL for the
 *    same page is sent, in one permanent hop, and a page it does not have stays
 *    a real 404;
 *  - a retired version that is still published keeps its own pages, and each
 *    names the current version's page as its canonical.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { onRequest } from '../functions/_middleware';
import { CURRENT_DOCS_VERSIONS } from '../src/lib/docsVersions';
import { servePages } from './serve-pages';

const DIST = path.resolve(import.meta.dir, '..', 'dist');
const RELEASE = /^\d+\.\d+\.\d+$/;
/** A release no package has ever shipped, standing for every retired one. */
const RETIRED = '0.0.1';

/** Every document under `dir`, as its path relative to it (`''` for `dir` itself). */
function documents(dir: string, prefix = ''): string[] {
  const found = existsSync(path.join(dir, prefix, 'index.html')) ? [prefix] : [];
  for (const entry of readdirSync(path.join(dir, prefix), { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...documents(dir, `${prefix}${entry.name}/`));
  }
  return found;
}

const failures: string[] = [];
const ask = (pathname: string) => {
  const request = new Request(`https://oxy.so${pathname}`);
  return onRequest({
    request,
    env: {},
    next: servePages(DIST, request),
  } as unknown as Parameters<typeof onRequest>[0]);
};

for (const [project, current] of Object.entries(CURRENT_DOCS_VERSIONS)) {
  const root = path.join(DIST, 'developers', 'docs', project);
  const currentDir = path.join(root, current);
  if (!existsSync(path.join(currentDir, 'index.html'))) {
    failures.push(`${project}: no document for the current version ${current}`);
    continue;
  }
  let moved = 0;
  for (const page of documents(currentDir)) {
    const response = await ask(`/developers/docs/${project}/${RETIRED}/${page}`);
    const expected = `https://oxy.so/developers/docs/${project}/${current}/${page}`;
    if (response.status !== 301 || response.headers.get('Location') !== expected) {
      failures.push(
        `${project}/${RETIRED}/${page}: ${response.status} ${response.headers.get('Location') ?? ''}, not 301 to ${expected}`,
      );
    } else moved += 1;
  }
  const gone = await ask(`/developers/docs/${project}/${RETIRED}/not-a-page-${current}/`);
  if (gone.status !== 404 || gone.headers.get('Location')) {
    failures.push(`${project}: a page the current version lacks answers ${gone.status}, not 404`);
  }
  for (const version of readdirSync(root).filter(
    (name) => RELEASE.test(name) && name !== current,
  )) {
    for (const page of documents(path.join(root, version))) {
      const file = path.join(root, version, page, 'index.html');
      const canonical = /<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]*)"/i.exec(
        readFileSync(file, 'utf8'),
      )?.[1];
      const expected = `https://oxy.so/developers/docs/${project}/${current}/${page}`;
      if (canonical !== expected) {
        failures.push(`${project}/${version}/${page}: canonical is ${canonical}, not ${expected}`);
      }
      const own = await ask(`/developers/docs/${project}/${version}/${page}`);
      if (own.status !== 200) {
        failures.push(`${project}/${version}/${page}: a published page answers ${own.status}`);
      }
    }
  }
  console.log(
    `[docs-versions-dist-guard] ${project}: ${moved} current-version pages reachable from a retired version`,
  );
}

if (failures.length > 0) {
  console.error(`[docs-versions-dist-guard] ${failures.length} problem(s):`);
  for (const failure of failures.slice(0, 50)) console.error(`  - ${failure}`);
  process.exit(1);
}
