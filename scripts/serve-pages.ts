/**
 * A stand-in for Cloudflare Pages' asset lookup, over a built `dist/`, for
 * running `functions/_middleware.ts` outside the edge.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export type Next = (input?: Request | string) => Promise<Response>;

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
};

/**
 * What Pages does with a request the middleware hands on: a file by its name
 * (with `.html` optional), a folder by its `index.html`, and the 404 page for the
 * rest. Redirect rules are not modelled, so a URL that would redirect shows up
 * as a 404.
 */
export function servePages(dist: string, original: Request): Next {
  const notFound = () =>
    new Response(readFileSync(path.join(dist, '404.html')), {
      status: 404,
      headers: { 'Content-Type': CONTENT_TYPES['.html'] },
    });
  return async (input) => {
    // `next()` with no argument looks up the request as it was made.
    const request = typeof input === 'string' ? new Request(input) : (input ?? original);
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    const file = path.join(dist, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    // Pages answers `/app-shell` with `app-shell.html`.
    const target = [file, `${file}.html`].find(
      (candidate) =>
        candidate.startsWith(dist) && existsSync(candidate) && statSync(candidate).isFile(),
    );
    if (!target) return notFound();
    return new Response(readFileSync(target), {
      headers: {
        'Content-Type': CONTENT_TYPES[path.extname(target)] ?? 'application/octet-stream',
      },
    });
  };
}
