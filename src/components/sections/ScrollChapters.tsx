import { useRef, useState, type ReactNode, type CSSProperties } from 'react';
import {
  motion,
  type MotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'framer-motion';
import { useMediaQuery } from '../../hooks/useMediaQuery';

interface Chapter {
  title: string;
  body: ReactNode;
  artwork: ReactNode;
}

// A chapter stays still while its text is central. On either side of that
// reading interval the outgoing picture recedes and the next one covers it.
// Keep these values on the motion layer so reversing direction is continuous.
function Scene({
  index,
  count,
  progress,
  artwork,
}: {
  index: number;
  count: number;
  progress: MotionValue<number>;
  artwork: ReactNode;
}) {
  const phase = useTransform(progress, (value) => {
    const position = value * count - index;
    if (index === 0 && position <= 0.5) return 0.5;
    if (index === count - 1 && position >= 0.5) return 0.5;
    return position;
  });
  const opacity = useTransform(phase, [-0.21, 0.17, 1.08, 1.24], [0, 1, 1, 0]);
  const scale = useTransform(phase, [-0.21, 0.17, 0.78, 1.24], [0.965, 1, 1, 0.89]);
  const y = useTransform(phase, [-0.21, 0.17, 0.78, 1.24], ['12%', '0%', '0%', '-5%']);
  return (
    <motion.div aria-hidden="true" className="oxy-chapter-art" style={{ opacity, scale, y }}>
      {artwork}
    </motion.div>
  );
}

/**
 * Each illustration follows its text in reading order. Only wide, tall screens
 * with motion enabled overlay the illustrations in one sticky space. The
 * pictures are decorative; controls and essential copy belong in the body.
 */
export default function ScrollChapters({ chapters }: { chapters: readonly Chapter[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const staged = useMediaQuery(
    '(min-width: 56rem) and (min-height: 38rem) and (prefers-reduced-motion: no-preference)',
  );
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ['start center', 'end center'],
  });
  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    if (staged)
      setActive(Math.max(0, Math.min(chapters.length - 1, Math.floor(progress * chapters.length))));
  });
  return (
    <div
      ref={track}
      className="oxy-chapters"
      data-staged={staged}
      style={{ '--chapter-count': chapters.length } as CSSProperties}
    >
      {chapters.map(({ title, body, artwork }, index) => (
        <div key={title} className="oxy-chapter" data-active={!staged || index === active}>
          <div className="oxy-chapter-copy">
            <h3 className="text-heading-responsive-md text-balance">{title}</h3>
            <div className="mt-5 max-w-[40ch] text-pretty text-lg leading-relaxed md:text-xl">
              {body}
            </div>
          </div>
          {staged ? (
            <Scene
              index={index}
              count={chapters.length}
              progress={scrollYProgress}
              artwork={artwork}
            />
          ) : (
            <div aria-hidden="true" className="oxy-chapter-art">
              {artwork}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
