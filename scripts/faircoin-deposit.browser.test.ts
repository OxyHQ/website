/**
 * The FAIR → WFAIR deposit page and the bridge landing around it, in a browser.
 *
 * Every request to the bridge is answered here; none reaches the real service,
 * and a request this test did not expect fails it.
 *
 *   bun scripts/faircoin-deposit.browser.test.ts   (after `bun run build`)
 *   FAIRCOIN_TEST_ORIGIN=http://localhost:5173 bun scripts/faircoin-deposit.browser.test.ts
 */
import assert from 'node:assert/strict';
import { chromium, type Page, type Route } from 'playwright';
import { appMounted } from './browser-handoff';

// Against a running server when FAIRCOIN_TEST_ORIGIN is set; otherwise against
// `vite preview` of `dist/`, the bundle that ships.
const externalOrigin = process.env.FAIRCOIN_TEST_ORIGIN || process.env.TEST_ORIGIN;
const reserved = Bun.serve({ port: 0, fetch: () => new Response('reserved') });
const port = reserved.port;
reserved.stop(true);
const preview = externalOrigin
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
const origin = externalOrigin || `http://127.0.0.1:${port}`;
if (preview) {
  let ready = false;
  for (let attempt = 0; attempt < 50 && !ready; attempt++) {
    try {
      ready = (await fetch(origin)).ok;
    } catch {
      // Preview is starting.
    }
    if (!ready) await Bun.sleep(100);
  }
  if (!ready) {
    preview.kill();
    throw new Error('Vite preview did not start');
  }
}
const BRIDGE = 'https://bridge.fairco.in';
const BASE_ADDRESS = '0x52908400098527886E0F7030069857D2E4169EE7';
const FAIR_ADDRESS = 'FTestDepositAddress1111111111111111111';
const DEPOSIT_ID = '0123456789abcdef01234567';

type Locale = 'en' | 'es' | 'ca';
const LOCALES: readonly Locale[] = ['en', 'es', 'ca'];

/** What each language says on the page, so a leftover English string fails here. */
const WORDS = {
  en: {
    title: 'Deposit FAIR, receive WFAIR',
    submit: 'Get deposit address',
    minimum: 'Minimum deposit: 10 FAIR',
    invalid: 'That is not a valid Base address',
    empty: 'Enter a Base address.',
    rateLimited: 'Too many requests',
    network: 'Could not reach the bridge',
    awaiting: 'Waiting for your deposit',
    detected: 'Deposit detected',
    minted: 'WFAIR minted',
  },
  es: {
    title: 'Deposita FAIR, recibe WFAIR',
    submit: 'Obtener dirección de depósito',
    minimum: 'Depósito mínimo: 10 FAIR',
    invalid: 'No es una dirección de Base válida',
    empty: 'Introduce una dirección de Base.',
    rateLimited: 'Demasiadas solicitudes',
    network: 'No se pudo contactar con el puente',
    awaiting: 'Esperando tu depósito',
    detected: 'Depósito detectado',
    minted: 'WFAIR emitido',
  },
  ca: {
    title: 'Diposita FAIR, rep WFAIR',
    submit: 'Obtén l’adreça de dipòsit',
    minimum: 'Dipòsit mínim: 10 FAIR',
    invalid: 'No és una adreça de Base vàlida',
    empty: 'Introdueix una adreça de Base.',
    rateLimited: 'Massa sol·licituds',
    network: 'No s’ha pogut contactar amb el pont',
    awaiting: 'Esperant el teu dipòsit',
    detected: 'Dipòsit detectat',
    minted: 'WFAIR emès',
  },
} as const;

const prefix = (locale: Locale) => (locale === 'en' ? '' : `/${locale}`);
const depositUrl = (locale: Locale) => `${origin}${prefix(locale)}/faircoin/bridge/deposit/`;
const landingUrl = (locale: Locale) => `${origin}${prefix(locale)}/faircoin/bridge/`;

interface Bridge {
  intents: unknown[];
  statusReads: string[];
  unexpected: string[];
  /** The next answer to an intent request. */
  intent: (route: Route) => Promise<void>;
  status: { status: string; fairConfirmations: number; amountSats: string; mintTx: string | null };
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    body: JSON.stringify(body),
  });

async function mockBridge(page: Page): Promise<Bridge> {
  const bridge: Bridge = {
    intents: [],
    statusReads: [],
    unexpected: [],
    intent: (route) =>
      json(route, 201, {
        id: DEPOSIT_ID,
        baseAddress: BASE_ADDRESS.toLowerCase(),
        fairAddress: FAIR_ADDRESS,
        hdIndex: 7,
        status: 'AWAITING',
      }),
    status: { status: 'AWAITING', fairConfirmations: 0, amountSats: '0', mintTx: null },
  };
  await page.route(`${BRIDGE}/**`, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === 'OPTIONS') return json(route, 204, {});
    if (pathname === '/api/bridge/deposit/intent' && request.method() === 'POST') {
      bridge.intents.push(request.postDataJSON());
      return bridge.intent(route);
    }
    if (pathname === `/api/bridge/deposit/status/${DEPOSIT_ID}`) {
      bridge.statusReads.push(pathname);
      const { status, fairConfirmations, amountSats, mintTx } = bridge.status;
      return json(route, 200, {
        id: DEPOSIT_ID,
        baseAddress: BASE_ADDRESS.toLowerCase(),
        fairAddress: FAIR_ADDRESS,
        status,
        fairTxid: null,
        fairConfirmations,
        amountSats,
        baseMintTxHash: mintTx,
        createdAt: '2027-01-02T00:00:00.000Z',
        updatedAt: '2027-01-02T00:00:00.000Z',
      });
    }
    if (pathname.startsWith('/api/bridge/deposit/status/'))
      return json(route, 404, { error: 'not_found' });
    if (pathname === '/api/bridge/reserves') return json(route, 503, { error: 'no_snapshot' });
    bridge.unexpected.push(`${request.method()} ${pathname}`);
    return route.abort();
  });
  return bridge;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const errors: string[] = [];
try {
  for (const locale of LOCALES) {
    const words = WORDS[locale];
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(`${locale}: ${error.message}`));
    const bridge = await mockBridge(page);

    // ── The landing has no minimum notice, at either width, in any language. ──
    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(landingUrl(locale));
      await appMounted(page);
      await page.locator('.bridge-story').waitFor();
      const landing = await page.evaluate(() => ({
        // `textContent` includes the collapsed API rows that `innerText` skips.
        text: document.body.textContent ?? '',
        notices: document.querySelectorAll('.bridge-minimum, [data-deposit-minimum]').length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        copyHeight: getComputedStyle(document.querySelector('.bridge-story')!).getPropertyValue(
          '--copy-height',
        ),
      }));
      assert.equal(landing.notices, 0, `${locale}: the landing has a minimum notice`);
      assert.doesNotMatch(
        landing.text,
        /\b10 FAIR\b|minimum deposit|depósito mínimo|dipòsit mínim/i,
        `${locale} ${viewport.width}: the landing names a minimum`,
      );
      assert(landing.overflow <= 0, `${locale} ${viewport.width}: the landing scrolls sideways`);
      // The story's text block is the height it had before the notice was added.
      assert.match(landing.copyHeight, /19rem|18rem/, `${locale}: --copy-height changed`);
    }

    // The collapsed deposit row links to the deposit page, and says nothing about a minimum.
    const link = page.locator('#deposit a[href*="bridge/deposit"]');
    assert.equal(await link.count(), 1, `${locale}: the deposit row has no link to the page`);
    assert.equal(await link.isVisible(), false, `${locale}: the link shows before the row opens`);
    await page.locator('details.bridge-endpoint:has(#deposit) > summary').click();
    await link.waitFor({ state: 'visible' });
    assert.doesNotMatch((await page.locator('#deposit').innerText()) ?? '', /\b10 FAIR\b/i);
    await link.click();
    await page.locator('#deposit-base-address').waitFor();
    assert.match(
      new URL(page.url()).pathname,
      new RegExp(`${prefix(locale)}/faircoin/bridge/deposit/$`),
    );

    // ── The deposit page. Nothing is requested on load. ──
    await page.goto(depositUrl(locale));
    await appMounted(page);
    await page.getByRole('heading', { level: 1, name: words.title }).waitFor();
    await page.waitForTimeout(500);
    assert.deepEqual(bridge.intents, [], `${locale}: an address was requested on load`);
    assert.equal(await page.locator('[data-deposit-minimum]').count(), 0);

    const submit = page.getByRole('button', { name: words.submit });
    await submit.click();
    await page.getByText(words.empty).waitFor();
    await page.locator('#deposit-base-address').fill('0x1234');
    await page.getByText(words.invalid).waitFor();
    // A mixed-case address with a wrong checksum is refused before it is sent.
    await page.locator('#deposit-base-address').fill(`${BASE_ADDRESS.slice(0, -1)}f`);
    await submit.click();
    await page.getByText(words.invalid).waitFor();
    assert.deepEqual(bridge.intents, [], `${locale}: an invalid address was sent`);

    // A refused and an unreachable bridge are said plainly and can be retried.
    await page.locator('#deposit-base-address').fill(BASE_ADDRESS);
    bridge.intent = (route) => json(route, 429, { error: 'rate_limited' });
    await submit.click();
    await page.getByText(words.rateLimited).waitFor();
    bridge.intent = (route) => route.abort();
    await submit.click();
    await page.getByText(words.network).waitFor();
    assert.deepEqual(
      bridge.unexpected,
      [],
      `${locale}: the page called something the test did not expect`,
    );

    // The bridge answers: the address, the minimum beside it, and the status.
    bridge.intent = (route) =>
      json(route, 201, {
        id: DEPOSIT_ID,
        baseAddress: BASE_ADDRESS.toLowerCase(),
        fairAddress: FAIR_ADDRESS,
        hdIndex: 7,
        status: 'AWAITING',
      });
    const before = bridge.intents.length;
    await submit.click();
    await page.locator('[data-deposit-address]').waitFor();
    assert.equal(bridge.intents.length, before + 1, `${locale}: one click, one request`);
    assert.deepEqual(bridge.intents.at(-1), { baseAddress: BASE_ADDRESS });
    assert.equal(await page.locator('[data-deposit-address]').innerText(), FAIR_ADDRESS);
    const minimum = page.locator('[data-deposit-minimum]');
    assert.match(await minimum.innerText(), new RegExp(words.minimum.replace('.', '\\.')));
    await page.locator('[data-deposit-status="AWAITING"]').waitFor();
    assert.equal(await page.locator('[data-deposit-status]').innerText(), words.awaiting);
    assert.equal(new URL(page.url()).searchParams.get('intent'), DEPOSIT_ID);

    // The minimum sits with the address: same card, directly below it.
    const [addressBox, minimumBox] = await Promise.all([
      page.locator('[data-deposit-address]').boundingBox(),
      minimum.boundingBox(),
    ]);
    assert(addressBox && minimumBox);
    assert(minimumBox.y >= addressBox.y, `${locale}: the minimum is above the address`);
    assert(minimumBox.y - addressBox.y < 120, `${locale}: the minimum is far from the address`);

    // A reload follows the same deposit; it does not ask for a second address.
    const requests = bridge.intents.length;
    bridge.status = {
      status: 'DETECTED',
      fairConfirmations: 2,
      amountSats: '1500000000',
      mintTx: null,
    };
    await page.reload();
    await appMounted(page);
    await page.locator('[data-deposit-address]').waitFor();
    await page.locator('[data-deposit-status="DETECTED"]').waitFor();
    assert.equal(await page.locator('[data-deposit-status]').innerText(), words.detected);
    assert.equal(bridge.intents.length, requests, `${locale}: a reload asked for a new address`);
    assert.match(await page.locator('[data-deposit-result]').innerText(), /15/);

    // Polling picks up the mint.
    bridge.status = {
      status: 'MINTED',
      fairConfirmations: 6,
      amountSats: '1500000000',
      mintTx: `0x${'ab'.repeat(32)}`,
    };
    await page.locator('[data-deposit-status="MINTED"]').waitFor({ timeout: 15_000 });
    assert.equal(await page.locator('[data-deposit-status]').innerText(), words.minted);
    assert.equal(await page.locator('a[href^="https://basescan.org/tx/0xab"]').count(), 1);

    // Narrow screens: nothing runs off the card.
    await page.setViewportSize({ width: 360, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert(overflow <= 0, `${locale}: the deposit page scrolls sideways at 360px`);

    // A saved link to a deposit the bridge does not know ends in a plain message.
    await page.goto(`${depositUrl(locale)}?intent=ffffffffffffffffffffffff`);
    await appMounted(page);
    await page.locator('[role="alert"]').waitFor();
    assert.equal(await page.locator('[data-deposit-address]').count(), 0);
    // A malformed ID is ignored: the form shows and nothing is asked of the bridge.
    const reads = bridge.statusReads.length;
    await page.goto(`${depositUrl(locale)}?intent=not-an-id`);
    await appMounted(page);
    await page.locator('#deposit-base-address').waitFor();
    assert.equal(bridge.statusReads.length, reads);

    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS: landing is free of the minimum; the deposit page shows it beside the address.',
  );
} finally {
  await browser.close();
  preview?.kill();
}
