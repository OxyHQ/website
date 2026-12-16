import Fingerprint from './OriginalFingerprint';
import { useEffect, useState, type CSSProperties } from 'react';
import { COMMONS_APPS } from './commonsData';

export function CommonsMark() {
  return <span className="commons-mark" aria-hidden="true" />;
}

export function FingerprintChip() {
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'checked'>('idle');
  useEffect(() => {
    if (phase === 'idle') return;
    const timer = window.setTimeout(
      () => setPhase(phase === 'scanning' ? 'checked' : 'idle'),
      phase === 'scanning' ? 1100 : 1600,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);
  return (
    <button
      type="button"
      className="commons-fingerprint commons-manifesto-chip"
      aria-label="Play the fingerprint illustration"
      onClick={() =>
        setPhase(
          window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'checked' : 'scanning',
        )
      }
      data-phase={phase}
      data-checked={phase === 'checked'}
    >
      <Fingerprint className="commons-fingerprint-lines" />
      <svg className="commons-fingerprint-check" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M2.7 9.7 7.95 14.6 17.3 4.7"
          pathLength="100"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    </button>
  );
}

export function AppChips() {
  const [offset, setOffset] = useState(0);
  const names = Array.from(
    { length: 3 },
    (_, i) => COMMONS_APPS[(i + offset) % COMMONS_APPS.length],
  );
  return (
    <button
      type="button"
      className="commons-app-chips"
      aria-label={`Show more Oxy apps. Currently ${names.map((app) => app.name).join(', ')}`}
      onClick={() => setOffset((value) => (value + 1) % COMMONS_APPS.length)}
    >
      {names.map((app, i) => (
        <img key={app.name} src={app.image} alt="" style={{ '--chip-index': i } as CSSProperties} />
      ))}
    </button>
  );
}
