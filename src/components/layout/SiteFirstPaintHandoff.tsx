import { useInsertionEffect, useLayoutEffect } from 'react';

/** Switch from the real HTML view before the first committed app frame. */
export function SiteFirstPaintHandoff() {
  useInsertionEffect(() => {
    // This component precedes the routes in the same Suspense boundary.
    // Remove the tags in that commit before React hoists the live metadata.
    // A layout effect is too late: React 19 can adopt matching existing tags.
    for (const tag of document.head.querySelectorAll('[data-static-seo]')) tag.remove();
  }, []);

  useLayoutEffect(() => {
    const firstPaint = document.querySelector('[data-site-first-paint]');
    const root = document.getElementById('root');

    if (!firstPaint) {
      document.documentElement.removeAttribute('data-site-boot');
      return;
    }
    const finish = () => {
      firstPaint.remove();
      document.documentElement.removeAttribute('data-site-boot');
      document.getElementById('newsroom-first-paint-style')?.remove();
      root?.removeAttribute('inert');
      // The browser may have reached an anchor in the static view before
      // React mounted. Transfer that destination to the now-visible route.
      const fragment = window.location.hash.slice(1);
      if (!fragment) return;
      let id = fragment;
      try {
        id = decodeURIComponent(fragment);
      } catch {
        // A malformed escape can still be a literal element ID.
      }
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    const bodyIsLoading = () => root?.querySelector('[data-route-body-loading]');
    if (!root || !bodyIsLoading()) {
      finish();
      return;
    }

    // A prose route can resolve its outer chunk before the article. Keep
    // the opening surface (or an already matching article) until both commit.
    const observer = new MutationObserver(() => {
      if (!bodyIsLoading()) {
        observer.disconnect();
        finish();
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}
