/**
 * The Gemies support staff API (`/support/staff/*`), called straight from the
 * browser with the person's own Oxy session.
 *
 * Who may answer customers is Gemies' decision, not this site's: the operator
 * key `support.operate`, checked by that API on every request. Being a site
 * admin (`website.content.manage`) grants nothing here, and the reverse.
 *
 * It uses a plain `fetch` rather than the SDK's linked client: that client adds
 * telemetry headers, and Gemies' `/support` CORS list accepts only
 * `Authorization`, `Content-Type`, `Accept` and `X-Support-Tenant`.
 */

import { SUPPORT_API_URL } from '../support';

/** A request with no answer by then counts as unavailable, never as a refusal. */
const REQUEST_TIMEOUT_MS = 20_000;

export const TICKET_STATUSES = ['open', 'pending', 'resolved', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_CATEGORIES = [
  'general',
  'billing',
  'refund',
  'account_deletion',
  'security',
  'other',
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_CHANNELS = ['widget', 'email'] as const;
export type TicketChannel = (typeof TICKET_CHANNELS)[number];

export const DECISION_KINDS = ['refund', 'account_deletion'] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];

export const DECISION_OUTCOMES = ['approved', 'denied'] as const;
export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];

export const MESSAGE_MAX_LENGTH = 10_000;
export const DECISION_NOTE_MAX_LENGTH = 2_000;

export interface SupportTenant {
  id: string;
  name: string;
  supportEmail: string;
}

export interface StaffMe {
  userId: string | null;
  isStaff: boolean;
  permission: string;
  tenants: SupportTenant[];
}

export interface TicketSummary {
  id: string;
  tenantId: string;
  channel: TicketChannel;
  category: TicketCategory;
  status: TicketStatus;
  subject: string;
  requesterEmail: string | null;
  requesterName: string | null;
  /** `account` only when a signed-in Oxy session opened it; anything typed is `unverified`. */
  identity: 'account' | 'unverified';
  assigneeId: string | null;
  assigneeName: string | null;
  locale: string | null;
  messageCount: number;
  lastMessageAt: string;
  awaitingStaff: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface TicketDetail extends TicketSummary {
  reason: string | null;
  clientContext: string | null;
  aiNoticeVersion: string | null;
  userId: string | null;
}

export type SenderType = 'customer' | 'ai' | 'staff' | 'system';
export type EmailDelivery = 'none' | 'pending' | 'sent' | 'failed';

export interface StaffMessage {
  id: string;
  senderType: SenderType;
  senderName: string | null;
  senderId: string | null;
  body: string;
  internal: boolean;
  via: 'widget' | 'email' | 'staff';
  emailDelivery: EmailDelivery;
  attachments: { filename: string; contentType: string; size: number }[];
  createdAt: string;
}

export interface Decision {
  id: string;
  kind: DecisionKind;
  outcome: DecisionOutcome;
  note: string;
  amountMinor: number | null;
  currency: string | null;
  reviewerId: string;
  reviewerName: string | null;
  decidedAt: string;
}

export type TicketCounts = Record<TicketStatus | 'unassigned', number>;

export interface TicketPage {
  tickets: TicketSummary[];
  nextCursor: string | null;
  counts: TicketCounts;
}

export interface TicketThread {
  ticket: TicketDetail;
  messages: StaffMessage[];
  decisions: Decision[];
}

/** What the inbox is narrowed to; an empty value means "any". */
export interface TicketFilters {
  statuses: readonly TicketStatus[];
  category: TicketCategory | '';
  channel: TicketChannel | '';
  assignee: 'me' | 'unassigned' | '';
  awaitingStaff: boolean;
  search: string;
}

/** The work still to do: what the inbox opens on. */
export const ACTIVE_STATUSES: readonly TicketStatus[] = ['open', 'pending'];

export const EMPTY_FILTERS: TicketFilters = {
  statuses: ACTIVE_STATUSES,
  category: '',
  channel: '',
  assignee: '',
  awaitingStaff: false,
  search: '',
};

export interface DecisionInput {
  kind: DecisionKind;
  outcome: DecisionOutcome;
  note: string;
  amountMinor?: number;
  currency?: string;
}

/**
 * Why a call failed, in the terms the screen can act on.
 *
 * `not_found` is also what Gemies answers to a signed-in person without the
 * key. `unavailable` (503, any 5xx, no network, a timeout) says nothing about
 * the person: it must never be shown as "you are not staff".
 */
export type SupportErrorKind =
  | 'signed_out'
  | 'not_found'
  | 'invalid'
  | 'conflict'
  | 'rate_limited'
  | 'unavailable'
  | 'unexpected';

export class SupportApiError extends Error {
  readonly kind: SupportErrorKind;
  readonly status: number | null;
  readonly code: string | null;

  constructor(
    kind: SupportErrorKind,
    detail: { status?: number; code?: string; message?: string; cause?: unknown } = {},
  ) {
    super(detail.message ?? `Support API: ${kind}`, { cause: detail.cause });
    this.name = 'SupportApiError';
    this.kind = kind;
    this.status = detail.status ?? null;
    this.code = detail.code ?? null;
  }
}

export function supportErrorKind(error: unknown): SupportErrorKind {
  return error instanceof SupportApiError ? error.kind : 'unexpected';
}

function kindOfStatus(status: number): SupportErrorKind {
  if (status === 401) return 'signed_out';
  if (status === 404) return 'not_found';
  if (status === 400 || status === 413 || status === 422) return 'invalid';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'unavailable';
  return 'unexpected';
}

/** The person's Oxy session, as the client needs it. */
export interface SupportSession {
  /** The current bearer, or `null` when nobody is signed in. Throws when that cannot be told. */
  token(): Promise<string | null>;
  /** A newly minted bearer after a 401, or `null` when the session is over. */
  refresh(): Promise<string | null>;
}

/** The part of the SDK's HTTP client a session is read from. */
interface OxySessionSource {
  getAuthenticatedAccessToken(url: string): Promise<string>;
  refreshAccessToken(reason: 'response-401'): Promise<string | null>;
}

/** The same bearer the site gives the support widget: the person's own Oxy session. */
export function oxySupportSession(http: OxySessionSource, oxyOrigin: string): SupportSession {
  return {
    token: async () => {
      try {
        return await http.getAuthenticatedAccessToken(oxyOrigin);
      } catch (error) {
        if ((error as { code?: unknown } | null)?.code === 'AUTH_REQUIRED') return null;
        throw error;
      }
    },
    refresh: () => http.refreshAccessToken('response-401'),
  };
}

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

function errorBody(body: unknown): { code?: string; message?: string } {
  if (typeof body !== 'object' || body === null) return {};
  const { error, message } = body as { error?: unknown; message?: unknown };
  return {
    ...(typeof error === 'string' ? { code: error } : {}),
    ...(typeof message === 'string' ? { message } : {}),
  };
}

export function ticketQuery(filters: TicketFilters, cursor: string | null, limit = 25): string {
  const params = new URLSearchParams();
  if (filters.statuses.length > 0) params.set('status', filters.statuses.join(','));
  if (filters.category) params.set('category', filters.category);
  if (filters.channel) params.set('channel', filters.channel);
  if (filters.assignee) params.set('assignee', filters.assignee);
  const search = filters.search.trim();
  if (search) params.set('q', search);
  if (filters.awaitingStaff) params.set('awaiting', 'staff');
  params.set('limit', String(limit));
  if (cursor) params.set('cursor', cursor);
  return params.toString();
}

export function createSupportStaffClient(
  session: SupportSession,
  fetchImpl: Fetch = (input, init) => fetch(input, init),
) {
  async function send(
    path: string,
    token: string | null,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    try {
      return await fetchImpl(`${SUPPORT_API_URL}/support/staff${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        credentials: 'omit',
        cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (cause) {
      // The caller gave up (a newer query, an unmount): not a failure to report.
      if (signal?.aborted) throw cause;
      throw new SupportApiError('unavailable', { cause });
    }
  }

  async function currentToken(): Promise<string | null> {
    try {
      return await session.token();
    } catch (cause) {
      throw new SupportApiError('unavailable', { cause });
    }
  }

  async function request<T>(
    path: string,
    { body, signal, anonymous = false }: RequestOptions = {},
  ): Promise<T> {
    const token = await currentToken();
    if (!token && !anonymous) throw new SupportApiError('signed_out', { status: 401 });

    let response = await send(path, token, body, signal);
    if (response.status === 401 && token) {
      // Refused before anything ran, so sending it again cannot do it twice.
      let fresh: string | null;
      try {
        fresh = await session.refresh();
      } catch (cause) {
        throw new SupportApiError('unavailable', { cause });
      }
      if (fresh) response = await send(path, fresh, body, signal);
    }

    let parsed: unknown;
    try {
      const text = await response.text();
      parsed = text ? JSON.parse(text) : undefined;
    } catch (cause) {
      if (signal?.aborted) throw cause;
      if (response.ok) throw new SupportApiError('unexpected', { status: response.status, cause });
    }
    if (!response.ok)
      throw new SupportApiError(kindOfStatus(response.status), {
        status: response.status,
        ...errorBody(parsed),
      });
    return parsed as T;
  }

  const ticketPath = (tenant: string, id: string, action = '') =>
    `/${encodeURIComponent(tenant)}/tickets/${encodeURIComponent(id)}${action}`;

  return {
    /** Who is asking, and whether they may answer customers. Anonymous is an answer too. */
    async me(signal?: AbortSignal): Promise<StaffMe> {
      const me = await request<Partial<StaffMe> | undefined>('/me', { signal, anonymous: true });
      // "Not staff" has to be said, not inferred from an answer we cannot read.
      if (typeof me?.isStaff !== 'boolean') throw new SupportApiError('unexpected');
      return {
        userId: me.userId ?? null,
        isStaff: me.isStaff,
        permission: me.permission ?? 'support.operate',
        tenants: me.tenants ?? [],
      };
    },
    tickets: (
      tenant: string,
      filters: TicketFilters,
      cursor: string | null,
      signal?: AbortSignal,
    ) =>
      request<TicketPage>(
        `/${encodeURIComponent(tenant)}/tickets?${ticketQuery(filters, cursor)}`,
        {
          signal,
        },
      ),
    thread: (tenant: string, id: string, signal?: AbortSignal) =>
      request<TicketThread>(ticketPath(tenant, id), { signal }),
    reply: (tenant: string, id: string, input: { body: string; clientRequestId: string }) =>
      request<{ message: StaffMessage; ticket: TicketSummary }>(ticketPath(tenant, id, '/reply'), {
        body: input,
      }),
    note: (tenant: string, id: string, input: { body: string; clientRequestId: string }) =>
      request<{ message: StaffMessage }>(ticketPath(tenant, id, '/notes'), { body: input }),
    assign: (tenant: string, id: string, assignee: 'me' | null | { username: string }) =>
      request<{ ticket: TicketSummary }>(ticketPath(tenant, id, '/assign'), { body: { assignee } }),
    setStatus: (tenant: string, id: string, status: TicketStatus) =>
      request<{ ticket: TicketSummary }>(ticketPath(tenant, id, '/status'), { body: { status } }),
    decide: (tenant: string, id: string, input: DecisionInput) =>
      request<{ decision: Decision }>(ticketPath(tenant, id, '/decisions'), { body: input }),
  };
}

interface RequestOptions {
  /** Present on a write (POST), absent on a read (GET). */
  body?: unknown;
  signal?: AbortSignal;
  /** Send it without a bearer when nobody is signed in, instead of failing. */
  anonymous?: boolean;
}

export type SupportStaffClient = ReturnType<typeof createSupportStaffClient>;
