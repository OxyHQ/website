import type { HelpEdgeRequest, NewsroomEdgeRequest } from '../src/ssr/newsroomEdge';

export interface NewsroomEdgeRenderer {
  renderNewsroomPostPage(request: NewsroomEdgeRequest): Promise<string>;
  renderHelpArticlePage(request: HelpEdgeRequest): Promise<string>;
}

/**
 * The Newsroom renderer `scripts/build-newsroom-edge.ts` bundles.
 *
 * Imported when a request needs it, not at startup: every request to oxy.so
 * passes through the middleware and a post nobody has published since the
 * deploy is a rare one, so the renderer's two megabytes are only evaluated
 * here. Wrangler still bundles the file, and fails the deploy if it was never
 * built, rather than shipping a middleware that silently serves the shell.
 */
export async function loadNewsroomEdgeRenderer(): Promise<NewsroomEdgeRenderer> {
  return import('../dist-edge/newsroom-edge.generated.js');
}
