/**
 * Gemies Support, the help widget (`@oxyhq/support`, its standalone Shadow-DOM
 * bundle). One module owns the whole lifecycle so the page never holds two
 * widgets: the script is loaded once per document, `OxySupport.init` runs once
 * per mounted messenger, and `destroy` runs when the messenger goes away.
 *
 * `SupportMessenger` decides WHEN the widget may exist (not on the FairCoin host
 * or under /admin, after first interaction for visitors, at once for signed-in
 * people) and hands the settings here. `startSupportConversation` is the one
 * explicit-intent entry (the /help composer).
 */

/** Public, fixed by Gemies; never a variable (AGENTS.md: the env holds secrets only). */
export const SUPPORT_EMBED_URL = 'https://api.gemies.ai/support/embed.js';
export const SUPPORT_API_URL = 'https://api.gemies.ai';
export const SUPPORT_TENANT_ID = 'oxy';
/** The human contact; it stays on /help whatever the widget does (EU DSA Art. 12). */
export const SUPPORT_EMAIL = 'support@oxy.so';

/** How long the embed script may take to load before it counts as unavailable. */
const SCRIPT_LOAD_TIMEOUT_MS = 15_000;
/** How long a conversation start waits for the widget before it reports failure. */
const START_TIMEOUT_MS = 20_000;

export interface OxySupportInitConfig {
  tenantId: string;
  apiBaseUrl: string;
  locale: string;
  clientContext: string;
  branding: { supportEmail: string };
  getAuthToken: () => Promise<string | null> | string | null;
  onRequestSignIn: () => void;
}

export interface OxySupportApi {
  init(config: OxySupportInitConfig): void;
  startConversation(draft?: string): void | Promise<void>;
  /** Not every build of the embed has these; both are used only when present. */
  update?(patch: { locale?: string; clientContext?: string }): void;
  destroy?(): void;
}

declare global {
  interface Window {
    OxySupport?: OxySupportApi;
  }
}

/** What `SupportMessenger` knows about the current page and person. */
export interface SupportSettings {
  locale: string;
  clientContext: string;
  getAuthToken: OxySupportInitConfig['getAuthToken'];
  onRequestSignIn: () => void;
}

let settings: SupportSettings | null = null;
let api: OxySupportApi | null = null;
let starting: Promise<OxySupportApi | null> | null = null;
let scriptLoad: Promise<OxySupportApi> | null = null;

function buildConfig(current: SupportSettings): OxySupportInitConfig {
  return {
    tenantId: SUPPORT_TENANT_ID,
    apiBaseUrl: SUPPORT_API_URL,
    locale: current.locale,
    clientContext: current.clientContext,
    branding: { supportEmail: SUPPORT_EMAIL },
    // Delegate to whatever is current, so a sign-in or sign-out after `init`
    // reaches the widget without re-initialising it.
    getAuthToken: () => settings?.getAuthToken() ?? null,
    onRequestSignIn: () => settings?.onRequestSignIn(),
  };
}

/** Load the embed once per document; a failed load may be retried. */
export function loadSupportScript(): Promise<OxySupportApi> {
  if (typeof window === 'undefined' || typeof document === 'undefined')
    return Promise.reject(new Error('Support needs a browser'));
  if (window.OxySupport) return Promise.resolve(window.OxySupport);
  if (scriptLoad) return scriptLoad;

  scriptLoad = new Promise<OxySupportApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = (message: string) => {
      window.clearTimeout(timer);
      script.remove();
      scriptLoad = null;
      reject(new Error(message));
    };
    const timer = window.setTimeout(
      () => fail('Support did not load in time'),
      SCRIPT_LOAD_TIMEOUT_MS,
    );
    script.async = true;
    script.src = SUPPORT_EMBED_URL;
    script.dataset.oxySupportLoader = 'true';
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.OxySupport) resolve(window.OxySupport);
      else fail('Support loaded without OxySupport');
    };
    script.onerror = () => fail('Support could not be loaded');
    document.head.appendChild(script);
  });
  return scriptLoad;
}

/**
 * Load and initialise the widget with the current settings. Resolves with the
 * widget, or `null` when it is disabled here, unavailable, or torn down while
 * it loaded. Safe to call from several places at once: one init per lifetime.
 */
export function ensureSupportReady(): Promise<OxySupportApi | null> {
  if (!settings) return Promise.resolve(null);
  if (api) return Promise.resolve(api);
  starting ??= loadSupportScript()
    .then((loaded) => {
      // The messenger may have been disabled or unmounted while the script loaded.
      if (!settings || api) return api;
      loaded.init(buildConfig(settings));
      api = loaded;
      return api;
    })
    .catch(() => null)
    .finally(() => {
      starting = null;
    });
  return starting;
}

/**
 * Tell the module who and where the widget is for. `null` (disabled route,
 * unmount) destroys a live widget. A change after `init` reaches the widget
 * through `update`; a build without it is re-initialised on a language change
 * only, because re-initialising on every navigation would reset an open chat.
 */
export function setSupportSettings(next: SupportSettings | null): void {
  const previous = settings;
  settings = next;
  if (!api) return;

  if (!next) {
    const live = api;
    api = null;
    live.destroy?.();
    return;
  }
  if (previous?.locale === next.locale && previous.clientContext === next.clientContext) return;
  if (typeof api.update === 'function') {
    api.update({ locale: next.locale, clientContext: next.clientContext });
    return;
  }
  if (previous?.locale !== next.locale && typeof api.destroy === 'function') {
    api.destroy();
    api.init(buildConfig(next));
  }
}

/**
 * Open a support conversation, optionally prefilled with the person's draft.
 * Loads the widget first when it is not there yet (a visitor who has not
 * interacted, say). `false` means nothing was started: disabled here, blocked,
 * timed out. The caller keeps the draft. A widget that becomes ready after the
 * timeout never starts the conversation late.
 */
export async function startSupportConversation(draft?: string): Promise<boolean> {
  if (!settings) return false;
  let abandoned = false;
  let timer: number | undefined;
  const timedOut = new Promise<false>((resolve) => {
    timer = window.setTimeout(() => {
      abandoned = true;
      resolve(false);
    }, START_TIMEOUT_MS);
  });
  const attempt = (async () => {
    const widget = await ensureSupportReady();
    if (!widget || !settings || abandoned) return false;
    await widget.startConversation(draft);
    return true;
  })().catch(() => false);
  try {
    return await Promise.race([attempt, timedOut]);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Where the widget never appears: the FairCoin brand and the admin area. */
export function isSupportDisabledPath(pathname: string, onFairCoinHost: boolean): boolean {
  return onFairCoinHost || pathname === '/admin' || pathname.startsWith('/admin/');
}
