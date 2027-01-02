/** FAIRCOIN_TEST_ORIGIN=http://localhost:5173 bun scripts/faircoin-buy.browser.test.ts */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const origin = process.env.FAIRCOIN_TEST_ORIGIN || 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const page = await browser.newPage();
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  for (const width of [360, 430, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/faircoin/buy/`);
    await page.locator('[data-faircoin-buy]').waitFor();
    await page.evaluate(() => document.fonts.ready);

    // The first screen: the title clears the header, and the address hint fits its field.
    const top = await page.evaluate(() => {
      const header = document.querySelector('header')?.getBoundingClientRect();
      const title = document.querySelector('#buy-title')?.getBoundingClientRect();
      const input = document.querySelector<HTMLInputElement>('#buy-address');
      if (!header || !title || !input) throw new Error('Missing buy header, title or address');
      const probe = document.createElement('span');
      const style = getComputedStyle(input);
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${style.font};letter-spacing:${style.letterSpacing}`;
      probe.textContent = input.placeholder;
      document.body.appendChild(probe);
      const hint = probe.getBoundingClientRect().width;
      probe.remove();
      return {
        gap: title.top - header.bottom,
        hint,
        room: input.clientWidth - Number.parseFloat(style.paddingLeft || '0'),
      };
    });
    assert(top.gap >= 0, `${width}: the header covers the title`);
    assert(top.hint <= top.room, `${width}: the address hint is clipped`);

    // Scrolled: the bar needs a surface, or content runs under its logo and icons.
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForFunction(
      () => document.querySelector('header')?.getAttribute('data-transparent') === 'false',
    );
    const surface = await page.evaluate(() => {
      const header = document.querySelector('header');
      if (!header) throw new Error('Missing header');
      const { backgroundColor, backdropFilter } = getComputedStyle(header);
      return { backgroundColor, backdropFilter };
    });
    assert.notEqual(surface.backgroundColor, 'rgba(0, 0, 0, 0)', `${width}: header is see-through`);
    assert.notEqual(surface.backdropFilter, 'none', `${width}: header does not blur content`);
  }
  assert.deepEqual(errors, []);
  console.log('PASS: buy header clears the title, hint fits and bar has a surface on scroll.');
} finally {
  await browser.close();
}
