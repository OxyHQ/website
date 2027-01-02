import type { BrowserContext, Request, Route } from 'playwright';

/**
 * Cloudflare Turnstile and the Gemies API, as far as the support chat asks for them, answered at
 * their real URLs so no test reaches the network. The answers follow the API's own contract
 * (Gemies `docs/customer-support.md`): a support session's token is one visitor, and a token that is
 * over is a 401 `support_session_required`.
 */
const OXANA = '01a2d51f-01f7-759f-9ca5-06c6d1582b0d';
const API = 'https://api.gemies.ai';
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
const CONVERSATION = '01a2d51f-0000-7000-8000-00000000000';

/** Cloudflare's widget, passing at once and remembering what it was asked. */
const TURNSTILE_STUB = `window.turnstile = {
  render: (host, options) => {
    (window.turnstileRenders ??= []).push({
      sitekey: options.sitekey, appearance: options.appearance, language: options.language,
      attached: host.isConnected, inDialog: Boolean(host.closest('[role=dialog]')),
    });
    setTimeout(() => options.callback('human-' + window.turnstileRenders.length), 0);
    return 'widget';
  },
  remove: () => {},
};`;

interface Seen {
  call: string;
  authorization: string | undefined;
  tenant: string | undefined;
  body: Record<string, unknown> | null;
}

export class SupportFixture {
  /** Requests to the Gemies API, in order. */
  readonly seen: Seen[] = [];
  scriptRequests = 0;
  /** `blocked` refuses Turnstile's script; `hang` never answers it. */
  turnstile: 'passes' | 'blocked' | 'hang' = 'passes';
  /** Refuses `POST /support/session` with this status and code. */
  refusal: [number, string] | null = null;
  handoffFails = false;
  private readonly over = new Set<string>();
  private sessions = 0;
  private conversations = 0;

  /** The visitor's session ends on the server. */
  expire() {
    this.over.add(`Bearer visitor-${this.sessions}`);
  }

  calls(path: string): Seen[] {
    return this.seen.filter(({ call }) => call.endsWith(path));
  }

  /** Call before the test's own catch-all route falls back; `true` when it answered. */
  async answer(route: Route, origin: string): Promise<boolean> {
    const request = route.request();
    const url = new URL(request.url());
    if (`${url.origin}${url.pathname}` === TURNSTILE) {
      this.scriptRequests += 1;
      if (this.turnstile === 'blocked') await route.abort();
      else if (this.turnstile === 'passes')
        await route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB });
      return true;
    }
    if (url.origin !== API) return false;
    const cors = {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST',
      'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
    };
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors });
      return true;
    }
    const { status = 200, json, sse } = this.reply(request, url);
    await route.fulfill({
      status,
      headers: { ...cors, 'content-type': sse ? 'text/event-stream' : 'application/json' },
      body: sse ?? JSON.stringify(json),
    });
    return true;
  }

  private reply(request: Request, url: URL): { status?: number; json?: unknown; sse?: string } {
    const headers = request.headers();
    const call = `${request.method()} ${url.pathname}`;
    const body = request.postDataJSON() as Record<string, unknown> | null;
    const { authorization } = headers;
    this.seen.push({ call, authorization, tenant: headers['x-support-tenant'], body });

    if (call === 'POST /support/session') {
      if (this.refusal) {
        const [status, error] = this.refusal;
        return { status, json: { error, message: error } };
      }
      this.sessions += 1;
      return { json: { token: `visitor-${this.sessions}`, expiresInSeconds: 1800 } };
    }
    if (call === 'POST /support/handoff') {
      return this.handoffFails
        ? { status: 503, json: { error: 'unavailable' } }
        : { json: { ok: true, ticketId: 'ticket', status: 'open', ticketToken: null } };
    }
    if (!authorization || this.over.has(authorization)) {
      return {
        status: 401,
        json: { error: { code: 'support_session_required', message: 'Verify again' } },
      };
    }
    if (call === `GET /v1/agents/${OXANA}/profile`) {
      return { json: { id: OXANA, name: 'Oxana', color: 'teal', starters: [], features: [] } };
    }
    if (call === 'GET /v1/conversations') {
      return { json: { conversations: [], nextCursor: null, hasMore: false } };
    }
    const conversation = (id: string) => ({
      id,
      agentId: OXANA,
      title: 'Support',
      createdAt: '2027-01-01T00:00:00Z',
      updatedAt: '2027-01-01T00:00:00Z',
      unreadCount: 0,
    });
    if (call === 'POST /v1/conversations/new') {
      this.conversations += 1;
      return { json: conversation(`${CONVERSATION}${this.conversations}`) };
    }
    if (call.startsWith('GET /v1/conversations/')) {
      return { json: { ...conversation(url.pathname.replace(/^.*\//, '')), messages: [] } };
    }
    if (call === 'POST /v1/chat/completions') {
      const words = JSON.stringify({
        choices: [{ index: 0, delta: { content: 'Oxana answers here.' } }],
      });
      return { sse: `data: ${words}\n\ndata: [DONE]\n\n` };
    }
    return { status: 403, json: { error: { code: 'support_route_unsupported', message: call } } };
  }
}

/** What Cloudflare's widget was asked to draw in `page`. */
export interface TurnstileRender {
  sitekey: string;
  appearance: string;
  language: string;
  attached: boolean;
  inDialog: boolean;
}

/** Everything offline: the page's own files, the fixture, and `other` for the rest. */
export async function routeSupport(
  context: BrowserContext,
  origin: string,
  fixture: SupportFixture,
  other: (route: Route, url: URL) => Promise<void> | undefined = () => undefined,
) {
  await context.route('**/*', async (route) => {
    if (await fixture.answer(route, origin)) return;
    const url = new URL(route.request().url());
    const answered = other(route, url);
    if (answered) return answered;
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/'))
      return route.fulfill({ status: 503, json: { error: 'Offline test' } });
    return route.continue();
  });
}
