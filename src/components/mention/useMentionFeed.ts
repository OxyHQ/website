import { useLayoutEffect, useRef } from 'react';
import { useMotionValue, useTransform, type MotionValue } from 'framer-motion';

export function useMentionFeed(scroll: MotionValue<number>, animate = true) {
  const screen = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const distance = useMotionValue(0);
  const y = useTransform(() => -distance.get() * scroll.get());
  // Track the actual post offset, including on single-frame scroll jumps.
  const tabs = useTransform(
    y,
    (offset) => `translateY(max(calc(-1 * var(--story-height)), ${offset}px))`,
  );

  // Measure layout heights before the phone's entry rotation. ResizeObserver
  // also catches portrait changes, late font swaps and image decoding.
  useLayoutEffect(() => {
    const viewport = screen.current;
    const list = feed.current;
    if (!animate || !viewport || !list) return;
    const measure = () => {
      distance.set(Math.max(0, list.offsetHeight - viewport.clientHeight));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(list);
    measure();
    return () => observer.disconnect();
  }, [animate, distance]);

  return { screen, feed, y, tabs };
}
