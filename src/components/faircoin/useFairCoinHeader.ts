import { useEffect } from 'react';
import { useSceneAnchor } from '../../hooks/useSceneAnchor';

/** Switch the transparent header where it actually crosses each dark region. */
export function useFairCoinHeader(onToneChange: (dark: boolean) => void) {
  const page = useSceneAnchor<HTMLDivElement>();
  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // BrandScope can replace its children after the first render. Read
        // the current sections, including any that were mounted lazily.
        const dark = Array.from(page.current?.querySelectorAll('[data-faircoin-dark]') ?? []);
        onToneChange(
          dark.some((section) => {
            const { top, bottom } = section.getBoundingClientRect();
            return top <= 28 && bottom > 28;
          }),
        );
      });
    };
    const resize = new ResizeObserver(update);
    if (page.current) resize.observe(page.current);
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [onToneChange, page]);
  return page;
}
