import { registerChallengeHost } from '../../lib/turnstile';

/** Where Cloudflare's human check is drawn when it needs the person; empty otherwise. */
export default function SupportChallengeHost() {
  return <div ref={registerChallengeHost} data-support-challenge />;
}
