import { useLayoutEffect, useRef } from 'react';
import { smoothStep } from './tour';
import { useMotionValue, useTransform, type MotionValue } from 'framer-motion';

// The phone keeps rising after the pen lands. Both use the same pose, even
// when scrolling backwards or jumping straight into the middle of the scene.
function phonePose(progress: number) {
  const remaining = 1 - Math.min(1, Math.max(0, (progress - 0.066) / 0.234));
  const tilt = 1 - smoothStep(0.065, 0.325, progress);
  return { x: -0.1 * tilt, y: 1.05 * remaining ** 3, angle: -5 * tilt };
}

export function useMentionEntrance(progress: MotionValue<number>, animate: boolean) {
  const stage = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const toolbarMark = useRef<HTMLElement>(null);
  const bounds = useMotionValue<{
    height: number;
    width: number;
    startY: number;
    localX: number;
    localY: number;
    scale: number;
  } | null>(null);

  useLayoutEffect(() => {
    const root = stage.current;
    const title = heading.current;
    const mark = toolbarMark.current;
    const phone = mark?.closest<HTMLElement>('[data-mention-phone]');
    if (!animate || !root || !title || !mark || !phone) return;

    const measure = () => {
      // Undo the phone's rotation once per resize, even halfway through a
      // scroll. Using the two centres includes the toolbar's own CSS offsets.
      const target = mark.getBoundingClientRect();
      const frame = phone.getBoundingClientRect();
      const style = getComputedStyle(phone);
      const pose = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
      const local = pose.inverse().transformPoint({
        x: (target.left + target.right - frame.left - frame.right) / 2,
        y: (target.top + target.bottom - frame.top - frame.bottom) / 2,
        w: 0,
      });
      const box = title.getBoundingClientRect();
      const screen = root.getBoundingClientRect();
      bounds.set({
        height: screen.height,
        width: Number.parseFloat(style.width),
        startY: box.top + box.height / 2 - screen.top - screen.height / 2,
        localX: local.x,
        localY: local.y,
        scale: Number.parseFloat(getComputedStyle(mark).width) / box.height,
      });
    };
    const observer = new ResizeObserver(measure);
    for (const element of [root, phone, mark, title, title.parentElement]) {
      if (element) observer.observe(element);
    }
    measure();
    // An immediate swipe can outrun the pen. Accelerate the remaining ink
    // once, then complete it before it reaches the phone's bezel.
    let accelerated = false;
    const stop = progress.on('change', (p) => {
      if (p < 0.035 || (accelerated && p < 0.18)) return;
      const writing = title
        .getAnimations({ subtree: true })
        .filter(
          (animation) => animation instanceof CSSAnimation && animation.playState === 'running',
        );
      for (const stroke of writing) {
        if (p >= 0.18) stroke.finish();
        else stroke.updatePlaybackRate(3);
      }
      accelerated = true;
      if (!writing.length || p >= 0.18) queueMicrotask(stop);
    });
    return () => {
      stop();
      observer.disconnect();
    };
  }, [animate, bounds, progress]);

  const device = useTransform(progress, (p) => {
    if (p >= 0.9) {
      const t = smoothStep(0.905, 0.98, p) * (1 - smoothStep(3.45, 3.61, p));
      return `translate3d(calc(var(--tour-x) * ${t}), calc(var(--tour-y) * ${t}), 0) scale(calc(1 - var(--tour-shrink) * ${t}))`;
    }
    const { x, y, angle } = phonePose(p);
    return `translate3d(${100 * x}%, ${100 * y}svh, 0) rotate(${angle}deg)`;
  });
  const flight = useTransform(() => {
    const p = progress.get();
    const box = bounds.get();
    if (!box || p <= 0 || p >= 0.25) return 'none';
    // Aim at the landing point, not the incoming phone below the fold.
    // Match the toolbar velocity during the last few frames of the handoff.
    const landing = 0.225;
    const pose = landing + (p - landing) * smoothStep(0.165, landing, p);
    const { x, y, angle } = phonePose(pose);
    const radians = (angle * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const dx = x * box.width + cos * box.localX - sin * box.localY;
    const dy = y * box.height + sin * box.localX + cos * box.localY - box.startY;
    const travel = smoothStep(0.025, landing, p);
    const top = travel * dy;
    const scale = 1 + travel * (box.scale - 1);
    return `translate3d(${travel * dx}px, ${top}px, 0) rotate(${angle * travel}deg) scale(${scale})`;
  });
  const ink = useTransform(progress, [0.225, 0.246], [1, 0]);
  const docked = useTransform(progress, [0.222, 0.225], [0, 1]);
  const visibility = useTransform(progress, (p) => (p >= 0.246 ? 'hidden' : 'visible'));
  return { stage, heading, toolbarMark, device, flight, ink, docked, visibility };
}
