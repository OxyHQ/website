/**
 * Cloudflare Turnstile: the human check a signed-out visitor passes before talking to Oxana.
 * Loaded when the chat is opened, never at page load, and once per document. `interaction-only`
 * draws nothing unless Cloudflare needs the person to do something, and then it is drawn in the
 * newest `registerChallengeHost` element: in the open dialog, or above the launcher.
 */

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** How long the check may take before it counts as unavailable. */
export const CHALLENGE_TIMEOUT_MS = 20_000;
/** Turnstile's spelling of the locales it does not take as they are. */
const LANGUAGES: Readonly<Record<string, string>> = { ar: 'ar-eg', pt: 'pt-br', zh: 'zh-cn' };

interface TurnstileOptions {
  sitekey: string;
  appearance: 'interaction-only';
  theme: 'light' | 'dark';
  language: string;
  'response-field': false;
  callback: (token: string) => void;
  'error-callback': () => void;
  'timeout-callback': () => void;
  'expired-callback': () => void;
  'unsupported-callback': () => void;
  'before-interactive-callback': () => void;
}

export interface TurnstileApi {
  render(host: HTMLElement, options: TurnstileOptions): string | undefined;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const hosts: HTMLElement[] = [];

/** Offers an element to draw the check in, for as long as it is mounted. A React ref callback. */
export function registerChallengeHost(element: HTMLElement | null): (() => void) | undefined {
  if (!element) return undefined;
  hosts.push(element);
  return () => void hosts.splice(hosts.indexOf(element), 1);
}

let loading: Promise<TurnstileApi> | null = null;

/** A script that failed to load is tried again the next time. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      script.remove();
      reject(new Error('Turnstile could not be loaded'));
    };
    script.src = SCRIPT_URL;
    script.async = true;
    script.onerror = fail;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    document.head.appendChild(script);
  }).finally(() => {
    loading = null;
  });
  return loading;
}

/** Resolves with a single-use Turnstile token, or rejects when it cannot be had. */
export function solveChallenge(siteKey: string, locale: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let widget: string | undefined;
    let done = false;
    const end = (settle: () => void) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      if (widget !== undefined) window.turnstile?.remove(widget);
      settle();
    };
    const fail = (reason: string) => end(() => reject(new Error(`Turnstile: ${reason}`)));
    const timer = window.setTimeout(() => fail('timed out'), CHALLENGE_TIMEOUT_MS);

    loadTurnstile().then(
      (turnstile) => {
        if (done) return;
        const host = hosts.at(-1);
        if (!host) return fail('nowhere to draw it');
        widget = turnstile.render(host, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
          language: LANGUAGES[locale] ?? locale,
          'response-field': false,
          callback: (token) => end(() => resolve(token)),
          'error-callback': () => fail('error'),
          'timeout-callback': () => fail('the person did not answer'),
          'expired-callback': () => fail('expired'),
          'unsupported-callback': () => fail('unsupported browser'),
          // A person is reading it now: Turnstile's own `timeout-callback` takes over.
          'before-interactive-callback': () => window.clearTimeout(timer),
        });
        // Settled while it rendered, before its id was known.
        if (done && widget !== undefined) turnstile.remove(widget);
      },
      () => fail('the script was blocked'),
    );
  });
}
