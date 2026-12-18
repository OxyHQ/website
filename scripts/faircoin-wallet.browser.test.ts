/** FAIRCOIN_TEST_ORIGIN=http://localhost:5173 bun scripts/faircoin-wallet.browser.test.ts */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { checkPhoneFrame } from './phone-frame.browser';
const origin = process.env.FAIRCOIN_TEST_ORIGIN || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const page = await browser.newPage();
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.route('**/api/price', (route) =>
  route.fulfill({
    json: { price: 0.49, change24h: 0, source: 'wfair-base', updatedAt: '2026-10-23T00:00:00Z' },
  }),
);
await page.route('**/api/stats?network=mainnet', (route) =>
  route.fulfill({ json: { stats: { blockHeight: 206160, circulatingSupply: 7061600 } } }),
);
try {
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 1024 ? 844 : 1000 });
    await page.goto(`${origin}/faircoin/wallet/`);
    await page.locator('[data-wallet-landing]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const scope of [
      '[data-wallet-hero]',
      '[data-wallet-scene="send"]',
      '[data-wallet-scene="receive"]',
    ]) {
      await checkPhoneFrame(page.locator(scope).locator('.phone-frame'));
    }
    const geometry = await page.evaluate(() => {
      const box = (scope: Element, selector?: string) => {
        const element = selector ? scope.querySelector(selector) : scope;
        if (!element) throw new Error(`Missing wallet element: ${selector}`);
        const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
        return { left, top, right, bottom, width, height };
      };
      const hero = document.querySelector('[data-wallet-hero]');
      const header = document.querySelector('header');
      if (!hero || !header) throw new Error('Missing wallet hero or header');
      // Editorial spacing must never affect the nested demo paragraphs. A
      // change to their margins used to push dates into the following row.
      const activity = [...document.querySelectorAll('[data-wallet-scene="activity"] p')];
      const receive = [...document.querySelectorAll('[data-wallet-scene="receive"] p')];
      const contained = (line: Element, parent: Element) => {
        const a = box(line);
        const b = box(parent);
        return (
          a.left >= b.left - 1 &&
          a.top >= b.top - 1 &&
          a.bottom <= b.bottom + 1 &&
          a.right <= b.right + 1 &&
          line.scrollWidth <= line.clientWidth + 1
        );
      };
      const rowsFit =
        activity.length === 15 &&
        activity.every((line) => {
          const row = line.parentElement?.parentElement;
          const scene = line.closest('[data-wallet-scene]');
          return row && scene && contained(line, row) && contained(row, scene);
        });
      const phoneFits =
        receive.length >= 4 &&
        receive.every((line) => {
          const demo = line.parentElement?.parentElement;
          return demo && contained(line, demo);
        });
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        rowsFit,
        phoneFits,
        headerBottom: header.getBoundingClientRect().bottom,
        headerBackground: getComputedStyle(header).backgroundColor,
        title: box(hero, '#wallet-title'),
        logo: box(hero, 'svg[data-wallet-logo]'),
        coin: box(hero, '[data-wallet-coin]'),
        coinArt: box(hero, '[data-wallet-coin] :is(svg, canvas)'),
        phone: box(hero, '[data-faircoin-phone]'),
        signature: box(document.body, '[data-faircoin-signature]'),
        features: [...document.querySelectorAll('[data-wallet-feature]')].map((section) => ({
          name: section.getAttribute('data-wallet-feature'),
          bounds: box(section),
          title: box(section, 'h2'),
          body: box(section, 'p'),
          media: box(section, '[data-wallet-scene]'),
        })),
      };
    });
    type Bounds = typeof geometry.title;
    const fits = (label: string, bounds: Bounds) => {
      assert(bounds.width > 0 && bounds.height > 0, `${width}: empty ${label}`);
      assert(bounds.left >= -1 && bounds.right <= width + 1, `${width}: ${label} clipped`);
    };
    const separated = (a: Bounds, b: Bounds) =>
      a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left;
    assert(geometry.rowsFit, `${width}: activity rows must contain their notes and dates`);
    assert(geometry.phoneFits, `${width}: QR actions must stay inside the phone`);
    assert(!geometry.overflow, `${width}: horizontal overflow`);
    assert(
      geometry.title.top >= geometry.headerBottom + 24,
      `${width}: hero needs breathing room below the header`,
    );
    assert.equal(geometry.headerBackground, 'rgba(0, 0, 0, 0)');
    for (const key of ['title', 'logo', 'coin', 'coinArt', 'phone', 'signature'] as const) {
      fits(key, geometry[key]);
    }
    assert(geometry.logo.bottom <= geometry.title.top, `${width}: wallet logo overlaps title`);
    assert(separated(geometry.title, geometry.phone), `${width}: phone obscures title`);
    assert(separated(geometry.title, geometry.coin), `${width}: coin obscures title`);
    assert.equal(geometry.features.length, 5);
    for (const [index, { name, title, body, media, bounds }] of geometry.features.entries()) {
      fits(`${name} heading`, title);
      fits(`${name} copy`, body);
      fits(`${name} media`, media);
      assert(title.bottom <= body.top, `${width}: ${name} heading overlaps copy`);
      const beside =
        width >= 1024 && index === 0 && Math.max(title.right, body.right) <= media.left;
      assert(body.bottom <= media.top || beside, `${width}: ${name} copy must precede media`);
      for (const previous of geometry.features.slice(0, index)) {
        assert(separated(bounds, previous.bounds), `${width}: ${name} overlaps ${previous.name}`);
      }
    }
    const download = page.locator('[data-wallet-hero]').getByRole('link', {
      name: 'Download FAIRWallet',
      exact: true,
    });
    assert(await download.isVisible());
    assert.equal(
      await download.getAttribute('href'),
      'https://github.com/FairCoinOfficial/FAIRWallet/releases/latest',
    );
    const contrast = await download.evaluate((el) => {
      const { color, backgroundColor } = getComputedStyle(el);
      return { color, backgroundColor };
    });
    assert.notEqual(
      contrast.color,
      contrast.backgroundColor,
      'Download label must contrast with its surface',
    );
    const faq = page.getByRole('button', {
      name: 'How do I send FairCoin with FAIRWallet?',
      exact: true,
    });
    await faq.scrollIntoViewIfNeeded();
    await faq.click();
    assert.equal(await faq.getAttribute('aria-expanded'), 'true');
    await page.getByText('Open your wallet and choose Send.', { exact: false }).waitFor();
    await faq.press('Enter');
    assert.equal(await faq.getAttribute('aria-expanded'), 'false');
    const link = page.getByRole('link', { name: /^Explore FairCoin/ });
    assert.equal(await link.count(), 1);
    assert.equal(await link.getAttribute('href'), '/faircoin/');
    assert.equal(await page.locator('footer').count(), 1);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const media = page.locator('[data-wallet-scene="send"]');
  await media.scrollIntoViewIfNeeded();
  const styleSnapshot = () =>
    media.evaluate((el) =>
      [...el.querySelectorAll<HTMLElement>('[style]')]
        .map((node) => node.style.transform)
        .join('|'),
    );
  await page.getByRole('button', { name: 'Pause send animation' }).click();
  await page.waitForTimeout(100);
  const stopped = await styleSnapshot();
  await page.waitForTimeout(350);
  assert.equal(await styleSnapshot(), stopped, 'Pause must freeze media');
  await page.getByRole('button', { name: 'Play send animation' }).click();
  await page.waitForFunction(
    (before) =>
      [...document.querySelectorAll<HTMLElement>('[data-wallet-scene="send"] [style]')]
        .map((node) => node.style.transform)
        .join('|') !== before,
    stopped,
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(150);
  assert.equal(await media.locator('button').count(), 0, 'Reduced motion disables autoplay');
  const reduced = await styleSnapshot();
  await page.waitForTimeout(350);
  assert.equal(await styleSnapshot(), reduced, 'Reduced motion must remain static');
  assert.equal(
    await page.locator('#wallet-download').getByText('$0.49', { exact: true }).count(),
    1,
  );
  assert.equal(
    await page.locator('#wallet-download').getByText('0.00% · 24h', { exact: true }).count(),
    1,
  );
  await page.unroute('**/api/price');
  await page.route('**/api/price', (route) => route.fulfill({ json: { price: null } }));
  await page.goto(`${origin}/faircoin/wallet/`);
  await page.locator('#wallet-download').getByText('Unavailable', { exact: true }).waitFor();
  assert(
    !/\$0\.00|NaN/.test(await page.locator('#wallet-download').innerText()),
    'Unavailable price must not become zero',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS: wallet hero, coin, signature and feature layouts at 6 widths, transparent chrome, FAQ keyboard controls, links, pause/resume, reduced motion and price states.',
  );
} finally {
  await browser.close();
}
