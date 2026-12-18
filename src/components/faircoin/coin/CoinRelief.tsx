import { useId } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import { fairCoinDies, finish, slotShape } from './coinDesign';

const slots = [-1, 1].map((side) => {
  const w = slotShape.width * 112;
  const h = slotShape.height * 112;
  const x = -slotShape.dx * side * 112;
  const y = -slotShape.dy * side * 112;
  return {
    side,
    x,
    y,
    w,
    h,
    rx: 112 * slotShape.corner,
    transform: `rotate(${-slotShape.angle} ${x} ${y})`,
  };
});

export function CoinRelief({ rotate }: { rotate?: MotionValue<number> }) {
  const id = useId();
  return (
    <svg className="size-full" viewBox="-119 -119 238 238" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-enamel`} x1=".3" y1="0" x2=".6" y2="1">
          <stop stopColor={finish.beam} />
          <stop offset=".46" stopColor={finish.field} />
          <stop offset="1" stopColor={finish.enamel} />
        </linearGradient>
        <radialGradient id={`${id}-rim`}>
          <stop offset=".87" stopColor={finish.rim} stopOpacity="0" />
          <stop offset=".98" stopColor={finish.beam} />
          <stop offset="1" stopColor={finish.enamel} />
        </radialGradient>
        <mask
          id={`${id}-slots`}
          maskUnits="userSpaceOnUse"
          x="-113"
          y="-113"
          width="226"
          height="226"
        >
          <circle r="112" fill="white" />
          {slots.map(({ side, x, y, w, h, rx, transform }) => (
            <rect
              key={side}
              x={x - w / 2}
              y={y - h / 2}
              width={w}
              height={h}
              rx={rx}
              transform={transform}
              fill="black"
            />
          ))}
        </mask>
      </defs>
      <motion.g style={{ rotate, transformOrigin: 'center', transformBox: 'view-box' }}>
        <g mask={`url(#${id}-slots)`}>
          <circle r="112" fill={`url(#${id}-enamel)`} />
          <circle r="112" fill={`url(#${id}-rim)`} />
          {slots.map(({ side, x, y, w, h, rx, transform }) => (
            <rect
              key={side}
              x={x - w / 2}
              y={y - h / 2}
              width={w}
              height={h}
              rx={rx}
              transform={transform}
              fill="none"
              stroke={finish.beam}
              strokeWidth="4"
            />
          ))}
        </g>
      </motion.g>
    </svg>
  );
}

export function SignatureRelief() {
  const id = useId();
  return (
    <svg viewBox="0 110 640 420" className="size-full" aria-hidden="true" focusable="false">
      {fairCoinDies.map(({ outline, base, light }, i) => {
        const path =
          outline
            .map(
              (pt, j) =>
                (j === 0 ? 'M' : pt.length === 2 ? 'L' : pt.length === 4 ? 'Q' : 'C') +
                pt.join(' '),
            )
            .join('') + 'Z';
        return (
          <g key={base}>
            <linearGradient id={`${id}-inlay${i}`} x2=".65" y2="1">
              <stop stopColor={light} />
              <stop offset=".4" stopColor={base} />
              <stop offset=".72" stopColor={light} />
              <stop offset="1" stopColor={base} />
            </linearGradient>
            <path
              d={path}
              strokeLinejoin="round"
              strokeWidth="6"
              stroke={light}
              fill={`url(#${id}-inlay${i})`}
            />
          </g>
        );
      })}
    </svg>
  );
}
