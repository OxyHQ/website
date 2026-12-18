import { useEffect, useRef } from 'react';
import type { MotionValue } from 'framer-motion';
import BridgeRelief from './BridgeRelief';

export default function BridgeLandscape({
  className,
  progress,
  enabled = true,
}: {
  className: string;
  progress: MotionValue<number>;
  enabled?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let dispose: (() => void) | undefined;
    // The relief is also the first paint, so the scene never blocks navigation.
    import('./bridgeScene')
      .then(({ mountBridge }) => {
        if (active && canvas.current) dispose = mountBridge(canvas.current, progress);
      })
      .catch(() => {
        /* The inline illustration also works without WebGL. */
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, [enabled, progress]);

  return (
    <div aria-hidden="true" data-bridge-landscape className={className}>
      <canvas
        ref={canvas}
        className="absolute inset-0 size-full opacity-0 data-[ready]:opacity-100 [&[data-ready]+div]:invisible"
      />
      <BridgeRelief progress={progress} />
    </div>
  );
}
