import { useLayoutEffect, useRef } from 'react';

/** Restore the live scene even when the initial fragment matched the static HTML. */
export function useSceneAnchor<T extends HTMLElement>() {
  const section = useRef<T>(null);
  useLayoutEffect(() => {
    const root = section.current;
    const { hash } = window.location;
    if (!hash || !root) return;
    const selector = '#' + CSS.escape(hash.slice(1));
    const align = () => {
      const target = root.id === hash.slice(1) ? root : root.querySelector(selector);
      target?.scrollIntoView({ behavior: 'instant', block: 'start' });
    };
    // Position before paint. The handset, announcement and webfonts above
    // the chapter can still change its offset during the first layout.
    align();
    const controller = new AbortController();
    const { signal } = controller;
    const stop = () => controller.abort();
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange']) {
      window.addEventListener(event, stop, { signal, passive: true });
    }
    const frame = requestAnimationFrame(async () => {
      await document.fonts.ready;
      if (!signal.aborted && window.location.hash === hash && root.isConnected) align();
      stop();
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);
  return section;
}
