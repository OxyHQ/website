import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useId, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import { BloomPath } from '../brand/ContourArt';
import './HomeInvitation.css';

// The same eight petals as the manifesto, arranged in two layers.
// Coordinates are the centre of the blossom, not its roots.
const flowers = [
  { x: 20, y: 284, size: 74, ink: 2, tilt: -1 },
  { x: 139, y: 118, size: 110, ink: 1, tilt: 1 },
  { x: 331, y: 242, size: 64, ink: 7, tilt: -1 },
  { x: 486, y: 356, size: 54, ink: 6, tilt: 1 },
  { x: 1013, y: 320, size: 56, ink: 1, tilt: -1 },
  { x: 1172, y: 203, size: 90, ink: 6, tilt: 1 },
  { x: 1379, y: 97, size: 118, ink: 7, tilt: -1 },
] as const;
const nearFlowers = [
  { x: 213, y: 351, size: 88, ink: 6, tilt: -1 },
  { x: 602, y: 405, size: 47, ink: 1, tilt: 1 },
  { x: 826, y: 380, size: 56, ink: 7, tilt: -1 },
  { x: 1115, y: 408, size: 45, ink: 2, tilt: 1 },
  { x: 1319, y: 336, size: 103, ink: 1, tilt: 1 },
] as const;

function Garden() {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end 55%'] });
  const far = useTransform(scrollYProgress, [0, 0.78, 1], [94, 0, -8]);
  const near = useTransform(scrollYProgress, [0, 0.85, 1], [150, 0, -18]);
  const clockwise = useTransform(scrollYProgress, [0, 1], [-42, 16]);
  const counter = useTransform(clockwise, (angle) => -angle);

  function plant({ x, y, size, ink, tilt }: (typeof flowers | typeof nearFlowers)[number]) {
    const foot = 510 - y;
    return (
      <g key={x} transform={`translate(${x} ${y})`}>
        <g transform={`scale(${tilt} 1)`} fill="var(--leaf)">
          <path
            d={`M0 0 Q-26 ${foot * 0.56} 58 ${foot}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={size * 0.085}
          />
          <use
            href={`#${id}-leaf`}
            transform={`translate(-5 ${size * 1.65}) scale(${size / 90})`}
          />
          <use
            href={`#${id}-leaf`}
            transform={`translate(9 ${size * 2.25}) scale(${-size / 72} ${size / 72})`}
          />
        </g>
        <g transform={`scale(${size / 195})`} fill={`var(--chart-${ink})`}>
          <motion.g
            style={
              reduced
                ? undefined
                : { rotate: tilt > 0 ? clockwise : counter, transformOrigin: '0px 0px' }
            }
          >
            <use href={`#${id}-flower`} />
            <use
              href={`#${id}-flower`}
              transform="rotate(15) scale(.76)"
              fill="var(--background)"
              opacity=".26"
            />
            <use href={`#${id}-flower`} transform="rotate(29) scale(.53)" />
            <circle r="51" fill="var(--background)" />
          </motion.g>
        </g>
      </g>
    );
  }
  return (
    <div ref={ref} className="home-garden" aria-hidden="true">
      <svg aria-hidden="true" viewBox="0 0 1440 424" fill="none">
        <defs>
          <BloomPath id={`${id}-flower`} />
          <path id={`${id}-leaf`} d="M0 0 Q-75 10 -105 -74 Q-19 -79 0 0Z" />
        </defs>
        <motion.g style={reduced ? undefined : { y: far }}>{flowers.map(plant)}</motion.g>
        <motion.g className="home-garden-near" style={reduced ? undefined : { y: near }}>
          {nearFlowers.map(plant)}
        </motion.g>
      </svg>
    </div>
  );
}

export default function HomeInvitation() {
  const { t } = useTranslation();
  return (
    <section
      id="home-participate"
      className="home-invitation"
      aria-labelledby="home-invitation-title"
    >
      <div className="container">
        <h2 className="home-heading" id="home-invitation-title">
          {t('home.partnershipTitle')}
        </h2>
        <p>{t('home.partnershipDescription')}</p>
        <Link className="home-invite-action" to="/initiative/">
          {t('home.partnershipCta')}
          <RiArrowRightLine width={21} height={21} fill="currentColor" aria-hidden />
        </Link>
        <ul>
          <li>
            <Link to="/features/">{t('nav.featureBoard')}</Link>
          </li>
          <li>
            <Link to="/developers/docs/">{t('nav.developerDocs')}</Link>
          </li>
          <li>
            <a href="https://github.com/OxyHQ" target="_blank" rel="noopener noreferrer">
              {t('home.buildLinkCode')}
            </a>
          </li>
          <li>
            <Link to="/sustain/">{t('sustain.seoTitle')}</Link>
          </li>
        </ul>
      </div>
      <Garden />
    </section>
  );
}
