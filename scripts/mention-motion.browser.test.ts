/** Run with WEBSITE_TEST_ORIGIN=http://127.0.0.1:5173 bun scripts/mention-motion.browser.test.ts */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = process.env.WEBSITE_TEST_ORIGIN || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const page = await browser.newPage({ reducedMotion: 'no-preference' });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));

async function sample(progress: number) {
  return page.evaluate(async (amount) => {
    const scene = document.querySelector<HTMLElement>('[data-mention-scene]');
    if (!scene) throw new Error('Missing Mention scene');
    const area = scene.getBoundingClientRect();
    window.scrollTo({
      top: scrollY + area.top + (area.height - innerHeight) * amount,
      behavior: 'instant',
    });
    // Scroll progress, derived transforms and the final paint are separate frames.
    for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
    const phone = document.querySelector<HTMLElement>('[data-mention-phone]');
    const posts = document.querySelector<HTMLElement>('[data-mention-posts]');
    if (!posts?.parentElement || !phone) throw new Error('Missing Mention phone or posts');
    const frame = phone.getBoundingClientRect();
    const first = posts.querySelector('article')?.getBoundingClientRect();
    if (!first) throw new Error('Missing Mention post');
    const controls = phone.querySelectorAll('.mention-toolbar span, .mention-dock, .mention-write');
    return {
      centerX: frame.left + frame.width / 2,
      centerY: frame.top + frame.height / 2,
      firstX: first.left + first.width / 2,
      firstY: first.top,
      collapsed: phone.querySelector('.mention-tabbar')?.getAttribute('data-collapsed'),
      flatControls:
        controls.length === 5 &&
        Array.from(controls).every((control) =>
          [null, '::before', '::after'].every((layer) => {
            const style = getComputedStyle(control, layer);
            return style.boxShadow === 'none' && style.filter === 'none';
          }),
        ),
      clipped: getComputedStyle(posts.parentElement).overflowY === 'hidden',
      tabTop: document.querySelector('.mention-tabs')?.getBoundingClientRect().top,
      viewportTop: posts.parentElement.getBoundingClientRect().top,
      bottomGap:
        posts.parentElement.getBoundingClientRect().bottom - posts.getBoundingClientRect().bottom,
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  }, progress);
}

async function checkHomePreview() {
  const preview = page.locator('#feeds');
  const tabs = preview.getByRole('tab');
  const panel = preview.getByRole('tabpanel');
  const toggle = (name: string) => preview.getByRole('button', { name, exact: true }).click();
  assert.equal(await preview.locator('img').count(), 0);
  assert.deepEqual(await tabs.allTextContents(), ['For You', 'Following']);
  await toggle('Pin Discover');
  const discover = await panel.innerText();
  await toggle('Pin Trending');
  assert.deepEqual(await tabs.allTextContents(), ['For You', 'Following', 'Discover', 'Trending']);
  assert.notEqual(await panel.innerText(), discover);
  assert.equal(await panel.getByRole('article').count(), 2);
  assert(await preview.evaluate((element) => element.scrollWidth <= element.clientWidth));
  const selected = preview.getByRole('tab', { selected: true });
  await selected.press('ArrowRight');
  assert.equal(await selected.textContent(), 'For You');
  await selected.press('End');
  await selected.press('ArrowLeft');
  assert.equal(await panel.innerText(), discover);
  await toggle('Unpin Discover');
  assert.equal(await selected.textContent(), 'For You');
  await toggle('Pin Discover');
  assert.equal(await tabs.nth(2).textContent(), 'Discover');
  await toggle('Unpin Trending');
  assert.equal(await selected.textContent(), 'Discover');
  await toggle('Unpin Discover');
  await toggle('Unpin Following');
  assert.deepEqual(await tabs.allTextContents(), ['For You']);
}

async function checkBeyondMention() {
  const scene = page.locator('#beyond');
  const follow = scene.getByRole('button', { name: 'Follow Sky Club in the demo' });
  const replay = scene.getByRole('button', { name: 'Replay' });
  const article = scene.getByRole('article');
  const bounds = () => scene.evaluate((el) => [el.clientHeight, el.clientWidth, el.scrollWidth]);
  const before = await bounds();
  assert.equal(before[1], before[2]);
  assert.equal(await article.count(), 0);
  await follow.press('Enter');
  assert.equal(await follow.count(), 0);
  assert(await replay.evaluate((el) => el === document.activeElement));
  assert.match(await article.innerText(), /@sky@cloud\.example/);
  assert.equal(
    await article.locator('.mention-media').getAttribute('src'),
    await scene.locator('.mention-beyond-sky img').getAttribute('src'),
  );
  assert.equal(await scene.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  assert.deepEqual(await bounds(), before);
  await replay.press('Enter');
  assert(await follow.evaluate((el) => el === document.activeElement));
  assert.equal(await article.count(), 0);
  assert.deepEqual(await bounds(), before);
}

try {
  for (const [width, height] of [
    [1440, 1000],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${origin}/mention/`);
    await page.waitForFunction(() => {
      const scene = document.querySelector('[data-mention-scene]');
      return scene && scene.clientHeight > innerHeight * 2;
    });
    await page.evaluate(() => document.fonts.ready);
    const start = await sample(0);
    await sample(0.38);
    // Normalize the mockup back to the 390px mobile web reference.
    const geometry = await page.locator('.mention-display').evaluate((display) => {
      const screen = display.getBoundingClientRect();
      const measure = (selector: string) => {
        const rect = display.querySelector(selector)?.getBoundingClientRect();
        if (!rect) throw new Error(`Missing ${selector}`);
        return [rect.left - screen.left, rect.width].map((n) =>
          Math.round((n * 390) / screen.width),
        );
      };
      return {
        menu: measure('.mention-toolbar span'),
        prompt: measure('.mention-prompt'),
        avatar: measure('.mention-author'),
        media: measure('.mention-media'),
        actions: measure('.mention-post-actions'),
      };
    });
    assert.deepEqual(geometry, {
      menu: [12, 36],
      prompt: [12, 366],
      avatar: [12, 36],
      media: [64, 314],
      actions: [64, 314],
    });
    const settled = await sample(0.48);
    const reading = await sample(0.85);
    const end = await sample(1);
    const back = await sample(0.48);
    assert(Math.abs(start.firstX - settled.firstX) > 8, 'cards must converge on the feed');
    for (const frame of [settled, reading, end, back]) {
      assert(Math.abs(frame.centerX - width / 2) < 2);
      assert(Math.abs(frame.centerY - height / 2) < 2);
      assert(Math.abs(frame.firstX - frame.centerX) < 2);
      assert(!frame.overflow);
      assert(frame.flatControls, 'phone controls must not cast shadows or glow over the feed');
      assert(frame.clipped, 'only posts inside the feed viewport should be visible');
    }
    assert(
      reading.tabTop && Math.abs(reading.tabTop - reading.viewportTop) < 1,
      'tabs should stay pinned below the toolbar',
    );
    assert.equal(reading.collapsed, 'true');
    assert.equal(back.collapsed, 'false');
    assert(reading.firstY < settled.firstY - 50, 'feed must move inside the stationary device');
    assert(Math.abs(end.bottomGap) < 2, 'last post must land flush with the screen');
    assert(Math.abs(back.firstY - settled.firstY) < 2, 'reverse scroll must restore the feed');
    const join = page.getByRole('link', { name: 'Join Mention', exact: true });
    assert.equal(await join.getAttribute('href'), 'https://mention.org/');
    await join.focus();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => {
      const scene = document.querySelector('[data-mention-scene]');
      return scene && scene.clientHeight < 2 * innerHeight;
    });
    const style = await page
      .locator('[data-mention-posts]')
      .evaluate((el) => getComputedStyle(el).transform);
    assert.equal(style, 'none');
    assert(await page.getByRole('heading', { name: 'Mention', exact: true }).isVisible());
    assert(await page.getByRole('link', { name: 'Open Mention', exact: true }).isVisible());
    await checkHomePreview();
    await checkBeyondMention();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  assert.deepEqual(errors, []);
  console.log('Mention phone, feed travel, reverse, join link and motion preferences passed.');
} finally {
  await browser.close();
}
