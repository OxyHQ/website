import type { Ref } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import HomiioWheelHero from './HomiioWheelHero';
import HomiioSpiral from './HomiioSpiral';
import HomiioFAQ from './HomiioFAQ';

export default function HomiioContent({
  scenesRef,
  fade,
}: {
  scenesRef: Ref<HTMLDivElement>;
  fade: MotionValue<number>;
}) {
  return (
    <>
      {/* The illustrated scenes are one fixed daytime picture, light whatever
          the site's toggle says (`.homiio-landing-theme` in src/theme/brands.ts).
          The FAQ below is ordinary page content and follows the toggle. */}
      <div
        ref={scenesRef}
        className="homiio-landing-theme relative isolate overflow-x-clip bg-[linear-gradient(180deg,var(--secondary)_0%,color-mix(in_oklab,var(--secondary)_80%,var(--card))_16%,color-mix(in_oklab,var(--secondary)_28%,var(--card))_29%,var(--content-area)_40%)]"
      >
        {/* Fade passing text and photos into the same cream as the ground
            before they reach the transparent controls. */}
        <div className="pointer-events-none sticky top-0 z-20 h-0" aria-hidden>
          <motion.div
            className="h-[calc(var(--site-header-height)+2.5rem)] bg-content-area/80 backdrop-blur-md"
            style={{
              opacity: fade,
              maskImage: 'linear-gradient(var(--foreground) 28%, transparent 100%)',
            }}
          />
        </div>
        <HomiioWheelHero />
        <HomiioSpiral />
      </div>
      <HomiioFAQ />
    </>
  );
}
