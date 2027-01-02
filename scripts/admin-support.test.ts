/**
 * The support inbox's client and gate, without a network: what each request
 * carries, what each failure means, and that an outage never reads as "you are
 * not staff".
 */
import { describe, expect, test } from 'bun:test';
import {
  createSupportStaffClient,
  EMPTY_FILTERS,
  oxySupportSession,
  SupportApiError,
  ticketQuery,
  type StaffMe,
  type SupportErrorKind,
  type SupportSession,
} from '../src/lib/support-staff/client';
import { nextAttempt } from '../src/lib/support-staff/draft';
import { supportGate } from '../src/lib/support-staff/gate';
import { formatAmountMinor, parseAmountMinor } from '../src/lib/support-staff/money';

interface Call {
  url: string;
  init: RequestInit;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function clientWith(
  answers: (Response | Error)[],
  session: Partial<SupportSession> = {},
): { client: ReturnType<typeof createSupportStaffClient>; calls: Call[] } {
  const calls: Call[] = [];
  const client = createSupportStaffClient(
    { token: async () => 'session-a', refresh: async () => null, ...session },
    async (url, init) => {
      calls.push({ url, init });
      const answer = answers.shift();
      if (!answer) throw new Error('No answer left');
      if (answer instanceof Error) throw answer;
      return answer;
    },
  );
  return { client, calls };
}

async function failure(promise: Promise<unknown>): Promise<SupportApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof SupportApiError) return error;
    throw error;
  }
  throw new Error('It should have failed');
}

const headers = (call: Call | undefined) => call?.init.headers as Record<string, string>;

const staff: StaffMe = {
  userId: 'user_a',
  isStaff: true,
  permission: 'support.operate',
  tenants: [{ id: 'oxy', name: 'Oxy', supportEmail: 'support@oxy.so' }],
};

describe('requests', () => {
  test('carry the session and only the headers Gemies accepts from another origin', async () => {
    const { client, calls } = clientWith([
      json(200, { tickets: [], nextCursor: null, counts: {} }),
      json(201, { message: {}, ticket: {} }),
    ]);
    await client.tickets('oxy', EMPTY_FILTERS, null);
    await client.reply('oxy', 'a/b', { body: 'Hello', clientRequestId: 'request-1' });

    expect(calls[0]?.url).toBe(
      'https://api.gemies.ai/support/staff/oxy/tickets?status=open%2Cpending&limit=25',
    );
    expect(calls[0]?.init.method).toBe('GET');
    expect(headers(calls[0])).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer session-a',
    });
    expect(calls[1]?.url).toBe('https://api.gemies.ai/support/staff/oxy/tickets/a%2Fb/reply');
    expect(calls[1]?.init.method).toBe('POST');
    expect(Object.keys(headers(calls[1])).sort()).toEqual([
      'Accept',
      'Authorization',
      'Content-Type',
    ]);
    expect(JSON.parse(String(calls[1]?.init.body))).toEqual({
      body: 'Hello',
      clientRequestId: 'request-1',
    });
    expect(calls.every((call) => call.init.credentials === 'omit')).toBe(true);
  });

  test('send each write to its route with the body of the contract', async () => {
    const { client, calls } = clientWith(Array.from({ length: 6 }, () => json(200, {})));
    await client.note('oxy', 't1', { body: 'Aside', clientRequestId: 'request-2' });
    await client.assign('oxy', 't1', 'me');
    await client.assign('oxy', 't1', null);
    await client.assign('oxy', 't1', { username: 'ada' });
    await client.setStatus('oxy', 't1', 'resolved');
    await client.decide('oxy', 't1', {
      kind: 'refund',
      outcome: 'approved',
      note: 'Charged twice',
      amountMinor: 1250,
      currency: 'EUR',
    });
    expect(
      calls.map((call) => [call.url.split('/t1/')[1], JSON.parse(String(call.init.body))]),
    ).toEqual([
      ['notes', { body: 'Aside', clientRequestId: 'request-2' }],
      ['assign', { assignee: 'me' }],
      ['assign', { assignee: null }],
      ['assign', { assignee: { username: 'ada' } }],
      ['status', { status: 'resolved' }],
      [
        'decisions',
        {
          kind: 'refund',
          outcome: 'approved',
          note: 'Charged twice',
          amountMinor: 1250,
          currency: 'EUR',
        },
      ],
    ]);
  });

  test('spell every filter and the cursor as the API reads them', () => {
    const query = ticketQuery(
      {
        statuses: ['resolved'],
        category: 'refund',
        channel: 'email',
        assignee: 'unassigned',
        awaitingStaff: true,
        search: '  a & b ',
      },
      'next/1',
    );
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      status: 'resolved',
      category: 'refund',
      channel: 'email',
      assignee: 'unassigned',
      q: 'a & b',
      awaiting: 'staff',
      limit: '25',
      cursor: 'next/1',
    });
    expect(ticketQuery({ ...EMPTY_FILTERS, statuses: [] }, null)).toBe('limit=25');
  });
});

describe('failures', () => {
  const expected: [number, SupportErrorKind][] = [
    [400, 'invalid'],
    [404, 'not_found'],
    [409, 'conflict'],
    [429, 'rate_limited'],
    [500, 'unavailable'],
    [503, 'unavailable'],
  ];
  for (const [status, kind] of expected)
    test(`${status} is ${kind}`, async () => {
      const { client } = clientWith([json(status, { error: 'some_code', message: 'Why' })]);
      const error = await failure(client.thread('oxy', 't1'));
      expect([error.kind, error.status, error.code, error.message]).toEqual([
        kind,
        status,
        'some_code',
        'Why',
      ]);
    });

  test('an error page that is not JSON still keeps its status', async () => {
    const { client } = clientWith([new Response('<h1>Bad gateway</h1>', { status: 502 })]);
    expect((await failure(client.thread('oxy', 't1'))).kind).toBe('unavailable');
  });

  test('no network is unavailable', async () => {
    const { client } = clientWith([new TypeError('Failed to fetch')]);
    expect((await failure(client.me())).kind).toBe('unavailable');
  });

  test('a 401 is retried once with a fresh token, then is an ended session', async () => {
    const renewed = clientWith([json(401, {}), json(200, staff)], {
      refresh: async () => 'session-b',
    });
    expect((await renewed.client.me()).isStaff).toBe(true);
    expect(renewed.calls.map((call) => headers(call).Authorization)).toEqual([
      'Bearer session-a',
      'Bearer session-b',
    ]);

    const over = clientWith([json(401, { error: 'unauthorized' })]);
    expect((await failure(over.client.thread('oxy', 't1'))).kind).toBe('signed_out');
    expect(over.calls).toHaveLength(1);
  });

  test('signed out: only /me is asked, without a bearer', async () => {
    const { client, calls } = clientWith(
      [json(200, { userId: null, isStaff: false, permission: 'support.operate' })],
      { token: async () => null },
    );
    expect(await client.me()).toMatchObject({ userId: null, isStaff: false, tenants: [] });
    expect(headers(calls[0]).Authorization).toBeUndefined();
    expect((await failure(client.thread('oxy', 't1'))).kind).toBe('signed_out');
    expect(calls).toHaveLength(1);
  });
});

describe('the Oxy session', () => {
  const source = (error?: unknown) => ({
    getAuthenticatedAccessToken: async () => {
      if (error) throw error;
      return 'session-a';
    },
    refreshAccessToken: async () => 'session-b',
  });

  test('nobody signed in is an answer; anything else that fails is not', async () => {
    const read = (error?: unknown) =>
      oxySupportSession(source(error), 'https://api.oxy.so').token();
    expect(await read()).toBe('session-a');
    expect(await read(Object.assign(new Error('none'), { code: 'AUTH_REQUIRED' }))).toBeNull();
    await expect(read(new Error('offline'))).rejects.toThrow('offline');
  });
});

describe('the gate', () => {
  const settled = (me: StaffMe | undefined, error: unknown = null) =>
    supportGate({ me, error, isPending: false });

  test('each answer is its own state', () => {
    expect(supportGate({ me: undefined, error: null, isPending: true }).state).toBe('checking');
    expect(settled({ ...staff, userId: null, isStaff: false }).state).toBe('signed-out');
    expect(settled({ ...staff, isStaff: false })).toEqual({
      state: 'not-staff',
      permission: 'support.operate',
    });
    expect(settled(staff)).toMatchObject({ state: 'staff', tenants: staff.tenants });
    expect(settled({ ...staff, tenants: [] }).state).toBe('no-tenants');
  });

  test('no failure is ever "not staff"', async () => {
    for (const answer of [
      json(503, { error: 'oxy_unavailable' }),
      json(500, {}),
      json(404, { error: 'not_found' }),
      json(429, {}),
      json(200, {}),
      new TypeError('Failed to fetch'),
    ]) {
      const error = await failure(clientWith([answer]).client.me());
      expect(settled(undefined, error).state).toBe('unavailable');
    }
    const ended = await failure(clientWith([json(401, {})]).client.me());
    expect(settled(undefined, ended).state).toBe('signed-out');
  });
});

describe('sending the same text again', () => {
  test('keeps its request id, and different text gets another', () => {
    const first = nextAttempt(null, 'Hello');
    expect(first.clientRequestId.length).toBeGreaterThanOrEqual(8);
    expect(first.clientRequestId.length).toBeLessThanOrEqual(80);
    expect(nextAttempt(first, 'Hello')).toBe(first);
    expect(nextAttempt(first, 'Hello again').clientRequestId).not.toBe(first.clientRequestId);
  });
});

describe('a refund amount', () => {
  test('is read in minor units of its currency', () => {
    expect(parseAmountMinor('12.50', 'EUR')).toBe(1250);
    expect(parseAmountMinor('12,5', 'EUR')).toBe(1250);
    expect(parseAmountMinor(' 1234 ', 'JPY')).toBe(1234);
    expect(parseAmountMinor('١٢٫٥٠', 'EUR')).toBe(1250);
    expect(parseAmountMinor('१२', 'INR')).toBe(1200);
  });

  test('is refused rather than guessed', () => {
    for (const text of ['', '0', '-5', '1,234', '1.234,50', '12.345', 'ten', '1e3'])
      expect(parseAmountMinor(text, 'EUR')).toBeNull();
    expect(parseAmountMinor('12.5', 'JPY')).toBeNull();
    expect(parseAmountMinor('99999999999999999999', 'EUR')).toBeNull();
  });

  test('is shown in the language of the page', () => {
    expect(formatAmountMinor(123450, 'EUR', 'de')).toBe('1.234,50\u00a0€');
    expect(formatAmountMinor(1234, 'JPY', 'en')).toBe('¥1,234');
  });
});
