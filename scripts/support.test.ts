import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { OxySupportApi, OxySupportInitConfig, SupportSettings } from '../src/lib/support';

// The module keeps the widget's state at module level, as the page needs. Each
// test loads its own copy so none inherits another's script or widget.
type SupportModule = typeof import('../src/lib/support');
let copies = 0;
let SUPPORT_EMBED_URL: SupportModule['SUPPORT_EMBED_URL'];
let ensureSupportReady: SupportModule['ensureSupportReady'];
let isSupportDisabledPath: SupportModule['isSupportDisabledPath'];
let setSupportSettings: SupportModule['setSupportSettings'];
let startSupportConversation: SupportModule['startSupportConversation'];

/** A script element as far as `loadSupportScript` touches it. */
interface FakeScript {
  async?: boolean;
  src?: string;
  dataset: Record<string, string>;
  onload?: () => void;
  onerror?: () => void;
  removed: boolean;
  remove(): void;
}

const scripts: FakeScript[] = [];
const realWindow = (globalThis as { window?: unknown }).window;
const realDocument = (globalThis as { document?: unknown }).document;
let fakeWindow: { OxySupport?: OxySupportApi } & Record<string, unknown>;

function fakeWidget() {
  const calls: {
    init: OxySupportInitConfig[];
    update: unknown[];
    destroy: number;
    start: unknown[];
  } = {
    init: [],
    update: [],
    destroy: 0,
    start: [],
  };
  const widget: OxySupportApi = {
    init: (config) => void calls.init.push(config),
    update: (patch) => void calls.update.push(patch),
    destroy: () => void calls.destroy++,
    startConversation: async (draft) => void calls.start.push(draft),
  };
  return { widget, calls };
}

const settings = (overrides: Partial<SupportSettings> = {}): SupportSettings => ({
  locale: 'es',
  clientContext: '/help',
  getAuthToken: () => 'token',
  onRequestSignIn: () => undefined,
  ...overrides,
});

/** The script the page appended, loaded as if the network had answered. */
const settle = (script: FakeScript | undefined, widget?: OxySupportApi) => {
  if (widget) fakeWindow.OxySupport = widget;
  script?.onload?.();
};

beforeEach(async () => {
  ({
    SUPPORT_EMBED_URL,
    ensureSupportReady,
    isSupportDisabledPath,
    setSupportSettings,
    startSupportConversation,
  } = (await import(`../src/lib/support?copy=${copies++}`)) as SupportModule);
  scripts.length = 0;
  fakeWindow = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  } as typeof fakeWindow;
  (globalThis as { window?: unknown }).window = fakeWindow;
  (globalThis as { document?: unknown }).document = {
    head: { appendChild: (script: FakeScript) => void scripts.push(script) },
    createElement: (): FakeScript => ({
      dataset: {},
      removed: false,
      remove() {
        this.removed = true;
      },
    }),
  };
});

afterEach(() => {
  setSupportSettings(null);
  (globalThis as { window?: unknown }).window = realWindow;
  (globalThis as { document?: unknown }).document = realDocument;
});

describe('where the widget never appears', () => {
  test('the FairCoin host and the admin area are excluded, everything else is not', () => {
    expect(isSupportDisabledPath('/pricing', true)).toBe(true);
    expect(isSupportDisabledPath('/admin', false)).toBe(true);
    expect(isSupportDisabledPath('/admin/settings', false)).toBe(true);
    expect(isSupportDisabledPath('/administration', false)).toBe(false);
    expect(isSupportDisabledPath('/help', false)).toBe(false);
    expect(isSupportDisabledPath('/es/help', false)).toBe(false);
  });

  test('without settings (a disabled route) nothing loads and no conversation starts', async () => {
    expect(await ensureSupportReady()).toBeNull();
    expect(await startSupportConversation('hello')).toBe(false);
    expect(scripts).toHaveLength(0);
  });
});

describe('loading and initialising', () => {
  test('loads the embed once, initialises once with the documented config', async () => {
    const { widget, calls } = fakeWidget();
    setSupportSettings(settings());
    const first = ensureSupportReady();
    const second = ensureSupportReady();
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.src).toBe(SUPPORT_EMBED_URL);
    expect(scripts[0]?.src).toBe('https://api.gemies.ai/support/embed.js');
    settle(scripts[0], widget);
    expect(await first).toBe(widget);
    expect(await second).toBe(widget);
    await ensureSupportReady();
    expect(scripts).toHaveLength(1);
    expect(calls.init).toHaveLength(1);
    expect(calls.init[0]).toMatchObject({
      tenantId: 'oxy',
      apiBaseUrl: 'https://api.gemies.ai',
      locale: 'es',
      clientContext: '/help',
      branding: { supportEmail: 'support@oxy.so' },
    });
  });

  test('the widget asks the current settings for its token and sign-in', async () => {
    const { widget, calls } = fakeWidget();
    let signIns = 0;
    setSupportSettings(settings({ getAuthToken: () => 'first', onRequestSignIn: () => signIns++ }));
    const ready = ensureSupportReady();
    settle(scripts[0], widget);
    await ready;
    const config = calls.init[0]!;
    expect(await config.getAuthToken()).toBe('first');
    setSupportSettings(
      settings({ getAuthToken: () => 'second', onRequestSignIn: () => signIns++ }),
    );
    expect(await config.getAuthToken()).toBe('second');
    config.onRequestSignIn();
    expect(signIns).toBe(1);
    setSupportSettings(null);
    expect(await config.getAuthToken()).toBeNull();
  });

  test('a failed load leaves no script behind and can be retried', async () => {
    setSupportSettings(settings());
    const failed = ensureSupportReady();
    scripts[0]?.onerror?.();
    expect(await failed).toBeNull();
    expect(scripts[0]?.removed).toBe(true);
    const { widget, calls } = fakeWidget();
    const retried = ensureSupportReady();
    expect(scripts).toHaveLength(2);
    settle(scripts[1], widget);
    expect(await retried).toBe(widget);
    expect(calls.init).toHaveLength(1);
  });

  test('turned off while the script loads, it is never initialised', async () => {
    const { widget, calls } = fakeWidget();
    setSupportSettings(settings());
    const ready = ensureSupportReady();
    setSupportSettings(null);
    settle(scripts[0], widget);
    expect(await ready).toBeNull();
    expect(calls.init).toHaveLength(0);
  });
});

describe('keeping language and route in sync', () => {
  async function live(overrides?: Partial<OxySupportApi>) {
    const { widget, calls } = fakeWidget();
    Object.assign(widget, overrides);
    setSupportSettings(settings());
    const ready = ensureSupportReady();
    settle(scripts[0], widget);
    await ready;
    return { widget, calls };
  }

  test('a new locale or route updates the one widget, never re-initialises it', async () => {
    const { calls } = await live();
    setSupportSettings(settings({ clientContext: '/pricing' }));
    setSupportSettings(settings({ clientContext: '/pricing' })); // unchanged: no call
    setSupportSettings(settings({ locale: 'fr', clientContext: '/fr/pricing' }));
    expect(calls.update).toEqual([
      { locale: 'es', clientContext: '/pricing' },
      { locale: 'fr', clientContext: '/fr/pricing' },
    ]);
    expect(calls.init).toHaveLength(1);
    expect(calls.destroy).toBe(0);
  });

  test('a build without update is re-initialised on a language change, not on navigation', async () => {
    const { calls } = await live({ update: undefined });
    setSupportSettings(settings({ clientContext: '/pricing' }));
    expect(calls.init).toHaveLength(1);
    setSupportSettings(settings({ locale: 'fr' }));
    expect(calls.destroy).toBe(1);
    expect(calls.init).toHaveLength(2);
    expect(calls.init[1]?.locale).toBe('fr');
  });

  test('destroyed once when disabled or unmounted, and initialised afresh after', async () => {
    const { widget, calls } = await live();
    setSupportSettings(null);
    setSupportSettings(null);
    expect(calls.destroy).toBe(1);
    setSupportSettings(settings());
    expect(await ensureSupportReady()).toBe(widget);
    expect(calls.init).toHaveLength(2);
    expect(scripts).toHaveLength(1);
  });
});

describe('startSupportConversation', () => {
  test('loads the widget on demand, then starts with the draft', async () => {
    const { widget, calls } = fakeWidget();
    setSupportSettings(settings());
    const started = startSupportConversation('I need help');
    expect(scripts).toHaveLength(1);
    settle(scripts[0], widget);
    expect(await started).toBe(true);
    expect(calls.init).toHaveLength(1);
    expect(calls.start).toEqual(['I need help']);
  });

  test('starts straight away when the widget is already there, with no draft allowed', async () => {
    const { widget, calls } = fakeWidget();
    fakeWindow.OxySupport = widget;
    setSupportSettings(settings());
    expect(await startSupportConversation()).toBe(true);
    expect(calls.start).toEqual([undefined]);
    expect(scripts).toHaveLength(0);
  });

  test('reports false when the script is blocked', async () => {
    setSupportSettings(settings());
    const started = startSupportConversation('draft');
    scripts[0]?.onerror?.();
    expect(await started).toBe(false);
  });

  test('reports false when the widget throws', async () => {
    const { widget } = fakeWidget();
    widget.startConversation = () => {
      throw new Error('boom');
    };
    fakeWindow.OxySupport = widget;
    setSupportSettings(settings());
    expect(await startSupportConversation('draft')).toBe(false);
  });

  test('times out cleanly, and a widget that is ready later never sends the draft', async () => {
    const { widget, calls } = fakeWidget();
    const timers: (() => void)[] = [];
    fakeWindow.setTimeout = ((callback: () => void) => timers.push(callback)) as never;
    fakeWindow.clearTimeout = (() => undefined) as never;
    setSupportSettings(settings());
    const started = startSupportConversation('late draft');
    expect(timers).toHaveLength(2); // the script deadline, then the start deadline
    timers[1]?.();
    expect(await started).toBe(false);
    settle(scripts[0], widget);
    await ensureSupportReady();
    expect(calls.start).toEqual([]);
  });
});
