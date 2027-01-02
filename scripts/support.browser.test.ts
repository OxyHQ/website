/**
 * Support on the built site: the Gemies dialog opened on Oxana, from the launcher and from /help,
 * signed in and signed out, over `support-fixture.ts`. What is under test is the page's half: who is
 * verified and when, which session the dialog talks with, and what a person is offered when the chat
 * cannot open. The dialog itself is `@gemies/sdk`'s and is tested there.
 */
import { strict as assert } from 'node:assert';
import { type Page, chromium } from 'playwright';
import { appMounted } from './browser-handoff';
import { SupportFixture, type TurnstileRender, routeSupport } from './support-fixture';

const reserved = Bun.serve({ port: 0, fetch: () => new Response('reserved') });
const port = reserved.port;
reserved.stop(true);
const preview = process.env.TEST_ORIGIN
  ? undefined
  : Bun.spawn(
      ['bunx', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
      { stdout: 'ignore', stderr: 'ignore' },
    );
const origin = process.env.TEST_ORIGIN || `http://127.0.0.1:${port}`;
const faircoin = 'https://fairco.in';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
/** An unsigned token in the shape the SDK restores a session from, made here. */
const ACCOUNT_TOKEN = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
  sub: 'user_ada',
  userId: 'user_ada',
  sessionId: 'session_ada',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.test`;

const errors: string[] = [];

async function visit(path: string, { signedIn = false, at = origin } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const fixture = new SupportFixture();
  await routeSupport(context, at, fixture, (route, url) => {
    // The same build, on the FairCoin host.
    if (at === faircoin && url.origin === at && !url.pathname.startsWith('/api/'))
      return route
        .fetch({ url: `${origin}${url.pathname}${url.search}` })
        .then((response) => route.fulfill({ response }));
    if (url.origin !== 'https://api.oxy.so' || !signedIn) return undefined;
    const headers = {
      'access-control-allow-origin': at,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST',
      'access-control-allow-headers':
        route.request().headers()['access-control-request-headers'] ?? '*',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const apiPath = url.pathname.replace(/^\/api(?=\/)/, '');
    if (apiPath === '/users/me') {
      return route.fulfill({
        headers,
        json: { id: 'user_ada', _id: 'user_ada', username: 'ada', name: { displayName: 'Ada' } },
      });
    }
    if (apiPath.startsWith('/auth/oauth/client/')) {
      const application = { id: 'oxy_website', name: 'Oxy', type: 'first_party', isOfficial: true };
      return route.fulfill({
        headers,
        json: { application: { ...application, isInternal: false, scopes: [] } },
      });
    }
    return route.fulfill({ status: 404, headers, json: { error: 'Not mocked' } });
  });
  if (signedIn) {
    await context.addInitScript((accessToken) => {
      const session = { sessionId: 'session_ada', userId: 'user_ada' };
      localStorage.setItem('oxy.auth.v1', JSON.stringify(session));
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
      localStorage.setItem('oxy.auth.token.v1', JSON.stringify({ accessToken, expiresAt }));
    }, ACCOUNT_TOKEN);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (error) => errors.push(`${path}: ${error.message}`));
  await page.goto(`${at}${path}`);
  await appMounted(page);
  return { page, fixture };
}

const launcher = (page: Page) => page.getByTestId('support-launcher');
const dialogNotice = (page: Page) => page.getByText('You are talking to Oxana, an AI assistant');
const composer = (page: Page) => page.getByRole('textbox', { name: 'Your message' }).last();
const personForm = (page: Page) => page.locator('[data-support-person]');
const renders = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { turnstileRenders?: TurnstileRender[] }).turnstileRenders ?? [],
  );
async function say(page: Page, text: string) {
  await composer(page).fill(text);
  await composer(page).press('Enter');
}

const scenarios: Record<string, () => Promise<void>> = {
  async 'a visitor is verified, and talks to Oxana with the session’s token'() {
    const { page, fixture } = await visit('/pricing/');
    // A visitor who only looks is shown nothing and asked for nothing.
    assert.equal(await launcher(page).count(), 0);
    assert.equal(fixture.scriptRequests, 0);
    await page.mouse.move(5, 5);
    await page.keyboard.press('Shift');
    await launcher(page).waitFor();
    assert.equal(
      await launcher(page).getAttribute('aria-label'),
      'Chat with Oxana, our AI assistant',
    );
    assert.equal(fixture.scriptRequests, 0, 'Turnstile loads when the chat is opened, not before');

    await launcher(page).click();
    await dialogNotice(page).waitFor();
    assert.deepEqual(await renders(page), [
      {
        sitekey: '0x4AAAAAAHNoXLBk8FAdaJQz',
        appearance: 'interaction-only',
        language: 'en',
        attached: true,
        inDialog: false,
      },
    ]);
    const [session] = fixture.calls('/support/session');
    const { sessionId, ...sessionBody } = session?.body ?? {};
    assert.deepEqual(sessionBody, { tenantId: 'oxy', locale: 'en', turnstileToken: 'human-1' });
    assert.equal(await page.locator('a[href="mailto:support@oxy.so"]').last().isVisible(), true);

    await say(page, 'How do I change my password?');
    await page.getByText('Oxana answers here.').waitFor();
    const [turn] = fixture.calls('/v1/chat/completions');
    assert.equal(turn?.body?.locale, 'en');
    assert.equal(turn?.body?.clientContext, '/pricing/');
    const chat = fixture.seen.filter(({ call }) => call.includes('/v1/'));
    for (const request of chat) {
      assert.equal(request.authorization, 'Bearer visitor-1', request.call);
      assert.equal(request.tenant, 'oxy', request.call);
    }

    // Asking for a person in the chat sends it along, without the visitor's token.
    await page.getByRole('button', { name: 'Talk to a person' }).last().click();
    await personForm(page).getByRole('textbox', { name: 'Your email' }).fill('visitor@example.com');
    await personForm(page).getByRole('button', { name: 'Request a person' }).click();
    await personForm(page).getByText('Request sent.').waitFor();
    const [handoff] = fixture.calls('/support/handoff');
    assert.equal(handoff?.authorization, undefined);
    assert.equal(handoff?.body?.email, 'visitor@example.com');
    assert.equal(handoff?.body?.sessionId, sessionId);
    assert.equal(handoff?.body?.conversationId, turn?.body?.conversationId);
    assert.deepEqual(handoff?.body?.transcript, [
      { role: 'user', content: 'How do I change my password?' },
      { role: 'assistant', content: 'Oxana answers here.' },
    ]);
  },

  async 'a signed-in person talks with their own session, and is never verified'() {
    const { page, fixture } = await visit('/pricing/', { signedIn: true });
    await launcher(page).waitFor(); // at once, with no sign of intent
    await launcher(page).click();
    await dialogNotice(page).waitFor();
    await say(page, 'Hello');
    await page.getByText('Oxana answers here.').waitFor();
    assert.equal(fixture.scriptRequests, 0);
    assert.equal(fixture.calls('/support/session').length, 0);
    const chat = fixture.seen.filter(({ call }) => call.includes('/v1/'));
    assert.ok(chat.length > 0);
    for (const request of chat) {
      assert.equal(request.authorization, `Bearer ${ACCOUNT_TOKEN}`, request.call);
      assert.equal(request.tenant, undefined, request.call);
    }
    await page.getByRole('button', { name: 'Talk to a person' }).last().click();
    assert.equal(await personForm(page).getByRole('textbox', { name: 'Your email' }).count(), 0);
    await personForm(page).getByRole('button', { name: 'Request a person' }).click();
    await personForm(page).getByText('Request sent.').waitFor();
    assert.equal(fixture.calls('/support/handoff')[0]?.authorization, `Bearer ${ACCOUNT_TOKEN}`);
  },

  async 'a session that ends mid-chat is renewed inside the dialog, in a new conversation'() {
    const { page, fixture } = await visit('/pricing/');
    await page.keyboard.press('Shift');
    await launcher(page).click();
    await dialogNotice(page).waitFor();
    await say(page, 'First question');
    await page.getByText('Oxana answers here.').waitFor();
    fixture.expire();
    await say(page, 'Second question');
    await page.getByText('Second question').waitFor();
    await page.waitForFunction(
      () =>
        (window as unknown as { turnstileRenders: TurnstileRender[] }).turnstileRenders.length ===
        2,
    );
    const answered = () =>
      fixture
        .calls('/v1/chat/completions')
        .filter(({ authorization }) => authorization === 'Bearer visitor-2');
    // The first answer's text is still on the page, so waiting for it proves nothing about the second: wait
    // for the renewed session's own request.
    for (let tries = 0; tries < 200 && answered().length === 0; tries += 1) {
      await page.waitForTimeout(50);
    }
    await page.getByText('Oxana answers here.').waitFor();
    assert.equal((await renders(page))[1]?.attached, true);
    assert.equal(fixture.calls('/support/session').length, 2);
    assert.equal(answered().length, 1);
    assert.notEqual(
      answered()[0]?.body?.conversationId,
      fixture.calls('/v1/chat/completions')[0]?.body?.conversationId,
    );
  },

  async 'a visitor who cannot be verified is offered a person instead of a broken chat'() {
    for (const refusal of [
      [503, 'verification_unavailable'],
      [400, 'verification_failed'],
      null,
    ] as const) {
      const { page, fixture } = await visit('/es/pricing/');
      if (refusal) fixture.refusal = [...refusal];
      else fixture.turnstile = 'blocked';
      await page.keyboard.press('Shift');
      await launcher(page).click();
      await personForm(page).waitFor();
      await personForm(page).getByText('El chat no está disponible ahora mismo').waitFor();
      assert.equal(
        await personForm(page).locator('a').getAttribute('href'),
        'mailto:support@oxy.so',
      );
      assert.equal(fixture.seen.filter(({ call }) => call.includes('/v1/')).length, 0);

      const send = personForm(page).getByRole('button', { name: 'Pedir una persona' });
      await send.click();
      assert.equal(fixture.calls('/support/handoff').length, 0, 'An address is required');
      await personForm(page).getByRole('textbox').first().fill('visitante@example.com');
      await personForm(page).getByRole('textbox').nth(1).fill('Ayuda con mi cuenta');
      fixture.handoffFails = true;
      await send.click();
      await personForm(page).getByRole('alert').last().waitFor();
      fixture.handoffFails = false;
      await send.click();
      await personForm(page).getByRole('status').waitFor();
      const sent = fixture.calls('/support/handoff').at(-1);
      assert.equal(sent?.authorization, undefined);
      assert.equal(sent?.body?.locale, 'es');
      assert.equal(sent?.body?.reason, 'Ayuda con mi cuenta');
    }
  },

  async 'the FairCoin site and the admin area have no support'() {
    const apex = await visit('/', { at: faircoin });
    await apex.page.getByRole('heading', { level: 1, name: /FairCoin/ }).waitFor();
    for (const { page, fixture } of [apex, await visit('/admin', { signedIn: true })]) {
      await page.keyboard.press('Shift');
      await page.mouse.click(5, 5);
      await page.waitForTimeout(500);
      assert.equal(await launcher(page).count(), 0);
      assert.equal(fixture.scriptRequests + fixture.seen.length, 0);
    }
  },
};

try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {
      /* Preview starting. */
    }
    await Bun.sleep(100);
  }
  // Each has a browser context of its own, so they run side by side.
  const passed = await Promise.all(
    Object.entries(scenarios).map(async ([name, run]) => {
      try {
        await run();
        console.log(`PASS support: ${name}`);
        return true;
      } catch (error) {
        console.error(`FAIL support: ${name}`, error);
        return false;
      }
    }),
  );
  assert.deepEqual(errors, []);
  assert.ok(passed.every(Boolean));
} finally {
  await browser.close();
  preview?.kill();
}
