/**
 * Every wallet in the /unwrap picker works in the production build.
 *
 * `vite preview` serves `dist/`, so this is the bundle that ships, not the dev
 * server's. Choosing Coinbase Wallet must load its SDK and open Coinbase's
 * popup (the original bug was a stub chunk in its place, failing with "Cannot
 * destructure property 'createCoinbaseWalletSDK'"), and the browser-wallet
 * option must connect through a synthetic EIP-1193 provider. Nothing is signed
 * and no real wallet or network is involved: Coinbase's host is answered with
 * an empty page and the RPC is refused.
 */
import { strict as assert } from 'node:assert';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { appMounted } from './browser-handoff';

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

// fairco.in serves the page at /unwrap/, oxy.so under /faircoin/.
const unwrapPath = process.env.FAIRCOIN_TEST_PATH || '/faircoin/unwrap/';

const SYNTHETIC_ADDRESS = '0x000000000000000000000000000000000000dEaD';
const SYNTHETIC_WALLET = `
  const address = ${JSON.stringify(SYNTHETIC_ADDRESS)};
  window.ethereum = {
    isMetaMask: true,
    request: async ({ method }) => {
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [address];
      if (method === 'eth_chainId') return '0x2105';
      if (method === 'wallet_switchEthereumChain') return null;
      throw Object.assign(new Error('Unsupported in the test wallet: ' + method), { code: 4200 });
    },
    on() {},
    removeListener() {},
  };
`;

/** Coinbase's own hosts only: the apex or a subdomain, never a lookalike such as `evilcoinbase.com`. */
const isCoinbaseHost = (hostname: string) =>
  hostname === 'coinbase.com' || hostname.endsWith('.coinbase.com');

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});

async function openPicker(
  context: BrowserContext,
  problems: string[],
  coinbaseContacts: string[],
): Promise<Page> {
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (isCoinbaseHost(url.hostname)) {
      coinbaseContacts.push(url.href);
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<title>Coinbase</title>',
      });
    }
    if (url.origin !== origin) return route.abort();
    return route.continue();
  });
  await page.goto(`${origin}${unwrapPath}`, { waitUntil: 'domcontentloaded' });
  await appMounted(page);
  await page.getByText('Choose a wallet to continue').waitFor();
  await page.waitForLoadState('networkidle');
  return page;
}

const bugSignature =
  /createCoinbaseWalletSDK|Could not resolve|destructure|dependency ".*" not found/i;

try {
  // Coinbase Wallet, with no browser wallet installed.
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const problems: string[] = [];
    const contacts: string[] = [];
    const page = await openPicker(context, problems, contacts);
    const popup = context.waitForEvent('page', { timeout: 20_000 }).catch(async () => {
      const alert = await page.getByRole('alert').allInnerTexts();
      throw new Error(
        `Choosing Coinbase Wallet opened no popup. Page said: ${JSON.stringify(alert)}; console: ${JSON.stringify(problems)}`,
      );
    });
    await page.getByRole('button', { name: /Coinbase Wallet/ }).click();
    const opened = await popup;
    await opened.waitForLoadState('domcontentloaded');
    await Bun.sleep(1500);
    assert(
      contacts.length > 0 || isCoinbaseHost(new URL(opened.url()).hostname),
      'Coinbase was never contacted',
    );
    assert.equal(
      await page.getByRole('alert').filter({ hasText: bugSignature }).count(),
      0,
      'Choosing Coinbase Wallet must not show a load error',
    );
    assert.deepEqual(
      problems.filter((problem) => bugSignature.test(problem)),
      [],
      'No SDK load error may reach the console',
    );
    await context.close();
  }

  // The browser-wallet option, with a synthetic injected provider.
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(SYNTHETIC_WALLET);
    const problems: string[] = [];
    const page = await openPicker(context, problems, []);
    await page.getByRole('button', { name: /MetaMask|Browser wallet/ }).click();
    await page.getByText('Choose a wallet to continue').waitFor({ state: 'detached' });
    assert(await page.getByLabel('Copy address').isVisible(), 'The connected wallet must be shown');
    assert.deepEqual(
      problems.filter((problem) => bugSignature.test(problem)),
      [],
    );
    await context.close();
  }
  console.log('faircoin-unwrap-wallet: Coinbase Wallet and the browser wallet both connect');
} finally {
  await browser.close();
  preview?.kill();
}
