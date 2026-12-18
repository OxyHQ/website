import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { buildSeedScopeVars, getPresetVars } from '@oxy.so/bloom/design-tokens';
import { BRAND_SURFACES } from '../src/theme/brands';
import { fontFamilies } from '@oxy.so/bloom/fonts';
import terms from '../content/legal/terms.cms.json';
import { newsroomThemeFor } from '../src/lib/newsroom-theme';
import type { NewsroomPost } from '../src/data/newsroom';
import { checkPhoneFrame } from './phone-frame.browser';

const ROOT = join(import.meta.dir, '..');
const TOKENS = ['--background', '--card', '--primary', '--secondary', '--tertiary'] as const;

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function normalizeColor(value: string): string {
  const normalized = value.trim().toLowerCase();
  const shortHex = normalized.match(/^#([0-9a-f]{3})$/);
  if (shortHex?.[1]) {
    return [...shortHex[1]].map((digit) => Number.parseInt(`${digit}${digit}`, 16)).join(',');
  }
  const hex = normalized.match(/^#([0-9a-f]{6})$/);
  if (hex?.[1]) {
    return [0, 2, 4]
      .map((offset) => Number.parseInt(hex[1]!.slice(offset, offset + 2), 16))
      .join(',');
  }
  // Vite may minify the generated value to hex, while browsers may serialize
  // modern `rgb(1 2 3)` syntax as legacy `rgb(1, 2, 3)`.
  return [...normalized.matchAll(/[\d.]+/g)].map((match) => match[0]).join(',');
}

/** The app directory and type scale must work with and without JavaScript. */
async function checkHomeTypography(page: Page) {
  const apps = page.locator('#home-apps');
  for (const path of ['apps', 'mention', 'homiio', 'inbox', 'faircoin']) {
    invariant(
      (await apps.locator(`a[href="/${path}/"]`).count()) === 1,
      `Missing app link: ${path}`,
    );
  }
  invariant(
    (await apps.locator('.home-apps-review').count()) === 0,
    'Published local app selector',
  );
  for (const [selector, role] of [
    ['.oxy-landing h1', 'display'],
    ['#home-apps h2', 'title'],
    ['#home-apps li h3', 'heading'],
    ['#home-apps li p', 'body'],
  ] as const) {
    const matches = await page
      .locator(selector)
      .first()
      .evaluate((element, name) => {
        const style = getComputedStyle(element);
        const ratio = Number.parseFloat(style.getPropertyValue(`--leading-${name}`));
        return (
          Math.abs(
            Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize) - ratio,
          ) < 0.01
        );
      }, role);
    invariant(matches, `${selector} no longer follows the ${role} line height`);
  }
}

async function checkHomeFooter(page: Page) {
  const viewport = page.viewportSize();
  invariant(viewport, 'Missing browser viewport');
  try {
    for (const [width, columns] of [
      [320, 2],
      [580, 3],
      [768, 4],
      [1094, 5],
      [1440, 7],
    ] as const) {
      await page.setViewportSize({ ...viewport, width });
      const layout = await page.locator('footer').evaluate((footer) => {
        const groups = [...footer.querySelectorAll('.footer-group')];
        const logo = footer.querySelector('a[href="/"]')?.getBoundingClientRect();
        const legal = footer.querySelector('a[href="/sitemap.xml"]')?.getBoundingClientRect();
        const bounds = groups.map((group) => group.getBoundingClientRect());
        return {
          columns: new Set(bounds.map((rect) => Math.round(rect.left))).size,
          intact: groups.every((group) => group.getClientRects().length === 1),
          fits: footer.scrollWidth <= footer.clientWidth + 1,
          ordered:
            logo &&
            legal &&
            bounds.every((rect) => rect.bottom <= logo.top) &&
            logo.bottom <= legal.top,
        };
      });
      invariant(layout.columns === columns, `Expected ${columns} footer columns at ${width}px`);
      invariant(layout.intact, `Footer group split between columns at ${width}px`);
      invariant(layout.fits, `Footer overflows at ${width}px`);
      invariant(layout.ordered, `Expected navigation, then logo, then legal links at ${width}px`);
    }
  } finally {
    await page.setViewportSize(viewport);
  }
}

async function checkHeaderMenus(page: Page) {
  const viewport = page.viewportSize();
  invariant(viewport, 'Missing browser viewport');
  try {
    for (const width of [1094, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const nav = page.locator('#root header nav');
      for (const name of ['About', 'Platform', 'AI', 'Resources']) {
        const trigger = nav.getByRole('button', { name, exact: true });
        await trigger.press('ArrowDown');
        const id = await trigger.getAttribute('aria-controls');
        const panel = page.locator(`[id="${id}"]`);
        await panel.waitFor({ state: 'visible' });
        const layout = await panel.evaluate((element) => {
          const columns = [...element.querySelectorAll(':scope > div > div')];
          const firstRows = columns
            .filter((column) => column.querySelector(':scope > p'))
            .map((column) => column.querySelector('a')?.getBoundingClientRect().top);
          const links = [...element.querySelectorAll('a')];
          return {
            aligned: firstRows.every((top) => top === firstRows[0]),
            intact: links.every((link) => link.getClientRects().length === 1),
            fits: element.scrollWidth <= element.clientWidth + 1,
            paths: links.map((link) => link.pathname),
          };
        });
        invariant(layout.aligned, `${name} first rows are misaligned at ${width}px`);
        invariant(layout.intact && layout.fits, `${name} menu overflow at ${width}px`);
        if (name === 'Resources') {
          for (const path of ['/one/', '/pricing/', '/store/']) {
            invariant(layout.paths.includes(path), `Resources menu missing ${path}`);
          }
        }
        await page.keyboard.press('Escape');
      }
    }
  } finally {
    await page.setViewportSize(viewport);
  }
}

async function checkHomiioSafeArea(page: Page) {
  const apps = page.locator('#home-apps');
  await apps.getByRole('button', { name: 'Homiio', exact: true }).click();
  const view = apps.locator('[data-screen="homiio"][data-place="active"]');
  await view.waitFor();
  const layout = await view.evaluate(async (screen) => {
    const image = screen.querySelector<HTMLImageElement>('.homiio-city');
    const display = screen.closest('.phone-screen');
    if (!image || !display) throw new Error('Missing Homiio photo or phone display');
    await image.decode();
    await Promise.all(screen.getAnimations().map((animation) => animation.finished));
    const bounds = (selector: string) => {
      const element = display.querySelector(selector);
      if (!element) throw new Error(`Missing phone element ${selector}`);
      return element.getBoundingClientRect();
    };
    return {
      photoTop: image.getBoundingClientRect().top - display.getBoundingClientRect().top,
      safeGap: bounds('.homiio-menu').top - bounds('.phone-status').bottom,
      resultsGap: bounds('.homiio-results').top - bounds('.homiio-query').bottom,
    };
  });
  invariant(Math.abs(layout.photoTop) < 1, 'Homiio photo must extend behind the camera');
  invariant(layout.safeGap >= 0, 'Homiio controls overlap the status bar');
  invariant(layout.resultsGap >= -1, 'Homiio listings overlap the search form');
}

/** Hold the entry rather than aborting it. An aborted module must restore the readable page. */
async function checkOpening(page: Page, url: string) {
  const entry = /\/assets\/[^/]+\/main-[^/]+\.js$/;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(entry, async (request) => {
    await gate;
    await request.continue();
  });
  try {
    await page.goto(url, { waitUntil: 'commit' });
    const opening = page.locator('[data-site-opening]');
    await opening.waitFor();
    await page.waitForFunction(() =>
      [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every(
        (link) => link.sheet,
      ),
    );
    const fallback = page.locator('[data-site-fallback]');
    await fallback.locator('h1').first().waitFor({ state: 'attached' });
    invariant((await fallback.locator('h1').count()) === 1, `${url} lost its HTML heading`);
    invariant(!(await fallback.isVisible()), `${url} flashed its static layout`);
    const prepaint = await opening.evaluate((el) => ({
      background: getComputedStyle(el).backgroundColor,
      height: el.getBoundingClientRect().height,
      viewportHeight: innerHeight,
    }));
    invariant(prepaint.height >= prepaint.viewportHeight, `${url} opening is not full height`);
    return prepaint;
  } finally {
    release();
    // Removing a stalled handler immediately also continues the request.
    // Wait for the entry to run before removing its interception.
    try {
      await page.locator('[data-site-first-paint]').waitFor({ state: 'detached' });
    } finally {
      await page.unroute(entry);
    }
    await page.locator('#root h1').first().waitFor({ state: 'attached' });
    invariant(
      (await page.locator('html[data-site-boot]').count()) === 0,
      `${url} never finished booting`,
    );
  }
}

async function checkStaticDocument(page: Page, route: string) {
  const fallback = page.locator('[data-site-fallback]');
  await fallback.locator('h1').first().waitFor();
  invariant(
    !(await page.locator('[data-site-opening]').isVisible()),
    `${route} still shows its opening`,
  );
  invariant((await fallback.locator('a[href]').count()) > 0, `${route} lost its static links`);
  invariant(
    (await page.locator('head link[rel="canonical"]').count()) === 1,
    `${route} lost its canonical`,
  );
}

/** Compare the opening, including the seam under the banner, across the handoff. */
async function announcementGeometry(page: Page) {
  const frame = await page.locator('.site-announcement').evaluate((element) => {
    const banner = element.querySelector('.first-paint-banner, .site-banner');
    const nav = element.nextElementSibling?.querySelector('nav');
    if (!banner || !nav) throw new Error('Announcement or navigation missing');
    const opening = getComputedStyle(element, '::after');
    return {
      seam: nav.getBoundingClientRect().top - banner.getBoundingClientRect().bottom,
      top: opening.marginTop,
      edge: opening.marginLeft,
      right: opening.marginRight,
      bottom: opening.marginBottom,
      radius: opening.borderRadius,
      continuous: opening.outlineColor === getComputedStyle(banner).backgroundColor,
    };
  });
  invariant(frame.seam === 0 && frame.top === '0px', 'banner cuts into the opening');
  invariant(
    frame.continuous &&
      Number.parseFloat(frame.edge) > 0 &&
      frame.edge === frame.right &&
      frame.edge === frame.bottom,
    'announcement frame is uneven or disconnected',
  );
  invariant(
    /^\d+(?:\.\d+)?px$/.test(frame.radius) && Number.parseFloat(frame.radius) > 0,
    'the opening needs four equal circular corners',
  );
  return frame;
}

function readNewsroomColors(page: Page, staticView: boolean) {
  return page.evaluate((isStatic) => {
    const root = document.querySelector(isStatic ? '[data-newsroom-first-paint-theme]' : '#root');
    const heading = root?.querySelector('article h1');
    const article = root?.querySelector('article');
    const banner = root?.querySelector(isStatic ? '.first-paint-banner' : '.site-banner');
    const logo = root?.querySelector('header nav a[href="/"] svg path[fill]');
    if (!heading || !article || !banner || !logo)
      throw new Error('Newsroom palette probes missing');
    return {
      heading: getComputedStyle(heading).color,
      article: getComputedStyle(article).backgroundColor,
      banner: getComputedStyle(banner).backgroundColor,
      logo: getComputedStyle(logo).fill,
    };
  }, staticView);
}

async function verifyNewsroomPalette(browser: Browser, origin: string) {
  const route = 'newsroom/bloom-color-system-theme-recipes/';
  if (!(await Bun.file(join(ROOT, 'dist', route, 'index.html')).exists())) {
    // Newsroom is optional in local builds with an unavailable CMS.
    console.log('[theme-prepaint] Newsroom article unavailable in this build');
    return;
  }

  for (const mode of ['light', 'dark'] as const) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    try {
      await context.addInitScript((savedMode) => localStorage.setItem('theme', savedMode), mode);
      const page = await context.newPage();
      let releaseEntry: () => void = () => undefined;
      const entryGate = new Promise<void>((resolve) => {
        releaseEntry = resolve;
      });
      await page.route(/\/assets\/[^/]+\/main-[^/]+\.js$/, async (entry) => {
        await entryGate;
        await entry.continue();
      });
      try {
        await page.goto(`${origin}/${route}`, { waitUntil: 'commit' });
        const firstPaint = page.locator('[data-newsroom-first-paint-theme]');
        await firstPaint.locator('article h1').waitFor();
        await page.waitForFunction(() =>
          [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every(
            (link) => link.sheet,
          ),
        );
        const data = await page.locator('#newsroom-post-bootstrap').evaluate((element) => {
          if (!(element instanceof HTMLTemplateElement)) throw new Error('Newsroom data missing');
          return JSON.parse(element.content.textContent ?? '') as { post: NewsroomPost };
        });
        const preset = newsroomThemeFor(data.post);
        const expected = getPresetVars(preset, mode);
        const before = await readNewsroomColors(page, true);
        invariant(
          normalizeColor(before.heading) === normalizeColor(expected['--primary'] ?? '') &&
            normalizeColor(before.article) === normalizeColor(expected['--background'] ?? '') &&
            normalizeColor(before.banner) === normalizeColor(expected['--primary'] ?? '') &&
            normalizeColor(before.logo) === normalizeColor(expected['--primary'] ?? ''),
          `Newsroom did not paint Bloom ${preset} in ${mode} mode before React: ${JSON.stringify(before)}`,
        );
        releaseEntry();
        await firstPaint.waitFor({ state: 'detached' });
        await page.locator('#root article h1').waitFor();
        const after = await readNewsroomColors(page, false);
        for (const role of Object.keys(before) as (keyof typeof before)[]) {
          invariant(
            normalizeColor(before[role]) === normalizeColor(after[role]),
            `Newsroom ${role} changed in ${mode} mode: ${before[role]} → ${after[role]}`,
          );
        }
        invariant(
          (await page.locator('#newsroom-first-paint-style').count()) === 0,
          'Newsroom kept the static palette after React took over',
        );
      } finally {
        releaseEntry();
      }
    } finally {
      await context.close();
    }
  }
  console.log('[theme-prepaint] Newsroom article, banner and logo retain their editorial palette');
}

// Ask the OS for a free port, then let Vite preview serve the built app. This
// exercises its real SPA fallback and MIME behavior rather than a test-only
// approximation of the production server.
const reservation = Bun.serve({ port: 0, fetch: () => new Response('reserved') });
const port = reservation.port;
reservation.stop(true);
const preview = Bun.spawn(
  ['bunx', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' },
);
const origin = `http://127.0.0.1:${port}`;
let previewReady = false;
for (let attempt = 0; attempt < 50; attempt += 1) {
  try {
    if ((await fetch(origin)).ok) {
      previewReady = true;
      break;
    }
  } catch {
    // The preview process is still binding the port.
  }
  await Bun.sleep(100);
}
invariant(previewReady, 'Vite preview did not start');

const browser = await chromium.launch({
  headless: true,
  // Playwright resolves its own pinned Chromium build, which a machine whose
  // browser cache predates the last `playwright` bump will not have. Point at
  // a system Chrome to run this locally without re-downloading one.
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const context = await browser.newContext();
const page = await context.newPage();
const pageErrors: string[] = [];
page.on('pageerror', (error) => pageErrors.push(error.message));

try {
  await context.addInitScript(() => {
    try {
      if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'light');
      localStorage.setItem('colorPreset', 'cobalt');
    } catch {
      // about:blank has no storage origin; the same init script runs again for
      // the actual document where localStorage is available.
    }
  });

  // Abort every externally requested script. Inline host/prepaint scripts still
  // execute, while React and the application bundle provably do not.
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'script') await route.abort();
    else await route.continue();
  });
  await page.goto(origin, { waitUntil: 'load' });
  const homeNavBeforeReact = await page.locator('[data-site-first-paint] header nav').boundingBox();
  invariant(homeNavBeforeReact, 'home HTML did not send visible navigation before React');
  const frameBeforeReact = await announcementGeometry(page);
  const articleHeaderInset = await page.evaluate(() => {
    const opening = document.createElement('div');
    opening.setAttribute('data-site-first-paint', 'page');
    opening.innerHTML =
      '<header class="first-paint-header"></header><link rel="preload" as="image"><main></main>';
    document.body.appendChild(opening);
    const main = opening.querySelector('main');
    const inset = main && Number.parseFloat(getComputedStyle(main).paddingBlockStart);
    opening.remove();
    return inset;
  });
  invariant(
    articleHeaderInset === homeNavBeforeReact.y + homeNavBeforeReact.height,
    'the article first paint lost its header space when the renderer emitted a cover preload',
  );
  const firstHeading = page.locator('[data-home-first-paint] h1');
  invariant(
    await firstHeading.isVisible(),
    'home HTML did not send a visible headline before React',
  );
  await checkHomeTypography(page);
  const homeHeading = (await firstHeading.textContent())?.trim();
  invariant(homeHeading, 'the home HTML headline is empty');
  const homeCanonical = await page.locator('head link[rel="canonical"]').getAttribute('href');
  invariant(homeCanonical, 'home HTML did not provide a canonical URL');
  const preReact = await page.evaluate((tokens) => {
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    return {
      preset: root.getAttribute('data-color-preset'),
      dark: root.classList.contains('dark'),
      inlinePrimary: root.style.getPropertyValue('--primary'),
      values: Object.fromEntries(
        tokens.map((token) => [token, styles.getPropertyValue(token).trim()]),
      ),
    };
  }, TOKENS);
  invariant(preReact.preset === 'cobalt', `prepaint preset was ${preReact.preset}`);
  invariant(!preReact.dark, 'prepaint did not apply saved light mode');
  invariant(
    preReact.inlinePrimary === '',
    'external app JavaScript unexpectedly applied inline tokens',
  );

  const expected = getPresetVars('cobalt', 'light');
  for (const token of TOKENS) {
    invariant(
      normalizeColor(preReact.values[token] ?? '') === normalizeColor(expected[token] ?? ''),
      `prepaint ${token} does not match Bloom cobalt light: ${preReact.values[token]} !== ${expected[token]}`,
    );
  }

  // A family name alone can hide a system-font fallback. Load the actual faces
  // while app scripts are blocked, then compare their metrics after Bloom mounts.
  const readFonts = () =>
    page.evaluate(async (families) => {
      const result: Record<string, { family: string; width: number; faces: number }> = {};
      for (const [role, expected] of Object.entries(families)) {
        const probe = document.createElement('span');
        probe.textContent = 'Oxy Bloom — 0123456789';
        probe.style.cssText = `font-family:var(--bloom-font-${role});font-size:32px;display:inline-block;white-space:nowrap`;
        document.body.appendChild(probe);
        const family = getComputedStyle(probe).fontFamily;
        const faces = await document.fonts.load(`32px ${expected}`, probe.textContent);
        result[role] = { family, width: probe.getBoundingClientRect().width, faces: faces.length };
        probe.remove();
      }
      return result;
    }, fontFamilies);
  const fontsBeforeReact = await readFonts();
  for (const [role, value] of Object.entries(fontsBeforeReact)) {
    invariant(value.faces > 0, `${role} brand font did not load before app JavaScript`);
  }

  // Marketing pages prerender their head and shell, not the interactive scene.
  // Probe the generated scope in the real stylesheet with app scripts blocked;
  // a late React-only palette or missing scoped aliases must not pass this gate.
  const scopeClasses = ['oxy-ecosystem', 'faircoin-editorial', 'faircoin-editorial-green'];
  const readScopes = () =>
    page.evaluate(
      ({ names, tokens }) =>
        Object.fromEntries(
          names.map((name) => {
            const probe = document.createElement('div');
            probe.className = name;
            document.body.appendChild(probe);
            const styles = getComputedStyle(probe);
            const values = Object.fromEntries(
              tokens
                .flatMap((token) => [token, `--color-${token.slice(2)}`])
                .map((token) => [token, styles.getPropertyValue(token).trim()]),
            );
            probe.remove();
            return [name, values];
          }),
        ),
      { names: scopeClasses, tokens: TOKENS },
    );
  const scopesBeforeReact = await readScopes();
  for (const name of scopeClasses) {
    const surface = BRAND_SURFACES.find((entry) => entry.selector.split(', ').includes(`.${name}`));
    invariant(surface && surface.mode !== 'auto', `Missing fixed marketing surface ${name}`);
    const scopeExpected = buildSeedScopeVars({
      seed: surface.seed,
      secondarySeed: surface.secondarySeed,
      tertiarySeed: surface.tertiarySeed,
      mode: surface.mode,
    });
    for (const token of TOKENS) {
      for (const key of [token, `--color-${token.slice(2)}`]) {
        invariant(
          normalizeColor(scopesBeforeReact[name]?.[key] ?? '') ===
            normalizeColor(scopeExpected[token] ?? ''),
          `${name} prepaint ${key} does not match its Bloom surface`,
        );
      }
    }
  }

  await page.unroute('**/*');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(
    () => document.documentElement.style.getPropertyValue('--primary') !== '',
  );
  const postReact = await page.evaluate((tokens) => {
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    return Object.fromEntries(
      tokens.map((token) => [token, styles.getPropertyValue(token).trim()]),
    );
  }, TOKENS);
  await page.locator('[data-site-first-paint]').waitFor({ state: 'detached' });
  await checkHomeTypography(page);
  await checkPhoneFrame(page.locator('#home-apps .phone-frame'));
  const homeNavAfterReact = await page.locator('#root header nav').boundingBox();
  invariant(homeNavAfterReact, 'live home navigation did not mount');
  invariant(
    JSON.stringify(await announcementGeometry(page)) === JSON.stringify(frameBeforeReact),
    'announcement geometry changed during the HTML handoff',
  );
  invariant(
    Math.abs(homeNavAfterReact.y - homeNavBeforeReact.y) <= 1 &&
      Math.abs(homeNavAfterReact.height - homeNavBeforeReact.height) <= 1,
    'home navigation changed position or height during the HTML handoff',
  );
  invariant(
    (await page.locator('#root .oxy-landing h1').textContent())?.trim() === homeHeading,
    'the home heading changed when React took over',
  );
  invariant(
    (await page.locator('head link[rel="canonical"]').count()) === 1 &&
      (await page.locator('head link[rel="canonical"]').getAttribute('href')) === homeCanonical,
    'home canonical was lost or duplicated during the handoff',
  );
  for (const token of TOKENS) {
    invariant(
      normalizeColor(preReact.values[token] ?? '') === normalizeColor(postReact[token] ?? ''),
      `cobalt ${token} changed between prepaint and React`,
    );
  }
  const scopesAfterReact = await readScopes();
  const fontsAfterReact = await readFonts();
  for (const role of Object.keys(fontsBeforeReact)) {
    invariant(
      fontsBeforeReact[role].family === fontsAfterReact[role].family,
      `${role} font family changed after React`,
    );
    invariant(
      Math.abs(fontsBeforeReact[role].width - fontsAfterReact[role].width) < 0.1,
      `${role} font metrics changed after React`,
    );
  }
  for (const name of scopeClasses) {
    invariant(
      JSON.stringify(scopesBeforeReact[name]) === JSON.stringify(scopesAfterReact[name]),
      `${name} palette changed between prepaint and React`,
    );
  }

  await checkHomiioSafeArea(page);
  await checkHomeFooter(page);
  await checkHeaderMenus(page);

  // Exercise an in-app route transition: the isolated demo route asks the ONE
  // provider for dark mode without changing the saved light preference, then
  // leaving it restores light and the same preset.
  await page.evaluate(() => {
    history.pushState({}, '', '/developers/docs/bloom/_demo/Button?theme=dark');
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  });
  await page.locator('[data-demo-root]').waitFor();
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
  const isolatedDemoTokens = await page.evaluate((tokens) => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      tokens.map((token) => [token, styles.getPropertyValue(token).trim()]),
    );
  }, TOKENS);
  const expectedDark = getPresetVars('cobalt', 'dark');
  for (const token of TOKENS) {
    invariant(
      normalizeColor(isolatedDemoTokens[token] ?? '') === normalizeColor(expectedDark[token] ?? ''),
      `isolated demo ${token} does not match Bloom cobalt dark`,
    );
  }
  invariant(
    (await page.evaluate(() => localStorage.getItem('theme'))) === 'light',
    'the isolated demo route persisted its dark override',
  );

  await page.evaluate(() => {
    history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  });
  await page.locator('main.oxy-landing').waitFor();
  await page.waitForFunction(() => !document.documentElement.classList.contains('dark'));
  const restoredTokens = await page.evaluate((tokens) => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      tokens.map((token) => [token, styles.getPropertyValue(token).trim()]),
    );
  }, TOKENS);
  for (const token of TOKENS) {
    invariant(
      normalizeColor(restoredTokens[token] ?? '') === normalizeColor(expected[token] ?? ''),
      `leaving the isolated demo route did not restore cobalt light ${token}`,
    );
  }
  invariant(
    (await page.evaluate(() => localStorage.getItem('theme'))) === 'light',
    'leaving the isolated demo route changed saved mode',
  );
  invariant(
    (await page.evaluate(() => localStorage.getItem('colorPreset'))) === 'cobalt',
    'the isolated demo route changed saved preset',
  );

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [routePath, surface] of [
      ['/faircoin/', '.faircoin-editorial'],
      ['/faircoin/wallet/', '[data-wallet-hero]'],
      ['/faircoin/bridge/', '.bridge-story'],
      ['/horizon/', '.oxy-ecosystem'],
      ['/mention/', '.mention-stage'],
    ]) {
      const prepaint = await checkOpening(page, origin + routePath);
      const canvas = page.locator('[data-site-opening]');
      let releaseChunk: () => void = () => undefined;
      const chunkGate = new Promise<void>((resolve) => {
        releaseChunk = resolve;
      });
      await page.route('**/*', async (route) => {
        if (
          /\/(FairCoinLanding|FairCoinWallet|FairCoinBridge|HorizonPage|MentionPage)-[^/]+\.js(?:\?|$)/.test(
            route.request().url(),
          )
        ) {
          await chunkGate;
        }
        await route.continue();
      });
      try {
        await page.goto(origin + routePath, { waitUntil: 'domcontentloaded' });
        const loading = page.locator('[data-route-loading]');
        await loading.waitFor({ state: 'attached' });
        invariant(
          await canvas.isVisible(),
          `${routePath} lost its HTML while the app chunk loaded`,
        );
        invariant(!(await loading.isVisible()), `${routePath} replaced its canvas with a loader`);
        invariant(
          (await page.locator('head link[rel="canonical"][data-static-seo]').count()) === 1,
          `${routePath} lost its static canonical before the route was ready`,
        );
        const loadingBackground = await loading.evaluate(
          (el) => getComputedStyle(el).backgroundColor,
        );
        invariant(
          normalizeColor(prepaint.background) === normalizeColor(loadingBackground),
          `${routePath} lazy route flashed at ${width}px: ${prepaint.background} -> ${loadingBackground}`,
        );
      } finally {
        releaseChunk();
      }
      await canvas.waitFor({ state: 'detached' });
      await page.locator('[data-route-loading]').waitFor({ state: 'detached' });
      invariant(
        (await page.locator('head link[rel="canonical"]').count()) === 1,
        `${routePath} did not retain one canonical after the route mounted`,
      );
      await page.unroute('**/*');
      const mountedSurface = page.locator(surface).first();
      await mountedSurface.waitFor();
      const mountedBackground = await mountedSurface.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
      );
      invariant(
        normalizeColor(prepaint.background) === normalizeColor(mountedBackground),
        `${routePath} opening surface flashed at ${width}px: ${prepaint.background} -> ${mountedBackground}`,
      );
    }
  }

  // Both the hand-written article layout and an interactive scroll scene
  // differ from the fallback. Test a slow entry, no scripting and a failed entry.
  const noJS = await browser.newContext({ javaScriptEnabled: false });
  try {
    const documentPage = await noJS.newPage();
    for (const route of ['/transparency/manifesto/', '/mention/']) {
      if (route === '/transparency/manifesto/') await checkOpening(page, origin + route);
      await documentPage.goto(origin + route, { waitUntil: 'domcontentloaded' });
      await checkStaticDocument(documentPage, route);
      const entry = /\/assets\/[^/]+\/main-[^/]+\.js$/;
      await page.route(entry, (request) => request.abort());
      try {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        await checkStaticDocument(page, route);
      } finally {
        await page.unroute(entry);
      }
    }
  } finally {
    await noJS.close();
  }

  for (const mode of ['dark', 'light'] as const) {
    await page.evaluate((value) => localStorage.setItem('theme', value), mode);
    await page.goto(origin + '/mention/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-site-first-paint]').waitFor({ state: 'detached' });
    const phone = page.locator('.mention-display');
    const values = await phone.evaluate((element, tokens) => {
      const css = getComputedStyle(element);
      return tokens.map((token) => css.getPropertyValue(token));
    }, TOKENS);
    const blue = getPresetVars('blue', mode);
    TOKENS.forEach((token, i) => {
      invariant(
        normalizeColor(values[i]) === normalizeColor(blue[token]),
        `Mention lost Blue ${mode} ${token}`,
      );
    });
  }

  // The legal route chunk can be ready while its CMS request is still pending.
  let releaseTerms: () => void = () => undefined;
  const termsGate = new Promise<void>((resolve) => {
    releaseTerms = resolve;
  });
  const termsApi = (url: URL) => url.pathname === '/api/pages/legal-terms';
  await page.route(termsApi, async (route) => {
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers':
        route.request().headers()['access-control-request-headers'] ?? '',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    await termsGate;
    await route.fulfill({ json: terms, headers });
  });
  try {
    await page.goto(`${origin}/transparency/legal/terms/`, { waitUntil: 'domcontentloaded' });
    const loading = page.locator('#root [data-route-body-loading]');
    await loading.waitFor({ state: 'attached' });
    const introduction = page.locator('[data-site-first-paint] #section-1');
    invariant(
      await introduction.isVisible(),
      'the legal document disappeared while its CMS was pending',
    );
    invariant(!(await loading.isVisible()), 'legal prose was replaced by the pending spinner');
  } finally {
    releaseTerms();
  }
  await page.locator('[data-site-first-paint]').waitFor({ state: 'detached' });
  await page.locator('#root #section-1').waitFor();
  await page.unroute(termsApi);
  await verifyNewsroomPalette(browser, origin);

  invariant(pageErrors.length === 0, `browser page errors: ${pageErrors.join('; ')}`);

  console.log(
    '[theme-prepaint] loaded Bloom fonts, text metrics and palettes match before/after React; mobile/desktop canvases match; isolated demo restores light mode',
  );
} finally {
  await context.close();
  await browser.close();
  preview.kill();
  await preview.exited;
}
