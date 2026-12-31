import { useState } from 'react';
import { RiArrowRightDownLine } from '@oxy.so/bloom/icons/RiArrowRightDownLine';
import { RiRefreshLine } from '@oxy.so/bloom/icons/RiRefreshLine';
import Button from '../ui/Button';
import { CommonsMark } from './CommonsIllustrations';
import { COMMONS_PLAY_URL } from './commonsData';
import { markBrand } from '../../lib/trademark';

const engraving = Array.from({ length: 40 }, (_, i) => ({
  rx: 186 + i * 3,
  ry: 291 - i * 4,
  angle: i * 3,
}));

/** An illustrative version of the two printed faces in Commons' native OxyID.
 * The public key is deliberately masked. No account or key is requested. */
function ExampleId() {
  const [back, setBack] = useState(false);
  return (
    <button
      type="button"
      className="commons-id"
      id="commons-identity"
      data-sample-content
      onClick={() => setBack(!back)}
      aria-label={
        back
          ? 'Flip the example ID to the identity side'
          : 'Flip the example ID to the public key side'
      }
    >
      <span aria-hidden="true" className="commons-id-frame">
        <span className="commons-id-card" data-back={back}>
          <span className="commons-id-face">
            <span className="commons-id-label">
              <CommonsMark />
              Identity card
            </span>
            <span className="commons-id-person">
              <span className="commons-id-portrait">A</span>
              <span>
                <small>Name</small>
                <strong>Alex</strong>
                <small>Type</small>
                Self-custody
              </span>
            </span>
            <span>
              <small>Username</small>
              @example
              <small>ID number</small>
              <span className="font-mono">8f12a220…7db9a482</span>
            </span>
            <span className="commons-id-code">
              {'IDOXYEXAMPLE<<<<<<<<<<'}
              <br />
              {'8F12A220<7DB9A482<<<<<'}
            </span>
          </span>
          <span className="commons-id-face commons-id-back">
            <span className="commons-id-label">
              <CommonsMark />
              Public key
            </span>
            <span>
              <small>Public key</small>
              <span className="font-mono">
                8f12a220 ••••••••
                <br />
                •••••••• ••••••••
                <br />
                •••••••• ••••••••
                <br />
                •••••••• 7db9a482
              </span>
              <small>Holder</small>
              Alex
            </span>
            <span className="commons-id-code">
              SELF-CUSTODY
              <br />
              YOU HOLD THE KEY
            </span>
          </span>
        </span>
      </span>
      <span className="commons-id-caption">
        <RiRefreshLine width={18} height={18} fill="currentColor" />
        Flip the example ID
      </span>
    </button>
  );
}

export default function CommonsHero() {
  return (
    <section className="commons-hero" aria-labelledby="commons-heading">
      <div className="container commons-hero-inner">
        <div>
          <p className="flex items-center gap-2 text-xl font-medium tracking-tight">
            <CommonsMark /> Commons
          </p>
          <h1 className="oxy-display" id="commons-heading">
            Your Oxy ID,
            <br />
            in your hands.
          </h1>
          <p className="commons-lead oxy-copy">
            {
              markBrand(
                'Oxy',
                'Sign in to Oxy apps with a key you keep on your phone. Commons lets you check each request and decide whether to approve it.',
              )[0]
            }
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button href={COMMONS_PLAY_URL} responsive className="shadow-sm">
              Get it on Google Play
            </Button>
            <a href="#commons-sign-in" className="commons-link">
              Try the demo
              <RiArrowRightDownLine fill="currentColor" width={18} height={18} />
            </a>
          </div>
        </div>
        <div className="commons-id-stage">
          <svg className="commons-engraving" viewBox="0 0 640 640" fill="none" aria-hidden="true">
            {engraving.map(({ rx, ry, angle }) => (
              <ellipse
                key={angle}
                cx="320"
                cy="320"
                rx={rx}
                ry={ry}
                stroke="currentColor"
                transform={`rotate(${angle} 320 320)`}
              />
            ))}
          </svg>
          <ExampleId />
        </div>
      </div>
    </section>
  );
}
