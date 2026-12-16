import { useRef, useState } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiShieldCheckLine } from '@oxy.so/bloom/icons/RiShieldCheckLine';
import { RiShieldLine } from '@oxy.so/bloom/icons/RiShieldLine';
import { Link } from '../../lib/navigation';
import Fingerprint from './OriginalFingerprint';

const positions = Array.from({ length: 12 }, (_, i) => i + 1);

type Decision = 'approved' | 'denied';

/** Local illustration of the two choices in Commons' approval sheet.
 * Never requests an identity, biometric prompt, permission or sign-in. */
function SignInDemo() {
  const [decision, setDecision] = useState<Decision | null>(null);
  const action = useRef<HTMLButtonElement>(null);
  const approved = decision === 'approved';
  const Icon = approved ? RiShieldCheckLine : RiShieldLine;
  return (
    <div className="commons-demo" data-sample-content>
      <p className="commons-demo-label">Example only · No real sign-in</p>
      <div className="commons-demo-body" aria-live="polite" aria-atomic="true">
        {decision ? (
          <>
            <Icon width={52} height={52} fill="currentColor" />
            <h4>{approved ? 'Sign-in approved' : 'Sign-in stopped'}</h4>
            <p>
              {approved
                ? 'In Commons, you confirm with your phone’s screen lock before returning to Mention.'
                : 'In Commons, this blocks the request and reports that you didn’t start it.'}
            </p>
          </>
        ) : (
          <>
            <img src="/images/apps/mention.png" alt="" width="52" height="52" loading="lazy" />
            <h4>Sign in to Mention</h4>
            <p>
              mention.org
              <br />
              Chrome on your computer
            </p>
          </>
        )}
      </div>
      <button
        type="button"
        ref={action}
        className="commons-button"
        onClick={() => setDecision(decision ? null : 'approved')}
      >
        {!decision && <Fingerprint />}
        {decision ? 'Try again' : 'Confirm identity'}
      </button>
      {!decision && (
        <button
          type="button"
          className="commons-link"
          onClick={() => {
            action.current?.focus({ preventScroll: true });
            setDecision('denied');
          }}
        >
          This wasn’t me
        </button>
      )}
    </div>
  );
}

export default function CommonsPreviews() {
  return (
    <section
      id="commons-how-it-works"
      className="commons-previews"
      aria-labelledby="commons-inside-heading"
    >
      <div className="container">
        <div className="commons-previews-heading">
          <h2 className="oxy-title" id="commons-inside-heading">
            A little app.
            <br />A whole lot of you.
          </h2>
          <Link to="/apps/" className="commons-link" id="commons-apps">
            Explore Oxy apps
            <RiArrowRightLine width={20} height={20} fill="currentColor" />
          </Link>
        </div>
        <div className="commons-preview-grid">
          <article className="commons-preview commons-sign-in" id="commons-sign-in">
            <h3>Recognize this sign-in?</h3>
            <p>
              Check the app and device before you approve. Try both choices to see what happens when
              Mention asks you to sign in.
            </p>
            <SignInDemo />
          </article>
          <article className="commons-preview commons-ethos">
            <h3>See how trust grows.</h3>
            <p>
              When someone meets you in person, they can scan your Oxy ID to confirm it. The Ethos
              tab shows how those checks contribute to your standing.
            </p>
            <div className="commons-ethos-art" aria-hidden="true">
              <Fingerprint />
              <Fingerprint />
              <Fingerprint />
            </div>
          </article>
          <article className="commons-preview commons-recovery" id="commons-security">
            <h3>Keep a way back in.</h3>
            <p>
              When you create an identity in Commons, you get 12 recovery words. Keep them offline
              so you can restore your identity on a new phone.
            </p>
            <div className="commons-recovery-grid" aria-hidden="true">
              {positions.map((position) => (
                <span key={position}>
                  <small>{position}</small>••••••
                </span>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
