import { useEffect, useRef } from 'react';
import { type MotionValue, useInView, useMotionValue, useScroll } from 'framer-motion';
import { usePrefersReducedMotion } from '@oxy.so/bloom/hooks';
import CirculationRelief from './CirculationRelief';
import type { CoinPose } from './coinDesign';
import { CoinRelief, SignatureRelief } from './CoinRelief';

type SceneProps = { pose: CoinPose; progress?: MotionValue<number> };

function RotatingCoin({ pose, progress }: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { scrollYProgress } = useScroll({ target: canvas, offset: ['start end', 'end start'] });

  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    import('./coinScene')
      .then(({ mountCoin }) => {
        if (active && canvas.current)
          dispose = mountCoin(canvas.current, progress ?? scrollYProgress, pose);
      })
      .catch(() => {
        // Keep the relief visible if WebGL or the scene is unavailable.
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, [scrollYProgress, pose, progress]);

  return (
    <canvas
      ref={canvas}
      className="peer absolute inset-0 size-full opacity-0 data-[ready]:opacity-100"
    />
  );
}

export default function FairCoinSculpture({
  className,
  paused = false,
  pose = 'turn',
  progress,
}: {
  className: string;
  paused?: boolean;
  pose?: CoinPose;
  progress?: MotionValue<number>;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const nearby = useInView(slot, { margin: '320px 0px', once: true });
  const reduced = usePrefersReducedMotion();
  const still = useMotionValue(1);
  const moving = nearby && !paused && !reduced;

  return (
    <div ref={slot} aria-hidden="true" className={className}>
      {moving && <RotatingCoin pose={pose} progress={progress} />}
      <div className="size-full peer-data-[ready]:hidden">
        {pose === 'circulation' ? (
          <CirculationRelief progress={progress ?? still} still={paused || reduced} />
        ) : pose === 'signature' ? (
          <SignatureRelief />
        ) : (
          <CoinRelief />
        )}
      </div>
    </div>
  );
}
