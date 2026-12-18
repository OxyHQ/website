import { useId, useRef, type CSSProperties } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionStyle,
  type MotionValue,
} from 'framer-motion';
import './ContourArt.css';

// Each outline starts at the top centre and has eight matching cubic
// segments. All the contours share one path, including during a transition.
const shapes = {
  heart:
    'M0 -109 C54 -186 145 -185 184 -114 C206 -74 199 -25 174 11 C147 53 85 106 49 140 C28 160 13 173 0 173 C-13 173 -28 160 -49 140 C-85 106 -147 53 -174 11 C-199 -25 -206 -74 -184 -114 C-145 -185 -54 -186 0 -109 Z',
  shield:
    'M0 -180 C30 -180 95 -149 145 -131 C160 -125 165 -118 165 -99 C165 20 149 98 45 161 C23 174 12 181 0 181 C-12 181 -23 174 -45 161 C-149 98 -165 20 -165 -99 C-165 -118 -160 -125 -145 -131 C-95 -149 -30 -180 0 -180 Z',
  book: 'M0 -96 C39 -133 115 -160 166 -154 C185 -152 191 -141 191 -123 C191 -73 191 28 191 89 C191 132 116 77 0 161 C-116 77 -191 132 -191 89 C-191 28 -191 -73 -191 -123 C-191 -141 -185 -152 -166 -154 C-115 -160 -39 -133 0 -96 Z',
  // A petal for each of the eight commitments in the manifesto.
  bloom:
    'M0 -146 C89 -235 151 -171 103 -103 C204 -126 218 -28 146 0 C235 89 171 151 103 103 C126 204 28 218 0 146 C-89 235 -151 171 -103 103 C-204 126 -218 28 -146 0 C-235 -89 -171 -151 -103 -103 C-126 -204 -28 -218 0 -146 Z',
  ripple:
    'M0 -180 C50 -180 95 -160 127 -127 C160 -95 180 -50 180 0 C180 50 160 95 127 127 C95 160 50 180 0 180 C-50 180 -95 160 -127 127 C-160 95 -180 50 -180 0 C-180 -50 -160 -95 -127 -127 C-95 -160 -50 -180 0 -180 Z',
  diamond:
    'M0 -192 C24 -192 76 -125 102 -101 C128 -77 193 -25 193 0 C193 25 128 77 102 101 C76 125 24 192 0 192 C-24 192 -76 125 -102 101 C-128 77 -193 25 -193 0 C-193 -25 -128 -77 -102 -101 C-76 -125 -24 -192 0 -192 Z',
  spark:
    'M0 -202 C26 -202 33 -97 74 -70 C115 -43 200 -31 200 0 C200 31 115 43 74 70 C33 97 26 202 0 202 C-26 202 -33 97 -74 70 C-115 43 -200 31 -200 0 C-200 -31 -115 -43 -74 -70 C-33 -97 -26 -202 0 -202 Z',
};

export function BloomPath({ id }: { id: string }) {
  return <path id={id} d={shapes.bloom} />;
}

export type ContourShape = keyof typeof shapes;
const contours = (count: number) => Array.from({ length: count }, (_, i) => i / (count - 1));
const full = contours(38);
const small = contours(21);

// Slightly wider spacing keeps the moving strokes distinct on a small display.
const story = contours(26);
const ink = {
  bloom: ['--chart-2', '--chart-6', '--primary'],
  heart: ['--chart-3', '--chart-2', '--chart-6'],
  shield: ['--chart-9', '--chart-5', '--chart-1'],
  book: ['--chart-6', '--chart-1', '--chart-5'],
} as const;

type StoryShape = keyof typeof ink;

function useInk(position: MotionValue<number>, sequence: readonly StoryShape[], stop: number) {
  return useTransform(position, (value) => {
    const from = Math.floor(value);
    const first = ink[sequence[from]][stop];
    const next = sequence[from + 1];
    if (!next || value === from) return `var(${first})`;
    return `color-mix(in srgb, var(${first}), var(${ink[next][stop]}) ${(value - from) * 100}%)`;
  });
}

/** The sticky drawing has one timeline. Never re-key the SVG, change its
 * palette at a threshold, or measure scroll relative to the pinned box. */
export function ContourSequence({
  sequence,
  position,
}: {
  sequence: readonly StoryShape[];
  position: MotionValue<number>;
}) {
  const outline = useTransform(
    position,
    sequence.map((_, i) => i),
    sequence.map((shape) => shapes[shape]),
  );
  const start = useInk(position, sequence, 0);
  const mid = useInk(position, sequence, 1);
  const end = useInk(position, sequence, 2);
  return (
    <motion.div
      className="oxy-contour oxy-contour-sequence"
      aria-hidden="true"
      style={{ '--ink-start': start, '--ink-mid': mid, '--ink-end': end } as MotionStyle}
    >
      <Drawing path={outline} rings={story} width={3.1} />
    </motion.div>
  );
}

export default function ContourArt({
  shape,
  compact = false,
  className = '',
}: {
  shape: ContourShape;
  compact?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const path = shapes[shape];
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { margin: '80px' });
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  // One continuous input for the entire stack. The outlines move at different
  // rates without re-rendering React or restarting their idle motion on scroll.
  const turn = useTransform(scrollYProgress, [0, 1], [-1.6, 1.6]);
  return (
    <motion.div
      ref={ref}
      className={`oxy-contour ${className}`}
      aria-hidden="true"
      data-shape={shape}
      data-in-view={visible}
      style={reduce ? undefined : ({ '--contour-scroll': turn } as MotionStyle)}
    >
      <Drawing
        path={path}
        rings={compact ? small : full}
        width={compact ? 4 : 2.35}
        reduced={reduce}
      />
    </motion.div>
  );
}

function Drawing({
  path,
  rings,
  width,
  reduced,
}: {
  path: string | MotionValue<string>;
  rings: number[];
  width: number;
  reduced?: boolean | null;
}) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="-250 -225 500 450" fill="none">
      <defs>
        <motion.path
          id={`${id}-path`}
          d={path}
          initial={false}
          animate={typeof path === 'string' ? { d: path } : undefined}
          transition={{ duration: reduced ? 0 : 0.65, ease: [0.65, 0, 0.2, 1] }}
        />
        <linearGradient id={`${id}-ink`} x1="0" y1="0" x2="1" y2="0.7">
          <stop stopColor="var(--ink-start)" />
          <stop offset=".48" stopColor="var(--ink-mid)" />
          <stop offset="1" stopColor="var(--ink-end)" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id}-ink)`} strokeLinejoin="round">
        {rings.map((depth) => {
          const scale = 1 - depth * 0.78;
          return (
            <g key={depth} style={{ '--twist': `${depth * 32 - 9}deg` } as CSSProperties}>
              <use
                href={`#${id}-path`}
                transform={`rotate(${-12 + depth * 40}) translate(${depth * 34} ${depth * -32}) scale(${scale})`}
                strokeWidth={width / scale}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** Shared cover for the illustrated cards. The surrounding card owns hover and focus. */
export function ContourCover({ shape, theme }: { shape: ContourShape; theme: string }) {
  return (
    <div className={`${theme} oxy-contour-cover`} aria-hidden="true">
      <ContourArt shape={shape} compact />
    </div>
  );
}
