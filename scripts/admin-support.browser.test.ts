/**
 * The support inbox (`/admin/support`) against the built site, with Gemies'
 * staff API and the Oxy API mocked at the network boundary: who gets in and
 * what everybody else is told, then a ticket worked from list to decision.
 *
 * The mock answers a request only if its headers are ones Gemies' CORS list
 * accepts, so a header added on the way fails here and not in production.
 *
 * Runs in `postbuild`, like the other browser checks.
 */
import { strict as assert } from 'node:assert';
import { chromium, type BrowserContext, type Page, type Route } from 'playwright';
import type {
  Decision,
  StaffMessage,
  TicketDetail,
  TicketSummary,
} from '../src/lib/support-staff/client';
import { appMounted } from './browser-handoff';

const OXY_API = 'https://api.oxy.so';
const GEMIES_API = 'https://api.gemies.ai';
const GEMIES_HEADERS = ['accept', 'authorization', 'content-type', 'x-support-tenant'];

const reserved = Bun.serve({ port: 0, fetch: () => new Response('reserved') });
const port = reserved.port;
reserved.stop(true);
const preview = process.env.TEST_ORIGIN
  ? undefined
  : Bun.spawn(
      [
        'bun',
        'x',
        'vite',
        'preview',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--strictPort',
      ],
      { stdout: 'ignore', stderr: 'ignore' },
    );
const origin = process.env.TEST_ORIGIN || `http://127.0.0.1:${port}`;
if (preview) {
  let ready = false;
  for (let attempt = 0; attempt < 50 && !ready; attempt++) {
    try {
      ready = (await fetch(origin)).ok;
    } catch {
      /* Preview is starting. */
    }
    if (!ready) await Bun.sleep(100);
  }
  if (!ready) {
    preview.kill();
    throw new Error('Vite preview did not start');
  }
}

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const ACCESS_TOKEN = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
  sub: 'user_ada',
  userId: 'user_ada',
  sessionId: 'session_ada',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.test`;

const NOW = '2027-01-02T10:00:00.000Z';

function summary(id: string, change: Partial<TicketSummary> = {}): TicketSummary {
  return {
    id,
    tenantId: 'oxy',
    channel: 'email',
    category: 'refund',
    status: 'open',
    subject: `Subject of ${id}`,
    requesterEmail: 'customer@example.com',
    requesterName: 'Casey Customer',
    identity: 'unverified',
    assigneeId: null,
    assigneeName: null,
    locale: 'es',
    messageCount: 3,
    lastMessageAt: NOW,
    awaitingStaff: true,
    createdAt: NOW,
    updatedAt: NOW,
    resolvedAt: null,
    ...change,
  };
}

function message(id: string, change: Partial<StaffMessage>): StaffMessage {
  return {
    id,
    senderType: 'customer',
    senderName: null,
    senderId: null,
    body: `Body of ${id}`,
    internal: false,
    via: 'widget',
    emailDelivery: 'none',
    attachments: [],
    createdAt: NOW,
    ...change,
  };
}

/** One Gemies, with the state a test needs and a record of what was written to it. */
class Gemies {
  staff: 'staff' | 'not-staff' | 'down' = 'staff';
  failNextWrite: number | null = null;
  writes: { action: string; body: Record<string, unknown> }[] = [];
  lists: URLSearchParams[] = [];
  refusedHeaders: string[] = [];
  ticket: TicketDetail = {
    ...summary('t1'),
    reason: 'Asked for a person',
    clientContext: '/pricing',
    aiNoticeVersion: '2026-12',
    userId: null,
  };
  messages: StaffMessage[] = [
    message('m1', {
      via: 'email',
      attachments: [{ filename: 'invoice.pdf', contentType: 'application/pdf', size: 1 }],
    }),
    message('m2', { senderType: 'ai' }),
    message('m3', {
      senderType: 'staff',
      via: 'staff',
      senderName: 'Bea',
      emailDelivery: 'failed',
    }),
    message('m4', { senderType: 'staff', via: 'staff', senderName: 'Bea', internal: true }),
  ];
  decisions: Decision[] = [
    {
      id: 'd1',
      kind: 'refund',
      outcome: 'denied',
      note: 'Outside the refund window',
      amountMinor: null,
      currency: null,
      reviewerId: 'user_bea',
      reviewerName: 'Bea',
      decidedAt: NOW,
    },
  ];

  answer(method: string, url: URL, body: Record<string, unknown>, bearer: string | undefined) {
    const path = url.pathname.replace('/support/staff', '');
    if (path === '/me') {
      if (this.staff === 'down') return { status: 503, json: { error: 'oxy_unavailable' } };
      const isStaff = bearer !== undefined && this.staff === 'staff';
      return {
        status: 200,
        json: {
          userId: bearer ? 'user_ada' : null,
          isStaff,
          permission: 'support.operate',
          ...(isStaff
            ? { tenants: [{ id: 'oxy', name: 'Oxy', supportEmail: 'support@oxy.so' }] }
            : {}),
        },
      };
    }
    if (path === '/oxy/tickets') {
      this.lists.push(url.searchParams);
      const more = url.searchParams.has('cursor');
      return {
        status: 200,
        json: {
          tickets: more
            ? [summary('t2', { channel: 'widget', identity: 'account' })]
            : [this.ticket],
          nextCursor: more ? null : 'next',
          counts: { open: 12, pending: 3, resolved: 40, closed: 1200, unassigned: 7 },
        },
      };
    }
    if (method === 'GET')
      return {
        status: 200,
        json: {
          ticket: this.ticket,
          messages: this.messages,
          decisions: this.decisions,
          audit: [],
        },
      };
    return this.write(path.split('/').pop() ?? '', body);
  }

  private write(action: string, body: Record<string, unknown>) {
    this.writes.push({ action, body });
    if (this.failNextWrite) {
      const status = this.failNextWrite;
      this.failNextWrite = null;
      return { status, json: { error: 'unavailable' } };
    }
    if (action === 'reply' || action === 'notes') {
      const added = message(`m${this.messages.length + 1}`, {
        senderType: 'staff',
        via: 'staff',
        body: String(body.body),
        internal: action === 'notes',
        emailDelivery: action === 'notes' ? 'none' : 'pending',
      });
      this.messages = [...this.messages, added];
      if (action === 'reply')
        this.ticket = { ...this.ticket, status: 'pending', awaitingStaff: false };
      return { status: 201, json: { message: added, ticket: this.ticket } };
    }
    if (action === 'assign') {
      const assignee = body.assignee as 'me' | null | { username: string };
      const name = assignee === null ? null : assignee === 'me' ? 'Ada' : assignee.username;
      this.ticket = {
        ...this.ticket,
        assigneeId: assignee === null ? null : assignee === 'me' ? 'user_ada' : 'user_other',
        assigneeName: name,
      };
    }
    if (action === 'status')
      this.ticket = { ...this.ticket, status: body.status as TicketDetail['status'] };
    if (action === 'decisions') {
      const decision = {
        id: `d${this.decisions.length + 1}`,
        amountMinor: null,
        currency: null,
        reviewerId: 'user_ada',
        reviewerName: 'Ada',
        decidedAt: NOW,
        ...body,
      } as Decision;
      this.decisions = [...this.decisions, decision];
      return { status: 201, json: { decision } };
    }
    return { status: 200, json: { ticket: this.ticket } };
  }
}

const cors = (allowed: string) => ({
  'access-control-allow-origin': origin,
  'access-control-allow-methods': 'GET, POST',
  'access-control-allow-headers': allowed,
});

async function routeGemies(route: Route, url: URL, gemies: Gemies) {
  const request = route.request();
  const headers = cors(GEMIES_HEADERS.join(', '));
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  const sent = request.headers();
  gemies.refusedHeaders.push(
    ...Object.keys(sent).filter((name) => name.startsWith('x-') && !GEMIES_HEADERS.includes(name)),
  );
  const body = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>;
  return route.fulfill({
    headers,
    ...gemies.answer(request.method(), url, body, sent.authorization),
  });
}

/** The Oxy API as far as the SDK's session restore needs it, the site's own API, and Gemies. */
async function routeAll(context: BrowserContext, gemies: Gemies, isSiteAdmin: boolean) {
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    // The site's API: same origin in development, its own host in a CI build.
    if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/admin/me') {
      const headers = cors('*, authorization');
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      return route.fulfill({
        headers,
        json: {
          authenticated: true,
          isAdmin: isSiteAdmin,
          userId: 'user_ada',
          username: 'ada',
          permission: 'website.content.manage',
        },
      });
    }
    if (url.origin === GEMIES_API) return routeGemies(route, url, gemies);
    if (url.origin !== OXY_API) return route.abort();
    const headers = { ...cors('*'), 'access-control-allow-credentials': 'true' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const path = url.pathname.replace(/^\/api(?=\/)/, '');
    if (path.startsWith('/auth/oauth/client/'))
      return route.fulfill({
        headers,
        json: {
          application: {
            id: 'oxy_website',
            name: 'Oxy',
            type: 'first_party',
            isOfficial: true,
            isInternal: false,
            scopes: [],
          },
        },
      });
    if (path === '/users/me')
      return route.fulfill({
        headers,
        json: {
          id: 'user_ada',
          _id: 'user_ada',
          username: 'ada',
          name: { first: 'Ada', last: 'Lovelace', displayName: 'Ada Lovelace' },
        },
      });
    return route.fulfill({ status: 404, headers, json: { error: 'Not mocked' } });
  });
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const errors: string[] = [];

async function open(
  gemies: Gemies,
  {
    signedIn = true,
    isSiteAdmin = false,
    locale = 'en',
    path = '/admin/support/',
    viewport = { width: 1440, height: 1000 },
  } = {},
): Promise<Page> {
  const context = await browser.newContext({ viewport, timezoneId: 'UTC' });
  await routeAll(context, gemies, isSiteAdmin);
  await context.addInitScript(
    ({ token, language }) => {
      localStorage.setItem('oxy:locale', language);
      if (!token) return;
      localStorage.setItem(
        'oxy.auth.v1',
        JSON.stringify({ sessionId: 'session_ada', userId: 'user_ada' }),
      );
      localStorage.setItem(
        'oxy.auth.token.v1',
        JSON.stringify({
          accessToken: token,
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        }),
      );
    },
    { token: signedIn ? ACCESS_TOKEN : '', language: locale },
  );
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${origin}${path}`);
  await appMounted(page);
  return page;
}

const gate = (page: Page, state: string) =>
  page.locator(`[data-support-gate="${state}"]`).waitFor({ timeout: 20_000 });
const shots = process.env.SCREENSHOT_DIR;
const shoot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
};

async function gates() {
  const signedOut = await open(new Gemies(), { signedIn: false });
  await gate(signedOut, 'signed-out');
  await signedOut.context().close();

  const outsider = new Gemies();
  outsider.staff = 'not-staff';
  // A site admin without Gemies' key is refused here like anybody else.
  const refused = await open(outsider, { isSiteAdmin: true });
  await gate(refused, 'not-staff');
  await refused.getByText('support.operate').waitFor();
  await refused.getByText('Site Settings').first().waitFor();
  assert.equal(outsider.lists.length, 0, 'No ticket is asked for without the key');
  await refused.context().close();

  const outage = new Gemies();
  outage.staff = 'down';
  const unknown = await open(outage);
  await gate(unknown, 'unavailable');
  assert.equal(await unknown.locator('[data-support-gate="not-staff"]').count(), 0);
  outage.staff = 'staff';
  await unknown.getByRole('button', { name: 'Try again', exact: true }).click();
  await unknown.getByRole('link', { name: /Subject of t1/ }).waitFor();
  await unknown.context().close();
  console.log('PASS support gate: signed out, not staff, unavailable and back');
}

async function desk() {
  const gemies = new Gemies();
  const page = await open(gemies);
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const written = () => gemies.writes.at(-1);

  // The list: counts, a second page, a filter, and only this section in the menu.
  await page.getByRole('link', { name: /Subject of t1/ }).waitFor({ timeout: 20_000 });
  await button('Active (15)').waitFor();
  await button('Closed (1,200)').waitFor();
  assert.equal(await page.getByText('Site Settings').count(), 0, 'Support staff only see support');
  await button('Show more').click();
  await page.getByRole('link', { name: /Subject of t2/ }).waitFor();
  assert.equal(gemies.lists.at(-1)?.get('cursor'), 'next');
  await page.getByLabel('Search tickets').first().fill('invoice');
  await page.keyboard.press('Enter');
  await button('Resolved (40)').click();
  await page.waitForFunction(() => document.querySelector('[aria-busy="true"]') === null);
  const last = gemies.lists.at(-1);
  assert.deepEqual([last?.get('status'), last?.get('q')], ['resolved', 'invoice']);
  await shoot(page, 'inbox');

  // The ticket, reached with the keyboard.
  await page.getByRole('link', { name: /Subject of t1/ }).focus();
  await page.keyboard.press('Enter');
  const subject = page.getByRole('heading', { name: 'Subject of t1' });
  await subject.waitFor();
  assert.ok(await subject.evaluate((node) => node === document.activeElement), 'Focus moves in');
  const note = page.locator('[data-support-message="internal"]');
  await note.getByText('Internal: never sent to the customer').waitFor();
  await page.getByText('Email: not delivered').waitFor();
  await page.getByText('By email', { exact: true }).waitFor();
  await page.getByText('invoice.pdf').waitFor();
  await page.getByTestId('support-identity-warning').waitFor();
  await page.getByText('Outside the refund window').waitFor();
  await page.getByText('Decided by Bea').waitFor();
  await shoot(page, 'ticket');

  // A reply that fails keeps its text and its request id.
  const reply = page.getByLabel('Your reply').first();
  await reply.fill('We are looking into it');
  gemies.failNextWrite = 503;
  await button('Send reply').click();
  await page.getByText('Your text is still here.').waitFor();
  assert.equal(await reply.inputValue(), 'We are looking into it');
  const firstTry = written();
  await button('Send reply').click();
  await page.getByText('Reply sent.').waitFor();
  assert.equal(written()?.action, 'reply');
  assert.deepEqual(written()?.body, firstTry?.body, 'A retry is the same request');
  assert.equal(await reply.inputValue(), '');
  await page.getByText('Email: sending').waitFor();

  await page.getByLabel('Your note').first().fill('Called them');
  await button('Add note').click();
  await page.getByText('Note added.').waitFor();
  assert.equal(written()?.action, 'notes');
  // The thread is refreshed after the write: wait for the note itself, not for a count read in between.
  await page.waitForFunction(
    () => document.querySelectorAll('[data-support-message="internal"]').length === 2,
  );
  assert.equal(await note.count(), 2);

  await button('Assign to me').click();
  await page.getByText('Ticket assigned.').waitFor();
  assert.deepEqual(written()?.body, { assignee: 'me' });
  await button('Unassign').click();
  await page.getByText('Ticket unassigned.').waitFor();
  assert.deepEqual(written()?.body, { assignee: null });
  await page.getByLabel('Oxy username').first().fill('@bea');
  await button('Assign').click();
  await page.getByText('Assigned to bea').waitFor();
  assert.deepEqual(written()?.body, { assignee: { username: 'bea' } });

  const choose = async (label: string, option: string) => {
    await page.getByLabel(label, { exact: true }).first().click();
    await page.getByRole('option', { name: option }).click();
  };
  await choose('Ticket status', 'Resolved');
  await page.getByText('Status changed: Resolved.').waitFor();
  assert.deepEqual(written()?.body, { status: 'resolved' });

  // A decision: nothing to record until it is complete, and the amount is read back first.
  const record = button('Record decision');
  assert.ok(await record.isDisabled());
  await choose('Decision', 'Approved');
  await page.getByLabel('Reason for the decision').first().fill('Charged twice');
  assert.ok(await record.isDisabled(), 'An approved refund needs its amount');
  const amount = page.getByLabel('Amount to refund').first();
  await amount.fill('1,234');
  await page.getByText('Enter an amount above zero', { exact: false }).waitFor();
  await amount.fill('12,50');
  await page.getByText('Amount that will be recorded: €12.50').waitFor();
  await record.click();
  await page.getByText('Decision recorded.').waitFor();
  assert.deepEqual(written()?.body, {
    kind: 'refund',
    outcome: 'approved',
    note: 'Charged twice',
    amountMinor: 1250,
    currency: 'EUR',
  });
  await page.getByText('Decided by Ada').waitFor();

  await page.getByRole('link', { name: 'Back to tickets' }).click();
  await page.getByRole('link', { name: /Subject of t1/ }).waitFor();
  assert.equal(
    await page.getByLabel('Search tickets').first().inputValue(),
    'invoice',
    'The filters are still set',
  );
  assert.deepEqual(gemies.refusedHeaders, [], 'Only headers Gemies accepts');
  await page.context().close();
  console.log('PASS support desk: list, ticket, reply, note, assignment, status, decision');
}

async function arabicOnAPhone() {
  const page = await open(new Gemies(), {
    isSiteAdmin: true,
    locale: 'ar',
    path: '/admin/support/t1/',
    viewport: { width: 390, height: 844 },
  });
  await page.getByRole('heading', { name: 'المحادثة' }).waitFor({ timeout: 20_000 });
  const layout = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  assert.deepEqual(layout, { lang: 'ar', dir: 'rtl', overflow: 0 });
  await shoot(page, 'ticket-ar-phone');

  // The other sections are in English and must not stay mirrored.
  await page.evaluate(() => {
    history.pushState({}, '', '/admin/settings/');
    dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  });
  await page.waitForFunction(() => document.documentElement.dir === 'ltr');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  await page.context().close();
  console.log('PASS support in Arabic: right to left, no sideways scroll, left behind on leaving');
}

try {
  await Promise.all([gates(), desk(), arabicOnAPhone()]);
  assert.deepEqual(errors, [], 'No page errors');
} finally {
  await browser.close();
  preview?.kill();
}
