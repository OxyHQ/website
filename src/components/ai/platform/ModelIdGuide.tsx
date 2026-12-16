import { useState } from 'react';
import { useTranslation } from '../../../lib/i18n';
import { modelIdParts } from '../../../data/ai/inference';

const layers = Array.from({ length: 13 }, (_, i) => ({ y: 32 - i * 5, twist: i + 4 }));
const contours = Array.from({ length: 8 }, (_, i) => ({
  size: 264 - i * 30,
  radius: 42 - i * 5,
  twist: 16 + i * 3,
}));

/** A syntax guide for the public ID format, with no sample catalogue records. */
export default function ModelIdGuide() {
  const { t } = useTranslation();
  const [part, setPart] = useState(1);
  return (
    <section aria-label={t('ai.model.canonicalId')} lang="en" dir="ltr">
      <svg viewBox="-240 -176 480 352" aria-hidden="true" className="ai-id-stack">
        {modelIdParts
          .map(({ key, color }, index) => (
            <g
              key={key}
              stroke={color}
              fill="var(--background)"
              transform={`translate(0 ${(index - 1) * 66}) scale(1 .44)`}
              opacity={part === index ? 1 : 0.42}
            >
              {layers.map(({ y, twist }) => (
                <rect
                  key={y}
                  x="-148"
                  y="-148"
                  width="296"
                  height="296"
                  rx="48"
                  strokeWidth={part === index ? 3 : 1.6}
                  transform={`translate(0 ${y}) rotate(${45 + (index - 1) * twist})`}
                />
              ))}
              {part === index &&
                contours.map(({ size, radius, twist }) => (
                  <rect
                    key={size}
                    x={-size / 2}
                    y={-size / 2}
                    width={size}
                    height={size}
                    fill="none"
                    strokeWidth="1.8"
                    rx={radius}
                    transform={`translate(0 -28) rotate(${45 + (index - 1) * twist})`}
                  />
                ))}
            </g>
          ))
          .reverse()}
      </svg>
      <div dir="ltr" className="flex flex-wrap items-baseline justify-center gap-x-1 font-mono">
        {modelIdParts.map(({ key, separator }, i) => (
          <span className="inline-flex items-center" key={key}>
            {separator}
            <button
              type="button"
              aria-pressed={i === part}
              onClick={() => setPart(i)}
              className="min-h-11 cursor-pointer rounded-xl px-2 text-sm text-muted-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:text-base"
            >
              {key}
            </button>
          </span>
        ))}
      </div>
      <p
        aria-live="polite"
        aria-atomic="true"
        className="mx-auto mt-4 min-h-[4.5em] max-w-sm text-center text-pretty text-muted-foreground"
      >
        {modelIdParts[part].description}
      </p>
    </section>
  );
}
