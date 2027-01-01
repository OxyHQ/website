/** Run with WEBSITE_TEST_ORIGIN=http://127.0.0.1:5173 bun scripts/mention-motion.browser.test.ts */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { checkPhoneFrame } from './phone-frame.browser';
import { chapters, TOUR_LENGTH } from '../src/components/mention/tour';

const origin = process.env.WEBSITE_TEST_ORIGIN || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const page = await browser.newPage({ reducedMotion: 'no-preference' });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));

async function sample(progress: number) {
  return page.evaluate(
    async ({ fraction, p }) => {
      const scene = document.querySelector<HTMLElement>('[data-mention-scene]');
      if (!scene) throw new Error('Missing Mention scene');
      const area = scene.getBoundingClientRect();
      window.scrollTo({
        top: scrollY + area.top + (area.height - innerHeight) * fraction,
        behavior: 'instant',
      });
      // The gesture starts the action. Wait for its last visible cue, including
      // when the scroll stopped between the start of the action and its anchor.
      const cues: Array<[number, string]> = [
        [3.1, '.mention-reels .mention-reel:first-child > div'],
        [2.66, '.mention-exchange > div'],
        [2.2, '.mention-accepted'],
        [1.78, '.mention-translation .mention-focal [lang="en"]'],
        [1.35, '.mention-gemies-actions'],
        [1.01, '.mention-video-controls'],
        [0.905, '.mention-caption:first-child p'],
      ];
      const cue = p < 3.31 && cues.find(([start]) => p >= start)?.[1];
      const nextFrame = () => new Promise(requestAnimationFrame);
      for (let i = 0; i < 4; i++) await nextFrame();
      if (cue) {
        const marker = scene.querySelector(cue);
        if (!marker) throw new Error(`Missing action: ${cue}`);
        const deadline = performance.now() + 4500;
        while (Number(getComputedStyle(marker).opacity) < 0.999) {
          if (performance.now() > deadline) throw new Error(`Action did not finish: ${cue}`);
          await nextFrame();
        }
        await nextFrame();
      }
      const phone = document.querySelector<HTMLElement>('[data-mention-phone]');
      const posts = document.querySelector<HTMLElement>('[data-mention-posts]');
      if (!posts?.parentElement || !phone) throw new Error('Missing Mention phone or posts');
      const frame = phone.getBoundingClientRect();
      const first = posts.querySelector('article')?.getBoundingClientRect();
      if (!first) throw new Error('Missing Mention post');
      const controls = phone.querySelectorAll(
        '.mention-toolbar span, .mention-dock, .mention-write',
      );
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
    },
    { fraction: progress / TOUR_LENGTH, p: progress },
  );
}

async function checkSignature() {
  await sample(0.23);
  const handoff = await page.evaluate(() => {
    const hero = document.querySelector('.mention-hero-icon');
    const target = document.querySelector('.mention-toolbar .mention-symbol');
    if (!hero || !target) throw new Error('Missing Mention signature or toolbar mark');
    const a = hero.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    return {
      dx: a.left + a.width / 2 - b.left - b.width / 2,
      dy: a.top + a.height / 2 - b.top - b.height / 2,
      size: a.width - b.width,
      ink: Number(getComputedStyle(hero).opacity),
      target: Number(getComputedStyle(target).opacity),
    };
  });
  assert(Math.hypot(handoff.dx, handoff.dy) < 1, 'signature must land on the toolbar mark');
  assert(Math.abs(handoff.size) < 1);
  assert(handoff.ink > 0 && handoff.ink < 1 && handoff.target > 0.95);
  await sample(0.5);
  await sample(0);
  const restored = await page.locator('.mention-intro').evaluate((intro) =>
    Array.from(intro.children).every((node) => {
      const style = getComputedStyle(node.querySelector('.mention-hero-icon') ?? node);
      return style.visibility === 'visible' && style.opacity === '1';
    }),
  );
  assert(restored, 'reverse scroll must restore the signature and the tour button');
}

const phone = page.locator('[data-mention-phone]');

async function checkPanel(selector: string, expected?: RegExp) {
  const panel = phone.locator('.mention-display').locator(selector);
  const bounds = await panel.evaluate(async (el) => {
    // Manual selection updates the pressed state before Motion paints the panel.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const display = el.closest('.mention-display')?.getBoundingClientRect();
    if (!display) throw new Error('Missing phone display');
    const rect = el.getBoundingClientRect();
    // Sheets may be taller than the display. Check the visible intersection,
    // including parent opacity, rather than requiring matching panel edges.
    const width = Math.min(display.right, rect.right) - Math.max(display.left, rect.left);
    const height = Math.min(display.bottom, rect.bottom) - Math.max(display.top, rect.top);
    return {
      visible:
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        width > Math.min(display.width, rect.width) / 2 &&
        height > Math.min(display.height, rect.height) / 2,
      ratio: rect.width / rect.height,
    };
  });
  assert(bounds.visible, `${selector} should appear inside the phone`);
  if (expected) assert.match(await panel.innerText(), expected);
  return bounds;
}

async function checkWatch() {
  const video = await checkPanel('.mention-watch-video');
  assert(Math.abs(video.ratio - 16 / 9) < 0.03, 'Watch should display a 16:9 video');
  await checkPanel('.mention-watch-detail .mention-watch-title', /Above the valley/);
}

async function checkTranslation() {
  await checkPanel('.mention-translation .mention-focal p [lang="en"]', /little piece of sky/);
}

async function checkClips(progress: number, fullScreen: boolean) {
  const frame = await sample(progress);
  assert(!frame.overflow, 'Clips must not introduce horizontal scrolling');
  const reels = await phone.locator('.mention-reels').evaluate((el, expanded) => {
    const display = el.parentElement?.querySelector('.mention-display')?.getBoundingClientRect();
    if (!display) throw new Error('Missing sibling phone display');
    // The swipe replaces the first clip with the second before growing it.
    const clip = el.querySelectorAll('video.mention-footage')[expanded ? 1 : 0];
    if (!(clip instanceof HTMLVideoElement) || !clip.muted || !clip.poster) {
      throw new Error('Missing muted clip or fallback poster');
    }
    const box = el.getBoundingClientRect();
    const movie = clip.getBoundingClientRect();
    const target = expanded ? new DOMRect(0, 0, innerWidth, innerHeight) : display;
    const width =
      Math.min(movie.right, box.right, target.right) - Math.max(movie.left, box.left, target.left);
    const height =
      Math.min(movie.bottom, box.bottom, target.bottom) - Math.max(movie.top, box.top, target.top);
    return {
      visible: clip.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      coverage: (Math.max(0, width) * Math.max(0, height)) / (target.width * target.height),
      area: box.width * box.height,
    };
  }, fullScreen);
  assert(
    reels.visible && reels.coverage > 0.94,
    `Clips must cover the ${fullScreen ? 'viewport' : 'display'}`,
  );
  return reels.area;
}

async function checkPhoneTour() {
  const feed = await sample(0.52);
  await sample(0.98);
  const handoff = await phone.evaluate((device) => {
    const poster = device.querySelector('[data-mention-posts] article:last-child .mention-media');
    const video = device.querySelector('.mention-watch-video');
    if (!poster || !video) throw new Error('Missing Watch preview');
    const from = poster.getBoundingClientRect();
    const to = video.getBoundingClientRect();
    return Math.max(
      Math.abs(from.left - to.left),
      Math.abs(from.top - to.top),
      Math.abs(from.right - to.right),
      Math.abs(from.bottom - to.bottom),
    );
  });
  assert(handoff < 2, 'video must open from the final post without jumping');

  for (const { name, anchor } of chapters) {
    if (name === 'clips') continue;
    // Deliberately stop where the old implementation left the sheet half open.
    const frame = await sample(name === 'gemies' ? 1.39 : anchor);
    assert(!frame.overflow, `${name} must not widen the page`);
    switch (name) {
      case 'watch':
        await checkWatch();
        assert.equal(await phone.locator('.mention-watch-video video').count(), 1);
        break;
      case 'gemies':
        await checkPanel('.mention-gemies-sheet > p', /is called parallax\./);
        break;
      case 'translate':
        await checkTranslation();
        break;
      case 'collab': {
        await checkPanel('.mention-collab .mention-accepted', /Kai accepted your invitation/);
        const image = await phone.locator('.mention-trip-photo').boundingBox();
        const slot = await phone.locator('[data-thread-photo]').boundingBox();
        assert(image && slot && Math.hypot(image.x - slot.x, image.y - slot.y) < 1);
        await checkPanel('.mention-collab .mention-thread .mention-focal strong', /Sol and Kai/);
        break;
      }
      case 'beyond':
        await checkPanel('.mention-thread .mention-exchange', /@mia@mastodon\.example/);
        await checkPanel('.mention-thread .mention-exchange article:last-child p', /camera timer/);
        break;
    }
  }

  const compact = await checkClips(3.25, false);
  assert.equal(await phone.locator('.mention-reel-heading').count(), 1);
  const expanded = await checkClips(3.95, true);
  assert(expanded > compact * 1.5, 'Clips must expand beyond the phone');
  await sample(4);
  const finale = await page.locator('.mention-finale .oxy-title').boundingBox();
  const viewport = page.viewportSize();
  assert(
    finale && viewport && Math.abs(finale.y + finale.height / 2 - viewport.height / 2) < 100,
    'the closing headline should be centred on the expanded video',
  );
  const reversed = await checkClips(3.25, false);
  assert(Math.abs(reversed / compact - 1) < 0.01, 'reverse scroll must return Clips to the phone');

  const restored = await sample(0.52);
  assert(Math.abs(restored.centerX - feed.centerX) < 2, 'phone must return to the centre');
  assert(Math.abs(restored.centerY - feed.centerY) < 2);
  assert(Math.abs(restored.firstY - feed.firstY) < 2, 'tour must return to the original feed');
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
    await checkSignature();
    // The first action should play the signature and land on the first post
    // in the current page, before the feed starts scrolling.
    const explore = page.getByRole('button', { name: 'Scroll to explore', exact: true });
    const originalUrl = page.url();
    await explore.press('Enter');
    await page.waitForFunction(() => {
      const scene = document.querySelector('[data-mention-scene]');
      const stage = scene?.querySelector('.mention-stage');
      return scene && stage && Math.abs(scene.getBoundingClientRect().top + stage.clientHeight) < 2;
    });
    assert.equal(page.url(), originalUrl);
    assert(await phone.evaluate((el) => el === document.activeElement));
    assert.equal(await page.locator('.mention-sky').count(), 1);
    await checkPhoneFrame(phone);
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
    const end = await sample(0.99);
    const back = await sample(0.48);
    assert(Math.abs(start.firstX - settled.firstX) > 8, 'cards must converge on the feed');
    for (const frame of [settled, reading, back]) {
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
    await checkPhoneTour();
    const join = page.getByRole('link', { name: 'Join Mention', exact: true });
    assert.equal(await join.getAttribute('href'), 'https://mention.org/');
    await join.focus();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('[data-mention-scene][data-motion="false"] .mention-static-tour').waitFor();
    assert.equal(
      await page.locator('.mention-stage').evaluate((el) => getComputedStyle(el).position),
      'relative',
    );
    const style = await page
      .locator('[data-mention-posts]')
      .evaluate((el) => getComputedStyle(el).transform);
    assert.equal(style, 'none');
    assert(await page.getByRole('heading', { name: 'Mention', exact: true }).isVisible());
    assert.equal(
      await page
        .locator('.mention-hero-icon')
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
    );
    assert(await page.getByRole('link', { name: 'Open Mention', exact: true }).isVisible());
    const manual = page.locator('.mention-static-tour');
    assert.equal(await phone.locator('video').count(), 0, 'reduced motion should show stills');
    const watch = manual.locator('[data-chapter="watch"]');
    await page.getByRole('button', { name: 'Explore Mention', exact: true }).click();
    assert(await watch.evaluate((el) => el === document.activeElement));
    assert.equal(await watch.getAttribute('aria-pressed'), 'true');
    await checkWatch();
    const translate = manual.locator('[data-chapter="translate"]');
    await translate.click();
    assert.equal(await watch.getAttribute('aria-pressed'), 'false');
    assert.equal(await translate.getAttribute('aria-pressed'), 'true');
    await checkTranslation();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  // A direct link opens Watch without a second scroll event. The initial
  // measurement of the feed poster must not move the movie back over replies.
  await page.goto(`${origin}/mention/#watch`);
  await page.waitForFunction(() => {
    const screen = document.querySelector('.mention-display')?.getBoundingClientRect();
    const movie = document.querySelector('.mention-watch-video')?.getBoundingClientRect();
    if (!screen || !movie) return false;
    return (
      Math.abs(screen.width - movie.width) < 1 &&
      Math.abs(movie.top - screen.top - 0.07 * screen.height) < 1
    );
  });
  await checkWatch();

  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(`${origin}/mention/#watch`);
  const watch = page.locator('[data-chapter="watch"][aria-pressed="true"]');
  await watch.waitFor();
  await checkWatch();
  const intro = await page.locator('.mention-intro').boundingBox();
  const tour = await page.locator('.mention-static-tour').boundingBox();
  assert(
    intro && tour && intro.y + intro.height <= tour.y,
    'controls must clear the intro in landscape',
  );
  const translate = page.locator('[data-chapter="translate"]');
  await translate.click();
  assert.equal(await watch.count(), 0);
  assert.equal(await translate.getAttribute('aria-pressed'), 'true');
  await checkTranslation();
  assert.deepEqual(errors, []);
  console.log('Mention signature, feed, phone tour, reverse, links and reduced motion passed.');
} finally {
  await browser.close();
}
