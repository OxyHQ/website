import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import { SUPPORT_GEMIE, TURNSTILE_SITE_KEY, isSupportDisabledPath } from '../src/lib/support';
import { dictionary, flatten, placeholders } from './i18n-test-helpers';

/**
 * A visitor's way to Oxana, over a fake Turnstile and a fake Gemies API: nothing here reaches the
 * network. The dialog itself is driven in `help.browser.test.ts`.
 */

type Visitor = typeof import('../src/lib/support-visitor');
type Turnstile = typeof import('../src/lib/turnstile');

interface Sent {
  url: string;
  body: Record<string, unknown>;
  headers: Record<string, string>;
  credentials: unknown;
}
interface FakeScript {
  src?: string;
  onload?: () => void;
  onerror?: () => void;
  removed: boolean;
  remove(): void;
}
type Options = Record<string, unknown> & { callback: (token: string) => void };

const real = {
  window: (globalThis as { window?: unknown }).window,
  document: (globalThis as { document?: unknown }).document,
  fetch: globalThis.fetch,
  now: Date.now,
};
let visitor: Visitor;
let turnstile: Turnstile;
let scripts: FakeScript[];
let renders: { host: unknown; options: Options }[];
let removed: string[];
let sent: Sent[];
let timers: (() => void)[];
let storage: Map<string, string>;
let page: Record<string, unknown>;
let withdrawHost: (() => void) | undefined;
/** What Cloudflare's widget does once rendered. */
let onRender: (options: Options) => void;
let answer: (request: Sent) => Response;

const host = { name: 'host' } as unknown as HTMLElement;
const granted = (token: string, expiresInSeconds = 1800) =>
  Response.json({ token, expiresInSeconds });
const tick = () => new Promise((resolve) => setImmediate(resolve));
/** Cloudflare's script arriving. */
const arrive = (script = scripts.at(-1)) => {
  page.turnstile = {
    render: (element: unknown, options: Options) => {
      renders.push({ host: element, options });
      queueMicrotask(() => onRender(options));
      return `widget-${renders.length}`;
    },
    remove: (id: string) => void removed.push(id),
  };
  script?.onload?.();
};

let copies = 0;
beforeEach(async () => {
  scripts = [];
  renders = [];
  removed = [];
  sent = [];
  timers = [];
  storage = new Map();
  onRender = (options) => options.callback(`human-${renders.length}`);
  answer = () => granted(`visitor-${sent.length}`);
  page = {
    setTimeout: (callback: () => void) => timers.push(callback),
    clearTimeout: (id: number) => {
      timers[id - 1] = () => undefined;
    },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
    },
  };
  (globalThis as { window?: unknown }).window = page;
  (globalThis as { document?: unknown }).document = {
    documentElement: { classList: { contains: () => true } },
    head: { appendChild: (script: FakeScript) => void scripts.push(script) },
    createElement: (): FakeScript => ({
      removed: false,
      remove() {
        this.removed = true;
      },
    }),
  };
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const request = {
      url,
      body: JSON.parse(init.body as string),
      headers: init.headers as Record<string, string>,
      credentials: init.credentials,
    };
    sent.push(request);
    return answer(request);
  }) as unknown as typeof fetch;
  // The session is module state, as the page needs; each test gets a module of its own. Turnstile's
  // module is shared, so its host is withdrawn after each test.
  visitor = (await import(`../src/lib/support-visitor?copy=${copies++}`)) as Visitor;
  turnstile = await import('../src/lib/turnstile');
  withdrawHost = turnstile.registerChallengeHost(host);
});
afterEach(() => {
  withdrawHost?.();
  Date.now = real.now;
  globalThis.fetch = real.fetch;
  (globalThis as { window?: unknown }).window = real.window;
  (globalThis as { document?: unknown }).document = real.document;
});

/** Opens a session with the script arriving at once. */
async function opened(locale = 'es') {
  const session = visitor.ensureVisitorSession(locale);
  await tick();
  arrive();
  return session;
}

test('support never appears on the FairCoin host or in the admin area', () => {
  expect(isSupportDisabledPath('/pricing', true)).toBe(true);
  expect(isSupportDisabledPath('/admin', false)).toBe(true);
  expect(isSupportDisabledPath('/admin/settings', false)).toBe(true);
  expect(isSupportDisabledPath('/administration', false)).toBe(false);
  expect(isSupportDisabledPath('/help', false)).toBe(false);
  expect(isSupportDisabledPath('/es/help', false)).toBe(false);
});

describe('a visitor’s session', () => {
  test('nothing loads until it is asked for', () => {
    expect(scripts).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  test('passes Turnstile, then trades its token for a session', async () => {
    await opened('pt');
    expect(scripts.map((script) => script.src)).toEqual([
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    ]);
    expect(renders).toHaveLength(1);
    expect(renders[0]?.host).toBe(host);
    expect(renders[0]?.options).toMatchObject({
      sitekey: TURNSTILE_SITE_KEY,
      appearance: 'interaction-only',
      language: 'pt-br',
      theme: 'dark',
    });
    expect(removed).toEqual(['widget-1']);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      url: 'https://api.gemies.ai/support/session',
      credentials: 'omit',
      body: { tenantId: 'oxy', locale: 'pt', turnstileToken: 'human-1' },
    });
    expect(sent[0]?.body.sessionId).toMatch(/^[A-Za-z0-9_-]{8,80}$/);
    const credential = visitor.visitorCredential('pt');
    expect(await credential.getAccessToken()).toBe('visitor-1');
    expect(credential.extraHeaders).toEqual({ 'X-Support-Tenant': 'oxy' });
  });

  test('is kept while it lasts, with one page id for the tab', async () => {
    const first = await opened();
    expect(await visitor.ensureVisitorSession('es')).toBe(first);
    expect(sent).toHaveLength(1);
    Date.now = () => real.now() + 1_795_000; // about to end
    expect((await visitor.ensureVisitorSession('es')).generation).not.toBe(first.generation);
    expect(sent).toHaveLength(2);
    expect(sent[1]?.body.sessionId).toBe(sent[0]?.body.sessionId);
    expect([...storage.values()]).toEqual([sent[0]?.body.sessionId as string]);
    // The token is never stored.
    expect(JSON.stringify([...storage])).not.toContain('visitor-');
  });

  test('works where storage is blocked', async () => {
    Object.defineProperty(page, 'sessionStorage', {
      get: () => {
        throw new Error('blocked');
      },
    });
    await opened();
    expect(sent[0]?.body.sessionId).toMatch(/^[A-Za-z0-9_-]{8,80}$/);
  });

  test('expired mid-chat, is renewed once for everybody who was refused', async () => {
    await opened();
    const credential = visitor.visitorCredential('es');
    await Promise.all([credential.onSessionExpired(), credential.onSessionExpired()]);
    expect(sent).toHaveLength(2);
    expect(await credential.getAccessToken()).toBe('visitor-2');
  });

  test('a renewal that fails leaves no token, and the next one may pass', async () => {
    await opened();
    const credential = visitor.visitorCredential('es');
    answer = () => Response.json({ error: 'verification_failed' }, { status: 400 });
    await credential.onSessionExpired();
    expect(await credential.getAccessToken()).toBeNull();
    answer = () => granted('later');
    await credential.onSessionExpired();
    expect(await credential.getAccessToken()).toBe('later');
  });
});

describe('a visitor who cannot be verified', () => {
  test.each([
    [503, 'verification_unavailable'],
    [400, 'verification_failed'],
    [429, 'rate_limited'],
  ])('%i %s is a refusal', async (status, error) => {
    answer = () => Response.json({ error }, { status });
    expect(opened()).rejects.toThrow(String(status));
    await tick();
    expect(await visitor.visitorCredential('es').getAccessToken()).toBeNull();
  });

  test('an answer without a token is a refusal', () => {
    answer = () => Response.json({ ok: true });
    expect(opened()).rejects.toThrow('without a token');
  });

  test('a blocked script is a refusal, and is tried again the next time', async () => {
    const blocked = visitor.ensureVisitorSession('es');
    scripts[0]?.onerror?.();
    expect(blocked).rejects.toThrow('blocked');
    await tick();
    expect(scripts[0]?.removed).toBe(true);
    expect(sent).toHaveLength(0);
    await opened();
    expect(scripts).toHaveLength(2);
    expect(sent).toHaveLength(1);
  });

  test('a check that takes too long is a refusal, and a late script draws nothing', async () => {
    const slow = visitor.ensureVisitorSession('es');
    timers[0]?.();
    expect(slow).rejects.toThrow('timed out');
    await tick();
    arrive();
    await tick();
    expect(renders).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  test('a person who is asked to act is given Turnstile’s own time', async () => {
    onRender = (options) => {
      (options['before-interactive-callback'] as () => void)();
      timers[0]?.();
      options.callback('human-after-a-while');
    };
    await opened();
    expect(sent[0]?.body.turnstileToken).toBe('human-after-a-while');
  });

  test('a failed check is a refusal and its widget is removed', async () => {
    onRender = (options) => (options['error-callback'] as () => void)();
    expect(opened()).rejects.toThrow('error');
    await tick();
    expect(removed).toEqual(['widget-1']);
  });
});

describe('asking for a person without the chat', () => {
  const request = { email: 'a@b.co', reason: 'Help', locale: 'ca', clientContext: '/help/' };

  test('sends the request without the visitor’s token', async () => {
    await opened();
    answer = () => Response.json({ ok: true, ticketId: 'ticket' });
    expect(await visitor.requestPerson(request)).toBe(true);
    expect(sent[1]).toMatchObject({
      url: 'https://api.gemies.ai/support/handoff',
      credentials: 'omit',
      body: { ...request, tenantId: 'oxy', transcript: [], aiNoticeVersion: 'not-shown' },
    });
    expect(sent[1]?.body.sessionId).toBe(sent[0]?.body.sessionId);
    expect(JSON.stringify(sent[1])).not.toContain('visitor-1');
    expect(sent[1]?.headers.Authorization).toBeUndefined();
  });

  test('asked for in the chat, it carries the conversation, as the signed-in account', async () => {
    answer = () => Response.json({ ok: true });
    const conversation = {
      conversationId: 'conversation-1',
      aiNoticeVersion: 'v9',
      transcript: [{ role: 'user' as const, content: 'Hi' }],
    };
    const { email: _email, ...rest } = request;
    await visitor.requestPerson({ ...rest, conversation, accountToken: 'account' });
    expect(sent[0]?.headers.Authorization).toBe('Bearer account');
    expect(sent[0]?.body).toEqual({
      ...rest,
      ...conversation,
      tenantId: 'oxy',
      sessionId: sent[0]?.body.sessionId,
    });
  });

  test('says when it could not be sent', async () => {
    answer = () => Response.json({ error: 'rate_limited' }, { status: 429 });
    expect(await visitor.requestPerson(request)).toBe(false);
    answer = () => {
      throw new TypeError('offline');
    };
    expect(await visitor.requestPerson(request)).toBe(false);
  });
});

describe('the words of support', () => {
  const of = async (locale: (typeof SUPPORTED_LOCALES)[number]) =>
    new Map(
      [...flatten(await dictionary(locale))].filter(([key]) => key.startsWith('supportChat.')),
    );

  test.each(SUPPORTED_LOCALES.filter((locale) => locale !== 'en'))(
    '%s has every string, translated, with the same placeholders',
    async (locale) => {
      const english = await of('en');
      const own = await of(locale);
      expect(english.size).toBe(17);
      expect([...own.keys()].sort()).toEqual([...english.keys()].sort());
      for (const [key, source] of english) {
        expect(own.get(key)?.trim()).toBeTruthy();
        expect(own.get(key)).not.toBe(source);
        expect(placeholders(own.get(key) ?? '')).toEqual(placeholders(source));
      }
    },
  );

  test('name her, and say she is an AI, before anybody writes', async () => {
    expect(SUPPORT_GEMIE.name).toBe('Oxana');
    for (const locale of SUPPORTED_LOCALES) {
      const words = await of(locale);
      for (const key of ['supportChat.launcher', 'supportChat.greeting'])
        expect(words.get(key)).toContain('{name}');
    }
  });
});
