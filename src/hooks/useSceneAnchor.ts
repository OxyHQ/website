import { useEffect, useRef } from 'react';

/** Restore direct links once the scroll scene above has taken its full height. */
export function useSceneAnchor<T extends HTMLElement>() {
  const section = useRef<T>(null);
  useEffect(() => {
    if (!window.location.hash) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target && section.current?.contains(target)) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return section;
}
