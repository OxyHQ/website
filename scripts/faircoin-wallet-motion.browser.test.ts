/** Full-cycle regression: FAIRCOIN_TEST_ORIGIN=http://localhost:5173 bun scripts/faircoin-wallet-motion.browser.test.ts */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = process.env.FAIRCOIN_TEST_ORIGIN || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width < 1024 ? 844 : 1000 } });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.goto(`${origin}/faircoin/wallet/`);
    await page.locator('[data-wallet-landing]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));

    const pockets = page.locator('[data-wallet-scene="pockets"]');
    await pockets.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-wallet-scene="pockets"]')?.getAttribute('data-paused') ===
        'false',
    );
    await page.clock.runFor(7500);
    const completion = await pockets.evaluate((el) => {
      const opacity = (selector: string) => {
        const target = el.querySelector(selector);
        if (!target) throw new Error(`Missing ${selector}`);
        return getComputedStyle(target).opacity;
      };
      return {
        balance: opacity('[data-pocket-balance]'),
        background: opacity('[data-pocket-completion]'),
        portraits: [...el.querySelectorAll('[data-pocket-portrait]')].map((portrait) => {
          const rect = portrait.getBoundingClientRect();
          return {
            opacity: Number(getComputedStyle(portrait).opacity),
            w: rect.width,
            h: rect.height,
          };
        }),
      };
    });
    assert.equal(
      completion.balance,
      '0',
      `${width}: completion must replace the amount, not cover it`,
    );
    assert.equal(completion.background, '1', `${width}: completion needs its own dark scene`);
    assert.equal(completion.portraits.filter((portrait) => portrait.opacity > 0.9).length, 9);
    for (const portrait of completion.portraits) {
      assert(Math.abs(portrait.w - portrait.h) < 0.1, `${width}: portrait must stay circular`);
    }
    const cluster = pockets.locator('[data-pocket-portraits]');
    const expandedCluster = await cluster.boundingBox();
    assert(expandedCluster);
    await page.clock.runFor(2400);
    assert.equal(
      await pockets.locator('[data-pocket-balance]').evaluate((el) => getComputedStyle(el).opacity),
      '0',
      'Do not unwind a full arc underneath a visible 500 balance',
    );
    const contractingCluster = await cluster.boundingBox();
    assert(contractingCluster);
    assert(
      contractingCluster.width > 0 && contractingCluster.width < expandedCluster.width * 0.8,
      `${width}: outro must contract the whole cluster, not shrink portraits at fixed positions`,
    );
    assert(
      Math.abs(
        contractingCluster.x +
          contractingCluster.width / 2 -
          (expandedCluster.x + expandedCluster.width / 2),
      ) < 1 &&
        Math.abs(
          contractingCluster.y +
            contractingCluster.height / 2 -
            (expandedCluster.y + expandedCluster.height / 2),
        ) <
          expandedCluster.height * 0.03,
      `${width}: cluster outro must converge near its center`,
    );
    await page.clock.runFor(600);
    assert.equal(
      await pockets.locator('[data-pocket-balance]').evaluate((el) => getComputedStyle(el).opacity),
      '1',
    );
    assert.match(
      await pockets.locator('[data-pocket-balance]').innerText(),
      /⊜125/,
      'Next cycle starts with its initial amount',
    );

    const review = page.locator('[data-wallet-scene="review"]');
    await review.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-wallet-scene="review"]')?.getAttribute('data-paused') ===
        'false',
    );
    // Sample transitions and wraparound, not just the four held positions.
    let previousNotices: { opacity: number; y: number }[] | undefined;
    let foregroundSamples = 0;
    for (let frame = 0; frame < 132; frame++) {
      await page.clock.runFor(32);
      const sample = await review.evaluate((el) => {
        const scene = el.getBoundingClientRect();
        const notices = [...el.querySelectorAll('[data-payment-notice]')].map((node) => {
          const rect = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          return {
            opacity: Number(style.opacity),
            layer: Number(style.zIndex),
            top: (rect.top - scene.top) / scene.height,
            y: rect.top - scene.top,
          };
        });
        return {
          width: scene.width,
          notices,
          front: notices
            .filter((card) => card.top > 0.3 && card.top < 0.5)
            .sort((a, b) => b.layer - a.layer)[0],
        };
      });
      const { front, notices } = sample;
      if (front) {
        foregroundSamples++;
        assert(
          front.opacity > 0.99,
          `${width}: foreground notification at frame ${frame} must hide text behind it`,
        );
      }
      for (const [index, card] of notices.entries()) {
        const previous = previousNotices?.[index];
        if (previous && Math.abs(card.y - previous.y) > sample.width * 0.15) {
          assert(
            previous.opacity < 0.02 && card.opacity < 0.02,
            `${width}: notification ${index} visibly teleported at frame ${frame}`,
          );
        }
      }
      previousNotices = notices;
    }
    assert(
      foregroundSamples > 60,
      `${width}: foreground opacity check must observe the actual stack`,
    );

    const bridge = page.locator('[data-wallet-scene="bridge"]');
    await bridge.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-wallet-scene="bridge"]')?.getAttribute('data-paused') ===
        'false',
    );
    await page.clock.runFor(100);
    const endpoints = bridge.locator('[data-bridge-endpoints]');
    assert.deepEqual(await endpoints.locator('span').allTextContents(), ['FAIR', 'WFAIR']);
    const crossing = bridge.locator('[data-bridge-landscape]');
    const labels = await endpoints.boundingBox();
    const track = await crossing.boundingBox();
    assert(labels && track && track.height > 0 && track.width > 0);
    assert(labels.y + labels.height <= track.y, `${width}: labels must stay clear of the coin`);
    // The SVG receives the same progress as WebGL and remains measurable on
    // machines without a GPU. Read its pan in units of the scene width.
    const pan = () =>
      crossing.evaluate((stage) => {
        const relief = stage.querySelector('svg');
        if (!relief || !stage.querySelector('canvas')) throw new Error('Missing bridge artwork');
        const bounds = stage.getBoundingClientRect();
        return (relief.getBoundingClientRect().left - bounds.left) / bounds.width;
      });
    const start = await pan();
    assert(start < -0.15, `${width}: coin should start on the FAIR side`);
    await page.clock.runFor(1900);
    const outbound = await pan();
    assert(Math.abs(outbound) < 0.025, `${width}: coin should cross the centre`);
    await page.clock.runFor(2000);
    const far = await pan();
    assert(far > 0.15, `${width}: coin should reach WFAIR`);
    await page.clock.runFor(200);
    assert(Math.abs((await pan()) - far) < 0.01, `${width}: turn should ease before returning`);
    await page.clock.runFor(1800);
    assert(
      Math.abs((await pan()) - outbound) < 0.025,
      `${width}: coin should retrace the crossing`,
    );
    await page.clock.runFor(2100);
    assert(Math.abs((await pan()) - start) < 0.01, `${width}: round trip must loop at the origin`);

    // Check the moving portion of the cycle, away from the two slow turns.
    await page.clock.runFor(1100);
    const frameSnapshot = () =>
      crossing.evaluate((el) =>
        [...el.querySelectorAll('[style]')].map((node) => node.getAttribute('style')).join('|'),
      );
    await bridge.getByRole('button', { name: 'Pause bridge animation', exact: true }).click();
    await page.clock.runFor(32);
    const paused = await frameSnapshot();
    await page.clock.runFor(2000);
    assert.equal(await frameSnapshot(), paused, `${width}: Pause must preserve the current frame`);
    await bridge.getByRole('button', { name: 'Play bridge animation', exact: true }).click();
    assert.equal(await frameSnapshot(), paused, `${width}: Play must not rewind the scene`);
    await page.clock.runFor(160);
    assert.notEqual(await frameSnapshot(), paused, `${width}: Play must resume movement`);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForFunction(
      () =>
        document.querySelector('[data-wallet-scene="bridge"]')?.getAttribute('data-paused') ===
        'true',
    );
    // Flush the last scheduled paint after the visibility effect pauses its clock.
    await page.clock.runFor(32);
    const offscreen = await frameSnapshot();
    await page.clock.runFor(2500);
    assert.equal(await frameSnapshot(), offscreen, `${width}: hidden scene must stop its clock`);
    await bridge.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-wallet-scene="bridge"]')?.getAttribute('data-paused') ===
        'false',
    );
    assert.equal(
      await frameSnapshot(),
      offscreen,
      `${width}: re-entering must not reset the scene`,
    );
    await page.clock.runFor(160);
    assert.notEqual(await frameSnapshot(), offscreen, `${width}: re-entering must resume movement`);

    const send = page.locator('[data-wallet-scene="send"]');
    await send.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-wallet-scene="send"]')?.getAttribute('data-paused') ===
        'false',
    );
    await page.clock.runFor(11500);
    assert.equal(
      await send.locator('[data-send-complete]').evaluate((el) => getComputedStyle(el).opacity),
      '1',
      'Payment flow must reach its completion state',
    );
    await page.clock.runFor(8000);
    assert.match(
      await send.innerText(),
      /⊜0/,
      'Payment amount resets after its sheet is dismissed',
    );

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.runFor(100);
    const frozen = await send.innerHTML();
    const frozenBridge = await frameSnapshot();
    await page.clock.runFor(3000);
    assert.equal(await send.innerHTML(), frozen, 'Reduced motion must stop the whole timeline');
    assert.equal(await send.locator('button').count(), 0);
    assert.equal(await bridge.locator('button').count(), 0);
    assert.equal(await frameSnapshot(), frozenBridge, 'Reduced motion must keep the bridge still');
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    'PASS: complete wallet cycles at desktop/mobile; balance/portrait handoff, circular avatars, opaque notification transitions and hidden wraps, the FAIR/WFAIR round trip, pause/offscreen continuity and live reduced motion.',
  );
} finally {
  await browser.close();
}
