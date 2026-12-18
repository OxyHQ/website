/** Run against the local website: FAIRCOIN_TEST_ORIGIN=http://localhost:5173 bun scripts/faircoin-motion.browser.test.ts */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { checkPhoneFrame } from './phone-frame.browser';

const origin = process.env.FAIRCOIN_TEST_ORIGIN || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));
const phone = page.locator('[data-hero-device] [data-faircoin-phone]');
const sculpture = page.locator('#possibilities .circulation-stage');

async function jump(to: string | number) {
  await page.evaluate(async (target) => {
    if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'instant' });
    else document.querySelector(target)?.scrollIntoView({ behavior: 'instant' });
    // Let both the browser and the scroll-linked transforms update.
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    );
  }, to);
}

async function nativeScroll() {
  await page.mouse.move(100, 300);
  await page.mouse.wheel(0, 150);
  await page.waitForFunction(() => scrollY > 0);
  await page.waitForTimeout(400);
  assert(
    Math.abs((await page.evaluate(() => scrollY)) - 150) < 2,
    'the wheel must not snap to a chapter',
  );
  await jump(0);
}

async function checkIntro(width: number) {
  await page.getByRole('dialog', { name: 'Welcome to FairCoin' }).waitFor();
  await page.waitForFunction(() => {
    const phone = document.querySelector('[data-intro-phone]');
    return phone && getComputedStyle(phone).opacity === '1';
  });
  const morph = await page.evaluate(
    () =>
      new Promise<{ width: number; layoutWidth: number; screenOpacity: number }[]>((resolve) => {
        const frames: { width: number; layoutWidth: number; screenOpacity: number }[] = [];
        const start = performance.now();
        const sample = (time: number) => {
          const phone = document.querySelector<HTMLElement>('[data-intro-phone]');
          const screen = document.querySelector<HTMLElement>('[data-intro-screen]');
          if (!phone || !screen) return resolve(frames);
          frames.push({
            width: phone.getBoundingClientRect().width,
            layoutWidth: screen.clientWidth,
            screenOpacity: +getComputedStyle(screen).opacity,
          });
          if (time - start >= 1800) return resolve(frames);
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }),
  );
  assert(
    morph[morph.length - 1].width > morph[0].width * 3,
    'the silhouette must expand into the hero',
  );
  assert(
    morph.every((frame) => frame.layoutWidth === morph[0].layoutWidth),
    'wallet layout must stay fixed while the silhouette scales',
  );
  assert.equal(
    morph[0].screenOpacity,
    1,
    'the last intro icon must show the wallet before it expands',
  );
  await page.waitForFunction(() => {
    const bg = document.querySelector('[data-intro-backdrop]');
    return bg && +getComputedStyle(bg).opacity < 0.8;
  });
  const distance = await page.evaluate(() => {
    const from = document.querySelector('[data-intro-phone]')?.getBoundingClientRect();
    const to = document
      .querySelector('[data-hero-device] [data-faircoin-phone]')
      ?.getBoundingClientRect();
    if (!from || !to) throw new Error('Missing intro morph destination');
    return Math.max(
      ...(['x', 'y', 'width', 'height'] as const).map((key) => Math.abs(from[key] - to[key])),
    );
  });
  assert(distance < 2, `intro must land on the actual phone at ${width}px`);
  // Sample the actual handoff, not just its endpoint: the hero used to become
  // visible under the fading overlay, then disappear and animate in again.
  const handoff = await page.evaluate(
    () =>
      new Promise<
        {
          opacity: number;
          y: number;
          intro: boolean;
        }[]
      >((resolve, reject) => {
        const frames: { opacity: number; y: number; intro: boolean }[] = [];
        const started = performance.now();
        let removedAt: number | undefined;
        const sample = (time: number) => {
          const copy = document.querySelector('[data-hero-copy]');
          if (!copy) return reject(new Error('Missing hero copy during intro handoff'));
          const intro = !!document.querySelector('[data-intro-backdrop]');
          frames.push({
            opacity: +getComputedStyle(copy).opacity,
            y: copy.getBoundingClientRect().y,
            intro,
          });
          if (!intro) removedAt ??= time;
          if (removedAt !== undefined && time - removedAt > 650) return resolve(frames);
          if (time - started > 3000) return reject(new Error('Intro did not complete'));
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }),
  );
  assert(handoff.some((frame) => frame.intro) && handoff.some((frame) => !frame.intro));
  assert(
    handoff.every((frame) => frame.opacity === 1),
    `hero must not blink at ${width}px`,
  );
  assert(
    handoff.every((frame) => Math.abs(frame.y - handoff[0].y) < 1),
    `hero must not jump at ${width}px`,
  );
  await page.getByRole('dialog', { name: 'Welcome to FairCoin' }).waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.body.style.overflow), '');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function checkWallet(width: number, height: number) {
  await checkPhoneFrame(phone);
  const initial = await phone.boundingBox();
  assert(initial && Math.abs(initial.x + initial.width / 2 - width / 2) < 3, 'centred hero phone');
  assert.equal(await page.locator('main [data-faircoin-phone]').count(), 1);
  await nativeScroll();
  const backdrop = page.locator('.currency-aura');
  const start = await backdrop.boundingBox();
  await jump(height / 2);
  const arc = await backdrop.boundingBox();
  assert(start && arc && arc.width === start.width && arc.height < start.height);
  assert(
    await backdrop.evaluate((node) => getComputedStyle(node).clipPath.startsWith('ellipse(')),
    'only the bottom curve should recede behind the phone',
  );
  await jump(0);
  assert.deepEqual(
    await backdrop.boundingBox(),
    start,
    'scrolling back restores the opening colour',
  );
  await jump(height);
  if (width >= 1024) {
    const wallet = await phone.boundingBox();
    assert(
      wallet &&
        wallet.width < initial.width &&
        Math.abs(wallet.x + wallet.width / 2 - width / 2) < 2,
      'the phone stays centred while the wallet controls enter',
    );
  }

  const controls = page.locator('#wallet button[aria-expanded]');
  assert.equal(await controls.count(), 3);
  for (const screen of ['send', 'security', 'pockets']) {
    const button = page.locator(`#${screen}[aria-expanded], #${screen} button[aria-expanded]`);
    await button.click();
    await page.locator(`[data-hero-device] [data-faircoin-phone="${screen}"]`).waitFor();
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    assert.equal(await controls.and(page.locator('[aria-expanded="true"]')).count(), 1);
    const panel = await button.getAttribute('aria-controls');
    assert(panel, 'each control references its description');
    await page.waitForFunction((id) => {
      const content = document.getElementById(id);
      return content?.textContent?.trim() && content.getBoundingClientRect().height > 0;
    }, panel);
  }
  if (width < 1024) {
    await jump(Math.round(1.18 * height));
    const device = await phone.boundingBox();
    const title = await page.locator('#wallet h2').boundingBox();
    assert(
      device && title && device.y + device.height < title.y,
      'an expanded wallet panel must not pin the phone over the heading',
    );
  }
  await jump(0);
  const restored = await phone.boundingBox();
  assert(
    restored &&
      Math.abs(restored.x - initial.x) < 2 &&
      Math.abs(restored.width - initial.width) < 2,
    'scrolling back restores the hero phone',
  );
}

async function checkWalletLinks() {
  await page.goto(`${origin}/faircoin/#pockets`);
  await page.reload();
  for (const screen of ['pockets', 'send', 'security']) {
    if (screen !== 'pockets') {
      await page.evaluate((id) => {
        window.location.hash = id;
      }, screen);
    }
    const button = page.locator(`#wallet #${screen}[aria-expanded="true"]`);
    await button.waitFor();
    await page.locator(`[data-hero-device] [data-faircoin-phone="${screen}"]`).waitFor();
    await page.locator(`#${screen}-detail:not([inert])`).waitFor();
    assert.equal(await page.locator('#wallet [aria-expanded="true"]').count(), 1);
    await button.click();
    await page.locator(`#${screen}-detail[inert]`).waitFor();
  }
}

async function checkCoin(noWebGL: boolean) {
  await jump('#possibilities');
  const canvas = sculpture.locator('canvas');
  await canvas.waitFor();
  if (noWebGL) {
    await canvas.and(page.locator('[data-no-webgl]')).waitFor();
    assert(
      await sculpture.locator('svg').first().isVisible(),
      'the coin sequence is visible without WebGL',
    );
  } else if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
    await canvas.and(page.locator('[data-ready]')).waitFor();
    assert.equal(await sculpture.locator('svg:visible').count(), 0);
  }
  const before = await sculpture.boundingBox();
  assert(before);
  await page.mouse.wheel(0, 160);
  await page.waitForTimeout(350);
  const after = await sculpture.boundingBox();
  assert(
    after && Math.abs(after.x - before.x) < 1 && Math.abs(after.y - before.y) < 1,
    'the camera stays pinned while the coins move',
  );
  const relief = sculpture.locator(':scope > div > svg');
  assert.equal(await relief.locator(':scope > g').count(), 9);
  assert.equal(await page.locator('#possibilities img').count(), 0);
  const ribbon = relief.locator(':scope > path');
  const initial = await ribbon.getAttribute('transform');
  const passage = await page.locator('.circulation-passage').evaluate((node) => ({
    start: node.getBoundingClientRect().top + scrollY - innerHeight,
    length: node.clientHeight,
  }));
  assert(passage.length > 0);
  const through = async (t: number) => {
    await jump(passage.start + t * passage.length);
    const frame = await sculpture.boundingBox();
    assert(frame && Math.abs(frame.y) < 2, 'the same stage stays pinned through the slot');
    return ribbon.getAttribute('transform');
  };
  const revealed = await through(0.67);
  const aligned = await through(1.45);
  if (noWebGL) {
    assert.notEqual(revealed, initial);
    assert.notEqual(aligned, revealed);
    assert.equal(await through(0.67), revealed, 'the loop retraces its path on reverse scroll');
    await jump('#possibilities');
    assert.equal(await ribbon.getAttribute('transform'), initial);
    await jump(0);
    assert.equal(
      await through(1.45),
      aligned,
      'a single scroll from the hero must place the loop clear of the invitation',
    );
  } else {
    assert.equal(await canvas.count(), 1);
  }
  await jump('#get-started');
  const tiles = page.locator('#get-started li > a');
  assert.equal(await tiles.count(), 4);
  for (const tile of await tiles.all()) {
    const rect = await tile.boundingBox();
    assert(rect && Math.abs(rect.width - rect.height) < 2, 'stats use equal square tiles');
  }
  assert((await tiles.last().getAttribute('href'))?.endsWith('/wallet/'));
  assert.equal(await page.locator('[data-faircoin-hero] canvas, [data-fan-card]').count(), 0);
}

try {
  for (const [width, height] of [
    [1440, 1000],
    [390, 844],
  ]) {
    const noWebGL = width === 390;
    if (noWebGL) {
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
          apply(getContext, canvas, args) {
            if (args[0] === 'webgl2' && canvas.closest('.circulation-stage')) {
              canvas.dataset.noWebgl = '';
              return null;
            }
            return Reflect.apply(getContext, canvas, args);
          },
        });
      });
    }
    await page.setViewportSize({ width, height });
    await page.goto(`${origin}/faircoin/`);
    await checkIntro(width);
    await checkWallet(width, height);
    await checkCoin(noWebGL);
    await checkWalletLinks();
    await jump(0);
  }

  await page.goto(`${origin}/es/faircoin/#participation`);
  await page.reload();
  await page.waitForFunction(() => {
    const section = document.getElementById('participation');
    return (
      section &&
      Math.abs(section.getBoundingClientRect().top) < 2 &&
      (section.querySelector('h2')?.getBoundingClientRect().top ?? Infinity) < innerHeight
    );
  });
  assert.equal(await page.locator('#participation a').count(), 2);
  assert.equal(await page.locator('#participation img').count(), 0);
  assert.equal(await page.locator('#get-started svg[width="NaN"]').count(), 0);

  await page.goto(`${origin}/faircoin/#get-started`);
  await page.reload();
  await page.waitForFunction(() => {
    const stats = document.getElementById('get-started');
    return stats && Math.abs(stats.getBoundingClientRect().top) < 2;
  });
  await page.goto(`${origin}/faircoin/`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.locator('h1').waitFor();
  assert.equal(await page.getByRole('dialog', { name: 'Welcome to FairCoin' }).count(), 0);
  assert.equal(await sculpture.locator('canvas').count(), 0);
  assert(await sculpture.locator('svg').first().isVisible());
  assert.equal(await page.locator('.circulation-passage').isVisible(), false);
  assert(await page.locator('#participation .currency-still-orbit').isVisible());
  await nativeScroll();
  assert.deepEqual(errors, []);
  console.log(
    'FairCoin intro, wallet, native scroll, coin transfer, stats tiles, SVG fallback and reduced motion passed.',
  );
} finally {
  await browser.close();
}
