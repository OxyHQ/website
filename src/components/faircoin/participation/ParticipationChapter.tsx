import { useRef, useId } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { Link } from '../../../lib/navigation';
import { useTranslation } from '../../../lib/i18n';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import { StillOrbit } from '../coin/CirculationRelief';
import { slotShape } from '../coin/coinDesign';

export function ParticipationChapter({ moving }: { moving: boolean }) {
  const { t } = useTranslation();
  const {
    landing: { pilot },
  } = useFairCoinCopy();
  const href = useFairCoinHref();
  return (
    <section
      id="participation"
      aria-labelledby="participation-title"
      className="currency-project layout-px-bleed"
    >
      {!moving && <StillOrbit />}
      <div className="currency-invitation">
        <h2 id="participation-title" className="text-page">
          {pilot.title}
        </h2>
        <p className="text-intro">{pilot.body}</p>
        <p className="text-body-md">{t('faircoinParticipation.state')}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link className="currency-action" to={href('/participate/')}>
            {t('faircoinParticipation.propose')}
          </Link>
          <Link className="currency-more" to={href('/pilot/')}>
            {t('faircoinParticipation.how')}
            <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// Unfold the two-slot drawing into the layers of a die.
const layers = Array.from({ length: 12 }, (_, index) => index - 5.5);
function OpenDie({ paused }: { paused: boolean }) {
  const id = useId();
  const drawing = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: drawing, offset: ['start end', 'end start'] });
  const spread = useTransform(scrollYProgress, [0, 0.55, 1], [0, 1, 0.38]);
  const { angle, dx, dy, width, height, corner } = slotShape;
  return (
    <div ref={drawing} className="currency-die" aria-hidden="true">
      <svg aria-hidden="true" className="w-full" viewBox="-165 -165 330 330">
        <defs>
          <g id={id} stroke="currentColor" strokeWidth="1.35" fill="var(--ring)">
            <circle r="105" />
            {[-1, 1].map((side) => (
              <g
                key={side}
                transform={`translate(${-105 * dx * side} ${-105 * dy * side}) rotate(${-angle})`}
              >
                <rect
                  x={-52.5 * width}
                  y={-52.5 * height}
                  width={105 * width}
                  height={105 * height}
                  rx={105 * corner}
                  fill="currentColor"
                />
              </g>
            ))}
          </g>
        </defs>
        {layers.map((depth) => (
          <Leaf key={depth} die={id} depth={depth} spread={spread} paused={paused} />
        ))}
      </svg>
    </div>
  );
}

function Leaf({
  die,
  depth,
  spread,
  paused,
}: {
  die: string;
  depth: number;
  spread: MotionValue<number>;
  paused: boolean;
}) {
  const x = useTransform(spread, (v) => -10 * depth * v);
  const y = useTransform(spread, (v) => 6 * depth * v);
  const rotate = useTransform(spread, (v) => 4 * depth * v);
  return (
    <motion.use
      href={`#${die}`}
      style={paused ? { x: -10 * depth, y: 6 * depth, rotate: 4 * depth } : { x, y, rotate }}
    />
  );
}

export function OpenSource({ paused }: { paused: boolean }) {
  const {
    landing: { community },
  } = useFairCoinCopy();
  return (
    <section
      className="faircoin-editorial-green currency-code layout-px-bleed bg-ring text-primary-foreground"
      id="community"
    >
      <OpenDie paused={paused} />
      <div>
        <h2 className="text-page">{community.title}</h2>
        <p className="text-intro">{community.body}</p>
        <a className="currency-more" href="https://github.com/FairCoinOfficial">
          {community.cta}
          <RiArrowRightUpLine width={20} height={20} aria-hidden fill="currentColor" />
        </a>
      </div>
    </section>
  );
}
