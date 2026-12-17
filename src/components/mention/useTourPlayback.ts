import { useLayoutEffect } from 'react';
import { cancelFrame, frame, useMotionValue, type MotionValue } from 'framer-motion';
import { advanceTour, tourDestination, TOUR_LENGTH } from './tour';

export function useTourPlayback(scroll: MotionValue<number>, animate: boolean) {
  const playhead = useMotionValue(0);
  useLayoutEffect(() => {
    if (!animate) return;
    let input = scroll.get() * TOUR_LENGTH;
    let target = tourDestination(input, input);
    playhead.set(target);

    function advance({ delta }: { delta: number }) {
      const next = advanceTour(playhead.get(), target, input, delta);
      playhead.set(next);
      if (next !== target) frame.update(advance);
    }

    const unsubscribe = scroll.on('change', (fraction) => {
      const next = fraction * TOUR_LENGTH;
      const jump = Math.abs(next - input) > 0.65;
      input = next;
      const destination = tourDestination(input, target);
      if (destination === target) return;
      target = destination;
      const current = playhead.get();
      // Keep native tracking on the signature, feed and full-bleed finale.
      // Direct links, scrollbar jumps and history restoration seek immediately.
      if (
        jump ||
        input < 0.82 ||
        input > 3.59 ||
        (input <= 0.905 && current <= 0.905) ||
        (input >= 3.44 && current >= 3.44)
      ) {
        cancelFrame(advance);
        playhead.set(target);
      } else {
        frame.update(advance);
      }
    });
    return () => {
      unsubscribe();
      cancelFrame(advance);
    };
  }, [animate, playhead, scroll]);
  return playhead;
}
