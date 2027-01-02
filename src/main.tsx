// Polyfill: some libraries (react-native-web animated) expect Node's `global`
if (
  typeof globalThis !== 'undefined' &&
  typeof (globalThis as Record<string, unknown>).global === 'undefined'
) {
  (globalThis as Record<string, unknown>).global = globalThis;
}

const __BUILD_TAG = '2026-04-16T11:00:00Z';
(globalThis as Record<string, unknown>).__BUILD_TAG = __BUILD_TAG;

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import './index.css';
import { initTheme } from './theme';
import App from './App.tsx';
import { queryClient } from './api/queryClient';
import { seedNewsroomBootstrap } from './lib/newsroom-bootstrap';
import { seedHelpBootstrap } from './lib/help-bootstrap';
import { preloadNewsroomPostRoute } from './lib/route-preload';
import { loadLocaleDictionary } from './lib/i18n/dictionaries';
import { resolveInitialLocale } from './lib/i18n/locale-preference';
import { DEFAULT_LOCALE } from './lib/i18n/types';

// An already-open tab can request a lazy chunk from the previous deployment
// after Cloudflare has atomically switched the site to the new asset set. Vite
// reports that specific case before the route boundary sees it; reload once
// for each failed asset so the tab picks up the matching HTML and manifest.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const payload = (event as Event & { payload?: unknown }).payload;
  const failedAsset = payload instanceof Error ? payload.message : String(payload);
  const reloadKey = 'oxy:last-failed-deploy-asset';
  if (sessionStorage.getItem(reloadKey) === failedAsset) return;
  sessionStorage.setItem(reloadKey, failedAsset);
  window.location.reload();
});

// Apply saved color preset + dark/light mode before first render
initTheme();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');
// The build serves the page's content inside #root. React clears its container
// on the first commit, which may be a loading boundary, so that content steps
// out beside the root, together with any opening surface in front of it.
// `SiteFirstPaintHandoff` removes both once the requested route has painted.
const firstPaint = rootElement.querySelector(':scope > [data-site-first-paint]');
if (firstPaint) {
  rootElement.before(firstPaint);
  rootElement.inert = true;
}

const pathname = window.location.pathname;
const locale = resolveInitialLocale(pathname);
const localeReady =
  locale !== DEFAULT_LOCALE && !/^\/admin(?:\/|$)/i.test(pathname)
    ? loadLocaleDictionary(locale)
    : undefined;

// The Newsroom index and direct article requests carry inert build-time data.
// Seed it before React's first render so the index does not wait on the list
// API and a direct article never regresses from readable prose to a loader.
seedNewsroomBootstrap(queryClient);
seedHelpBootstrap(queryClient);
if (/^\/(?:[a-z]{2}\/)?newsroom\/[^/]+\/?$/.test(pathname)) {
  try {
    await preloadNewsroomPostRoute();
  } catch {
    // React's route boundary owns the visible failure state. The static article
    // has remained readable up to this point, so a failed speculative preload
    // must not stop the app from attempting its normal render.
  }
}
if (localeReady) await localeReady;

createRoot(rootElement).render(
  <StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </StrictMode>,
);
