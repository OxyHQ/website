import { useState } from 'react';
import { motion, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion';
import { useTranslation } from '../../lib/i18n';
import { chapters, smoothStep, toTime } from './tour';
import './MentionFeatures.css';

type Chapter = (typeof chapters)[number];

function Caption({ chapter, progress }: { chapter: Chapter; progress: MotionValue<number> }) {
  const { t } = useTranslation();
  const { name, anchor } = chapter;
  const index = chapters.indexOf(chapter);
  // Give the copy the same time to settle in each chapter, regardless of
  // how many individual gestures happen inside the phone.
  const entry = index === 0 ? 0 : toTime(chapters[index - 1].anchor) + 116;
  const exit = toTime(name === 'clips' ? 3.45 : anchor);
  const reveal = (p: number, lag: number) => {
    const ms = toTime(p);
    return smoothStep(entry + lag, entry + 238 + lag, ms) - smoothStep(exit, exit + 146, ms);
  };
  const heading = useTransform(progress, (p) => reveal(p, 0));
  const detail = useTransform(progress, (p) => reveal(p, 62));
  const headingY = useTransform(
    progress,
    (p) => `${(1 - reveal(p, 0)) * (toTime(p) > exit ? -0.12 : 0.22)}em`,
  );
  const detailY = useTransform(
    progress,
    (p) => `${(1 - reveal(p, 62)) * (toTime(p) > exit ? -0.25 : 0.5)}em`,
  );
  return (
    <div className="mention-caption">
      <motion.h2 style={{ opacity: heading, y: headingY }}>
        {t(`mentionTour.${name}Title`)}
      </motion.h2>
      <motion.p style={{ opacity: detail, y: detailY }}>{t(`mentionTour.${name}Detail`)}</motion.p>
    </div>
  );
}

function ManualTour({ progress }: { progress: MotionValue<number> }) {
  const { t } = useTranslation();
  const [selection, setSelection] = useState(() => progress.get());
  useMotionValueEvent(progress, 'change', setSelection);
  const current = chapters.find(({ anchor }) => anchor === selection);
  return (
    <fieldset className="mention-static-tour" aria-label={t('mentionTour.tourLabel')}>
      {chapters.map(({ name, anchor }) => (
        <button
          type="button"
          data-chapter={name}
          key={name}
          aria-pressed={selection === anchor}
          onClick={() => progress.set(selection === anchor ? 0 : anchor)}
        >
          <strong>{t(`mentionTour.${name}Title`)}</strong>
          <span>{t(`mentionTour.${name}Detail`)}</span>
        </button>
      ))}
      <p aria-live="polite">
        {current ? t(`mentionTour.${current.name}Detail`) : t('mentionTour.tourLabel')}
      </p>
    </fieldset>
  );
}

export default function MentionFeatures({
  progress,
  animate,
}: {
  progress: MotionValue<number>;
  animate: boolean;
}) {
  const { t } = useTranslation();
  if (!animate) return <ManualTour progress={progress} />;
  return (
    <section className="mention-tour-copy" aria-label={t('mentionTour.tourLabel')}>
      {chapters.map((chapter) => (
        <Caption key={chapter.name} chapter={chapter} progress={progress} />
      ))}
    </section>
  );
}
