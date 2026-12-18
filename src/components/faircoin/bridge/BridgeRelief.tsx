import { useId } from 'react';
import { motion, type MotionValue, useMotionTemplate, useTransform } from 'framer-motion';

const lime = 'var(--bridge-lime, var(--vivid))';
const arch = 'M0 308H538V650H512V591a243 243 0 0 0-486 0v59H0Z';
const mark = 'M-70 -31L61 -54L64 -27L-67 -4ZM-64 27L67 4L70 31L-61 54Z';

/** The server-rendered relief stays on screen when WebGL is unavailable. */
export default function BridgeRelief({ progress }: { progress: MotionValue<number> }) {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  // Match the orthographic camera's two turns, keeping the rim inside narrow screens.
  const travel = useTransform(progress, [0, 1], [-1, 1]);
  const pan = useMotionTemplate`translateX(calc(${travel} * max(0px, min(18cqw, 60.75cqh, 50cqw - 28cqh))))`;
  const deck = useTransform(travel, (value) => -value * 234 * Math.PI);
  const rotate = useTransform(progress, [0, 1], [0, 720]);

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden [container-type:size]">
      <motion.svg
        className="size-full overflow-visible"
        style={{ transform: pan }}
        viewBox="-2000 0 4000 500"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${id}-stone`} x2="0" y2="1">
            <stop stopColor="var(--border)" />
            <stop offset=".09" stopColor="var(--background)" />
            <stop offset=".65" stopColor="var(--card)" />
          </linearGradient>
          <linearGradient id={`${id}-vault`} x2=".35" y2="1">
            <stop stopColor="var(--foreground)" />
            <stop offset=".48" stopColor="var(--muted-foreground)" />
            <stop offset="1" stopColor="var(--muted)" />
          </linearGradient>
          <pattern id={`${id}-span`} width="538" height="660" patternUnits="userSpaceOnUse">
            <path d={arch} fill={paint('stone')} />
            <path
              d="M22 650V591a247 247 0 0 1 494 0v59"
              fill="none"
              stroke="var(--primary-foreground)"
              strokeWidth="4"
            />
          </pattern>
          <pattern id={`${id}-depth`} width="538" height="660" patternUnits="userSpaceOnUse">
            <path d={arch} fill={paint('vault')} />
          </pattern>
          <radialGradient id={`${id}-shadow`}>
            <stop stopColor="var(--foreground)" stopOpacity=".64" />
            <stop offset="1" stopColor="var(--foreground)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-edge`} x2=".7" y2="1">
            <stop stopColor="var(--primary-foreground)" />
            <stop offset=".25" stopColor={lime} />
            <stop offset=".7" stopColor="var(--primary)" />
            <stop offset="1" stopColor="var(--foreground)" />
          </linearGradient>
          <radialGradient id={`${id}-face`} cx=".27" cy=".15" r="1">
            <stop stopColor="var(--card)" />
            <stop offset=".42" stopColor={lime} />
            <stop offset=".83" stopColor={lime} />
            <stop offset="1" stopColor="var(--primary)" />
          </radialGradient>
        </defs>
        <g transform="rotate(-1.6 0 277)">
          <motion.g style={{ x: deck }}>
            <rect
              x="-3800"
              y="255"
              width="7600"
              height="355"
              fill={paint('depth')}
              transform="translate(42 -57)"
            />
            <rect x="-3800" y="308" width="7600" height="335" fill={paint('span')} />
          </motion.g>
          <path d="M-3000 247H3000V309H-3000Z" fill="var(--primary-foreground)" />
          <path d="M-3000 309H3000" stroke="var(--muted)" strokeWidth="5" />
          <g>
            <ellipse cx="34" cy="278" rx="112" ry="13" fill={paint('shadow')} />
            <ellipse cy="277" rx="34" ry="4" fill={paint('shadow')} />
            <g transform="translate(-5 160) scale(.96 1.045)">
              <circle cx="12" r="112" fill={paint('edge')} />
              <circle
                cx="6"
                r="106"
                fill="none"
                stroke="var(--foreground)"
                strokeWidth="12"
                strokeOpacity=".39"
                strokeDasharray="1.5 3.7"
              />
              <circle r="112" fill={paint('edge')} />
              <circle r="107" fill={paint('face')} />
              <circle r="98" fill={paint('edge')} />
              <circle r="95" fill={paint('face')} />
              <motion.g style={{ rotate }}>
                <path d={mark} transform="translate(1 3)" fill="var(--primary)" />
                <path d={mark} fill="var(--foreground)" />
              </motion.g>
            </g>
          </g>
        </g>
      </motion.svg>
    </div>
  );
}
