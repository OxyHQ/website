/**
 * A signed-out visitor's way to Oxana (Gemies ADR 0054): pass Turnstile, trade it for a support
 * session (`POST /support/session`, 30 minutes) and hand its token to the dialog. The token lives in
 * memory only; the page's session id, which paces requests and opens nothing, lives for the tab.
 */
import { SUPPORT_API_URL, SUPPORT_TENANT_ID, TURNSTILE_SITE_KEY } from './support';
import { solveChallenge } from './turnstile';

const SESSION_ID_KEY = 'oxy-support-session';
const REQUEST_TIMEOUT_MS = 15_000;
/** A session about to end is not opened on: it would expire in the first messages. */
const EXPIRY_MARGIN_MS = 60_000;
/** The endpoint's limit for `reason`. */
export const HANDOFF_REASON_MAX = 1_000;

interface VisitorSession {
  token: string;
  expiresAt: number;
  /** Which session this is: a chat opened on another one starts afresh. */
  generation: number;
}

let session: VisitorSession | null = null;
let generations = 0;
let verifying: Promise<VisitorSession> | null = null;
let sessionId: string | null = null;

/** The tab's id, or the document's where storage is blocked. */
function pageSessionId(): string {
  if (sessionId) return sessionId;
  try {
    sessionId = window.sessionStorage.getItem(SESSION_ID_KEY);
  } catch {
    /* storage blocked */
  }
  sessionId ??= crypto.randomUUID();
  try {
    window.sessionStorage.setItem(SESSION_ID_KEY, sessionId);
  } catch {
    /* storage blocked */
  }
  return sessionId;
}

function post(
  path: string,
  body: Record<string, unknown>,
  accountToken?: string,
): Promise<Response> {
  return fetch(`${SUPPORT_API_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accountToken ? { Authorization: `Bearer ${accountToken}` } : {}),
    },
    credentials: 'omit',
    body: JSON.stringify({ tenantId: SUPPORT_TENANT_ID, sessionId: pageSessionId(), ...body }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

async function verify(locale: string): Promise<VisitorSession> {
  const turnstileToken = await solveChallenge(TURNSTILE_SITE_KEY, locale);
  const response = await post('/support/session', { locale, turnstileToken });
  if (!response.ok) throw new Error(`Support session refused (${response.status})`);
  const { token, expiresInSeconds } = (await response.json()) as {
    token?: unknown;
    expiresInSeconds?: unknown;
  };
  if (typeof token !== 'string' || token === '' || typeof expiresInSeconds !== 'number')
    throw new Error('Support session answered without a token');
  session = {
    token,
    expiresAt: Date.now() + expiresInSeconds * 1000,
    generation: ++generations,
  };
  return session;
}

/** A new session, asked for once however many want it. Rejects when there is none to be had. */
function renew(locale: string): Promise<VisitorSession> {
  session = null;
  verifying ??= verify(locale).finally(() => {
    verifying = null;
  });
  return verifying;
}

/** The session to open a chat on: the one held while it lasts, else a new one. */
export function ensureVisitorSession(locale: string): Promise<VisitorSession> {
  if (session && session.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return Promise.resolve(session);
  return renew(locale);
}

/**
 * What the dialog sends instead of an Oxy session. The server says when it has expired; a renewal
 * that fails leaves no token, and the dialog keeps the message with its Retry, which asks again.
 */
export function visitorCredential(locale: string) {
  return {
    getAccessToken: async () => session?.token ?? null,
    extraHeaders: { 'X-Support-Tenant': SUPPORT_TENANT_ID },
    onSessionExpired: () =>
      renew(locale).then(
        () => undefined,
        () => undefined,
      ),
  };
}

/** What the chat hands over when somebody asks for a person in it (the SDK's `onRequestHuman`). */
export interface SupportConversation {
  conversationId: string | undefined;
  aiNoticeVersion: string;
  transcript: { role: 'user' | 'assistant'; content: string }[];
}

/**
 * Asks for a person (`POST /support/handoff`). A signed-in person goes as their account, with
 * `accountToken`; a visitor leaves an `email`, and their chat's token is never sent here.
 */
export async function requestPerson({
  conversation,
  accountToken,
  ...request
}: {
  reason: string;
  locale: string;
  clientContext: string;
  email?: string;
  accountToken?: string;
  conversation?: SupportConversation;
}): Promise<boolean> {
  try {
    const response = await post(
      '/support/handoff',
      {
        ...request,
        conversationId: conversation?.conversationId,
        transcript: conversation?.transcript ?? [],
        // Required. Where the chat never opened nobody was shown a notice, and the record says so.
        aiNoticeVersion: conversation?.aiNoticeVersion ?? 'not-shown',
      },
      accountToken,
    );
    return response.ok;
  } catch {
    return false;
  }
}
