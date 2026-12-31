import { useId, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { useTranslation } from '../../lib/i18n';
import { markBrand } from '../../lib/trademark';

// The threads share the same three crossing points. The title and links
// remain in normal flow, above the low centre of the drawing.
const threads = Array.from({ length: 40 }, (_, i) => {
  const t = i / 39;
  return `M-12 ${26 + 210 * t} C200 ${28 - 120 * t} 365 ${318 - 153 * t} 705 ${223 + 36 * t}
    S1165 ${63 - 110 * t} 1452 ${195 - 178 * t}`;
});

export default function CareersHero() {
  const id = useId();
  const { t } = useTranslation();
  const hero = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const scaleY = useTransform(scrollYProgress, [0, 1], [1, 0.42]);
  const [heroTitle, heroLead] = markBrand(
    'Mention',
    ...markBrand(
      'Oxy',
      'Careers at Oxy',
      'Help people choose what they see in Mention, how they sign in with Commons and who has access to their data.',
    ),
  );
  return (
    <section className="careers-hero" ref={hero}>
      <div className="container">
        <h1 className="text-hero">{heroTitle}</h1>
        <p className="text-intro">{heroLead}</p>
        <div className="careers-actions">
          <a href="#open-positions">
            {t('company.viewOpenRoles')}{' '}
            <RiArrowDownLine width={18} height={18} aria-hidden fill="currentColor" />
          </a>
          <a href="#how-we-work">How we work</a>
        </div>
      </div>
      <motion.svg
        className="careers-weave"
        viewBox="0 0 1440 280"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
        fill="none"
        style={reduced ? undefined : { scaleY, originY: 1 }}
      >
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1440" y2="0">
            <stop stopColor="var(--chart-3)" />
            <stop offset=".34" stopColor="var(--chart-6)" />
            <stop offset=".65" stopColor="var(--primary)" />
            <stop offset="1" stopColor="var(--chart-2)" />
          </linearGradient>
        </defs>
        <g stroke={`url(#${id})`}>
          {threads.map((d, i) => (
            <path
              key={d}
              d={d}
              strokeOpacity={0.5 + (0.5 * i) / (threads.length - 1)}
              pathLength="1"
            />
          ))}
        </g>
      </motion.svg>
    </section>
  );
}
