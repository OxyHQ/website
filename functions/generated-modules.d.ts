/**
 * The modules `bun run build` generates, declared so a checkout that has not
 * built them still typechecks. A wildcard, because TypeScript prefers the real
 * file over an exact declaration but falls back to a pattern for one it cannot
 * type.
 */
declare module '*/newsroom-edge.generated.js' {
  export function renderNewsroomPostPage(
    request: import('../src/ssr/newsroomEdge').NewsroomEdgeRequest,
  ): Promise<string>;
  export function renderHelpArticlePage(
    request: import('../src/ssr/newsroomEdge').HelpEdgeRequest,
  ): Promise<string>;
}
