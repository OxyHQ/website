/** Everything `scripts/prerender.ts` loads from the app, as one SSR bundle. */
import './lib/shims/server-frames';
export * from './entry-server';
export { renderPage } from './entry-pages';
export type { RenderedPage } from './entry-pages';
