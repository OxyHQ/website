import { useRef, type RefObject } from 'react';
import { useScroll, useTransform } from 'framer-motion';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import ContourArt, { ContourSequence } from '../brand/ContourArt';
import HomeMission from './HomeMission';
import './HomePrinciples.css';

const chapters = [
  { key: 'Human', shape: 'heart', to: '/mention/', label: 'Mention' },
  { key: 'Data', shape: 'shield', to: '/commons/', label: 'Commons' },
  { key: 'Open', shape: 'book', to: '/transparency/manifesto/', label: null },
] as const;
const sequence = ['bloom', ...chapters.map(({ shape }) => shape)] as const;

// Read the middle of each passage. Keep the drawing still for the middle
// half, then turn it into the next one in the space between the passages.
function positionAt(progress: number) {
  const step = progress * (sequence.length - 1);
  const start = Math.floor(step);
  const t = Math.min(1, Math.max(0, (step - start - 0.25) * 2));
  return start + t * t * (3 - 2 * t);
}

function MarginDrawing({ copy }: { copy: RefObject<HTMLDivElement | null> }) {
  const stacked = useMediaQuery('(width < 48rem)');
  const { scrollYProgress } = useScroll({
    target: copy,
    offset: stacked ? ['12.5% 66%', '87.5% 66%'] : ['12.5% 53%', '87.5% 53%'],
  });
  const position = useTransform(scrollYProgress, positionAt);
  return (
    <div className="home-margin-track" aria-hidden="true">
      <div className="home-margin-art">
        <ContourSequence sequence={sequence} position={position} />
      </div>
    </div>
  );
}

export default function HomePrinciples({ moving }: { moving: boolean }) {
  const { t } = useTranslation();
  const copy = useRef<HTMLDivElement>(null);
  return (
    <section id="build-for-everyone" className="home-narrative" aria-labelledby="home-values-title">
      <div className="container home-reading" data-moving={moving}>
        {moving && <MarginDrawing copy={copy} />}
        <div className="home-passages" ref={copy}>
          <div className="home-passage">
            {!moving && <ContourArt shape="bloom" compact />}
            <HomeMission />
          </div>
          {chapters.map(({ key, label, shape, to }, index) => (
            <div className="home-passage" key={key} id={index === 0 ? 'principles' : undefined}>
              {!moving && <ContourArt shape={shape} compact />}
              <h3>{t(`home.value${key}Title`)}</h3>
              <p>{t(`home.value${key}Description`)}</p>
              <Link to={to} className="home-story-link">
                {label ?? t('home.readManifesto')}
                <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
