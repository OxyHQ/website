import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Locator, type Page, type Request } from 'playwright';

const ROOT = join(import.meta.dir, '..');
// Bloom draws every character with its shared SVG renderer (no canvas, no runtime).
// Page functions are serialized, so the selector is spelled out inside each.
const reservation = Bun.serve({
  port: 0,
  fetch: () => new Response('reserved'),
});
const port = reservation.port;
reservation.stop(true);
const preview = Bun.spawn(
  ['bunx', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' },
);
const origin = process.env.BLOOM_TEST_ORIGIN || `http://127.0.0.1:${port}`;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
function invariant(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

const COLD_RENDER_TIMEOUT = 90_000;
const renderMessages = new WeakMap<Page, string[]>();
// Requests this gate aborts itself (the scripts-blocked prepaint probe). They
// fail with net::ERR_FAILED by design; listed among the page's failures they
// lead the dump and read as the page failing to load its own JS (#220's queue).
const blockedByGate = new WeakSet<Request>();
function observeRendering(page: Page) {
  const messages: string[] = [];
  renderMessages.set(page, messages);
  page.on('pageerror', (error) => messages.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text());
  });
  page.on('requestfailed', (request) => {
    if (blockedByGate.has(request)) return;
    messages.push(`${request.url()}: ${request.failure()?.errorText}`);
  });
  // A renderer that runs out of memory or loses its GPU takes the page with it;
  // every wait after that only times out, so say so where it happened.
  page.on('crash', () => messages.push('the page crashed (renderer process gone)'));
}
/**
 * Runs one check and, when it fails, records what the page actually showed: a
 * screenshot, every gallery preview's state (still a placeholder, the error
 * fallback, or mounted, and whether it is near the viewport, where its
 * IntersectionObserver mounts it), the heading avatars, the focused element's
 * DOM and text, and the page's console errors, warnings and failed requests.
 * `review-artifacts/` is uploaded by both CI and the deploy.
 */
async function renderStage(
  page: Page,
  name: string,
  check: () => Promise<unknown>,
  focus?: Locator,
) {
  const started = performance.now();
  console.log(`[bloom-landing] ${name}`);
  try {
    await check();
    console.log(`[bloom-landing] ${name} passed in ${Math.round(performance.now() - started)}ms`);
  } catch (error) {
    const elapsedMs = Math.round(performance.now() - started);
    const focused = focus
      ? await focus
          .evaluate((node) => ({
            // An SVG element (the loader's rim) has no innerText.
            text: ((node as HTMLElement).innerText ?? node.textContent ?? '')
              .replace(/\s+/g, ' ')
              .slice(0, 600),
            html: node.outerHTML.slice(0, 6000),
            bounds: node.getBoundingClientRect().toJSON(),
          }))
          .catch((reason: unknown) => ({ unavailable: String(reason).slice(0, 300) }))
      : null;
    const page_ = await page
      .evaluate(() => {
        const near = (node: Element) => {
          const box = node.getBoundingClientRect();
          return box.bottom > -240 && box.top < innerHeight + 240;
        };
        const gallery = document.querySelector('#bloom-components')?.closest('section');
        return {
          gallery: [...(gallery?.querySelectorAll('article') ?? [])].map((card, index) => {
            const preview = card.querySelector('[data-bloom-preview]');
            return {
              index,
              preview: preview?.getAttribute('data-bloom-preview') ?? null,
              state: !preview
                ? 'none'
                : preview.querySelector('.bloom-preview-fallback')
                  ? 'fallback'
                  : preview.querySelector('.bloom-preview-placeholder')
                    ? 'placeholder'
                    : 'mounted',
              nearViewport: near(card),
              text: (card as HTMLElement).innerText.replace(/\s+/g, ' ').slice(0, 120),
            };
          }),
          placeholders: document.querySelectorAll('.bloom-preview-placeholder').length,
          fallbacks: document.querySelectorAll('.bloom-preview-fallback').length,
          headingAvatars: [
            ...document.querySelectorAll('[data-agent-preset-marks] [role="img"]'),
          ].map((avatar) => ({
            label: avatar.getAttribute('aria-label'),
            drawn: !!avatar.querySelector('[data-testid="bloom-vector-drawing"]'),
            text: (avatar as HTMLElement).innerText.trim().slice(0, 80),
          })),
        };
      })
      .catch((reason: unknown) => ({ unavailable: String(reason).slice(0, 300) }));
    const diagnostics = await page
      .evaluate(() => {
        function describe(item: Element) {
          const svg = item.querySelector('[data-testid="bloom-vector-drawing"]');
          return {
            name: item.getAttribute('aria-label') ?? item.textContent,
            bounds: item.getBoundingClientRect().toJSON(),
            svg: !!svg,
            painted: !!svg?.querySelector('path[d]'),
          };
        }
        return {
          url: location.href,
          viewport: [innerWidth, innerHeight],
          scroll: [scrollX, scrollY],
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
          presets: [...document.querySelectorAll('[data-bloom-agent-presets] li')].map(describe),
          editors: [
            ...document.querySelectorAll('[role="img"][aria-label$=", live avatar preview"]'),
          ].map(describe),
        };
      })
      .catch((reason: unknown) => ({ unavailable: String(reason).slice(0, 300) }));
    const messages = renderMessages.get(page) ?? [];
    const destination = join(ROOT, 'review-artifacts');
    mkdirSync(destination, { recursive: true });
    writeFileSync(
      join(destination, 'bloom-landing-failure.json'),
      JSON.stringify(
        { name, elapsedMs, diagnostics, page: page_, focused, messages, error: String(error) },
        null,
        2,
      ),
    );
    console.error(
      `[bloom-landing] ${name} failed after ${elapsedMs}ms`,
      JSON.stringify({
        diagnostics,
        page: page_,
        focused: focused && { ...focused, html: undefined },
      }),
      messages,
    );
    await page
      .screenshot({ path: join(destination, 'bloom-landing-failure.png') })
      .catch(() => undefined);
    if (focus) {
      await focus
        .screenshot({ path: join(destination, 'bloom-landing-failure-focus.png') })
        .catch(() => undefined);
    }
    throw new Error(`Bloom landing ${name} failed`, { cause: error });
  }
}

async function assertNoOverflow(page: Page) {
  invariant(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'landing causes horizontal page scrolling',
  );
}

function openingAppearance(opening: Locator) {
  return opening.evaluate((section) =>
    [...section.querySelectorAll('h1, a')].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const styles = getComputedStyle(element);
      return {
        text: element.textContent,
        href: element.getAttribute('href'),
        geometry: [x, y, width, height],
        colors: [styles.color, styles.backgroundColor],
      };
    }),
  );
}

async function verifyOpeningHandoff(page: Page, path: string, mode: string) {
  const staticOpening = page.locator('[data-bloom-opening-static]');
  const liveOpening = page.locator('#root [data-bloom-opening]');
  await page.route('**/*.js', (route) => {
    blockedByGate.add(route.request());
    return route.abort();
  });
  await page.goto(`${origin}${path}`);
  await staticOpening.locator('h1').waitFor();
  const prepaint = await staticOpening.evaluate((node) => getComputedStyle(node).backgroundColor);
  await page.evaluate(() => document.fonts.ready);
  const before = await openingAppearance(staticOpening.locator('[data-bloom-opening]'));
  invariant(
    (await staticOpening.locator('#install code').textContent()) === 'bun add @oxy.so/bloom',
    'the first frame Install link has no useful anchor target',
  );

  await page.unroute('**/*.js');
  await page.reload();
  await liveOpening.locator('h1').waitFor();
  await page.evaluate(() => document.fonts.ready);
  const after = await openingAppearance(liveOpening);
  invariant(before.length === after.length, 'the opening lost an action at the handoff');
  for (const [index, block] of before.entries()) {
    const next = after[index];
    invariant(
      next &&
        block.text === next.text &&
        block.href === next.href &&
        block.colors.every((color, role) => color === next.colors[role]) &&
        block.geometry.every(
          (value, coord) => Math.abs(value - (next.geometry[coord] ?? Infinity)) < 1.5,
        ),
      `${mode} ${path} first-frame mismatch: ${JSON.stringify(block)} → ${JSON.stringify(next)}`,
    );
  }
  const background = await page
    .locator('#root .bloom-landing')
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  invariant(background === prepaint, `${mode} ${path} palette changes when React mounts`);
}

try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {
      /* preview starting */
    }
    await Bun.sleep(100);
  }
  // Framer Motion snapshots reduced-motion at mount. Verify live portraits
  // in a fresh normal-motion page, not by changing media on a paused page.
  const motionContext = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    reducedMotion: 'no-preference',
  });
  const motionPage = await motionContext.newPage();
  observeRendering(motionPage);
  await motionPage.goto(`${origin}/ai/`);
  await motionPage.locator('[data-bloom-agent-presets]').scrollIntoViewIfNeeded();
  // Cold custom geometry took 43.8s on a single CPU with bundled Chromium
  // SwiftShader. Allow preparation headroom; subsequent frame checks retain
  // Playwright's 30s bound and still require actual changed painted pixels.
  await renderStage(motionPage, 'nine normal-motion portraits painted', () =>
    motionPage.waitForFunction(
      () => {
        // Before Bloom 17.1.1 the runtime gave a GPU readback 30 s and then
        // failed every avatar for good; CI's software GPU queue outlasted it. An
        // avatar that gives up never paints: say so now, not at the timeout.
        const gaveUp = [...document.querySelectorAll('[data-bloom-agent-presets] li')].filter(
          (item) =>
            !item.querySelector('[data-testid="bloom-vector-drawing"]') &&
            item.textContent?.includes('Avatar unavailable'),
        );
        if (gaveUp.length)
          throw new Error(`${gaveUp.length} preset avatar(s) gave up: "Avatar unavailable"`);
        const drawings = [
          ...document.querySelectorAll(
            '[data-bloom-agent-presets] [data-testid="bloom-vector-drawing"]',
          ),
        ];
        return drawings.length === 9 && drawings.every((svg) => svg.querySelector('path[d]'));
      },
      undefined,
      { timeout: COLD_RENDER_TIMEOUT },
    ),
  );
  // Observe multiple later presentations, so initial geometry repaint alone
  // cannot satisfy the animation check.
  for (let sample = 0; sample < 3; sample++) {
    const motionBefore = await motionPage
      .locator('[data-bloom-agent-presets] [data-testid="bloom-vector-drawing"]')
      .evaluateAll((nodes) =>
        nodes.map((svg) =>
          [...svg.querySelectorAll('path[d]')]
            .map((path) => `${path.getAttribute('d')}|${path.getAttribute('fill')}`)
            .join(';'),
        ),
      );
    await motionPage.waitForTimeout(200);
    await renderStage(motionPage, `normal-motion presentation ${sample + 1}`, () =>
      motionPage.waitForFunction(
        (previous) =>
          [
            ...document.querySelectorAll(
              '[data-bloom-agent-presets] [data-testid="bloom-vector-drawing"]',
            ),
          ].some(
            (svg, index) =>
              [...svg.querySelectorAll('path[d]')]
                .map((path) => `${path.getAttribute('d')}|${path.getAttribute('fill')}`)
                .join(';') !== previous[index],
          ),
        motionBefore,
      ),
    );
  }
  await motionPage.goto(`${origin}/bloom/`);
  const caseTitle = motionPage.locator('#root [data-bloom-opening] .landing-hero-dither-character');
  await caseTitle.waitFor();
  invariant(
    (await caseTitle.getAttribute('data-bloom-opening-dither')) === null,
    'Bloom replayed the first title animation after the HTML handoff',
  );
  await motionPage.locator('#root [data-bloom-opening-dither]').waitFor();
  await motionContext.close();

  for (const mode of ['light', 'dark'] as const) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1100 },
      reducedMotion: 'reduce',
    });
    // Cold avatar work also holds up unrelated locator operations (including
    // scrolling out of the editor) on CI's software GPU. This walkthrough
    // checks functionality; the separate motion context retains its 30s bound.
    context.setDefaultTimeout(COLD_RENDER_TIMEOUT);
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), mode);
    const page = await context.newPage();
    // Components such as the calendar also render their own level-one heading.
    const liveOpening = page.locator('#root [data-bloom-opening]');
    const heroHeading = liveOpening.locator('h1');
    observeRendering(page);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await verifyOpeningHandoff(page, '/bloom/', mode);
    invariant(
      (await page.locator('link[rel="canonical"]').getAttribute('href')) ===
        'https://oxy.so/bloom/',
      'wrong canonical',
    );
    await assertNoOverflow(page);
    const gallery = page.locator('#bloom-components').locator('xpath=ancestor::section');
    const cards = gallery.locator('article');
    invariant((await cards.count()) === 16, 'component gallery is incomplete');
    const first = await cards.first().boundingBox();
    const fourth = await cards.nth(3).boundingBox();
    invariant(
      first && fourth && first.width === 304 && first.y === fourth.y,
      'desktop gallery no longer matches the four-column reference',
    );
    // Scroll every visible gallery row and section so lazy preview failures
    // cannot be hidden by an error boundary or an unmounted placeholder.
    for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 650) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(100);
    }
    const failedPreviews = await page.evaluate(() =>
      [...document.querySelectorAll('.bloom-preview-fallback')].map(
        (fallback) =>
          fallback.closest('[data-bloom-preview]')?.getAttribute('data-bloom-preview') ?? '?',
      ),
    );
    invariant(
      failedPreviews.length === 0,
      `a Bloom component failed to render: ${failedPreviews.join(', ')} (${(renderMessages.get(page) ?? []).join('; ')})`,
    );
    invariant(errors.length === 0, `browser errors: ${errors.join('; ')}`);
    // Explicitly enter these lazy previews: a fast sweep can pass the row
    // while another composition is still changing the document's height.
    await renderStage(
      page,
      `${mode} calendar thumbnail mounted`,
      async () => {
        await cards.nth(11).scrollIntoViewIfNeeded();
        await cards.nth(11).getByRole('button', { name: 'Inbox', exact: true }).waitFor();
        invariant(
          (await cards.nth(11).getByRole('button', { name: 'Inbox', exact: true }).count()) === 1,
          'calendar thumbnail is a date picker instead of the monthly event calendar',
        );
      },
      cards.nth(11),
    );
    await renderStage(
      page,
      `${mode} auth thumbnail mounted`,
      async () => {
        await cards.nth(12).scrollIntoViewIfNeeded();
        await cards.nth(12).getByLabel('Full name', { exact: true }).waitFor();
        invariant(
          (await cards.nth(12).getByRole('textbox').count()) === 3,
          'auth thumbnail is missing the registration fields',
        );
      },
      cards.nth(12),
    );
    const loader = page.locator('#bloom-loader').locator('xpath=ancestor::section');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await loader.scrollIntoViewIfNeeded();
    const composer = loader.locator('[data-bloom-composer-pill]');
    await composer.waitFor();
    const orbit = loader.locator('.bloom-composer-loader-rect').last();
    await orbit.waitFor({ state: 'attached' });
    invariant(
      await orbit.evaluate((node) => {
        const rect = node as SVGRectElement;
        // A CSS pill radius (999) becomes an ellipse in SVG: rx is clamped
        // to half the WIDTH while ry is clamped to half the HEIGHT.
        return rect.rx.baseVal.value === rect.height.baseVal.value / 2;
      }),
      'loader light follows an ellipse instead of the composer rim',
    );
    // A CSS animation's computed value moves only when the page renders a
    // frame, so "animating" is the offset changing on a later frame, not after
    // a fixed wall-clock sleep: the cold avatars' shader compiles can hold the
    // main thread for longer than any such sleep. A stopped loader never
    // changes and still fails.
    const phase = await orbit.evaluate((node) => getComputedStyle(node).strokeDashoffset);
    const orbitNode = await orbit.elementHandle();
    invariant(orbitNode, 'composer loader rim is unavailable');
    await renderStage(
      page,
      `${mode} composer loader animating`,
      () =>
        page.waitForFunction(
          ([node, before]) => getComputedStyle(node as Element).strokeDashoffset !== before,
          [orbitNode, phase] as const,
        ),
      orbit,
    );
    invariant(
      await composer.evaluate((node) => {
        const root = node as HTMLElement;
        const field = root.querySelector('textarea')!;
        return root.offsetWidth === 560 && root.offsetHeight === 52 && field.clientHeight === 20;
      }),
      'empty composer loses width or wraps its prompt in the scaled preview',
    );
    const lightPalette = loader.getByRole('group', {
      name: 'Composer light colour',
    });
    const gradient = loader.locator('linearGradient stop').first();
    const originalLight = await gradient.getAttribute('stop-color');
    await lightPalette.getByRole('button', { name: 'blue light', exact: true }).click();
    invariant(
      (await gradient.getAttribute('stop-color')) !== originalLight,
      'loader palette does not change its light',
    );
    await lightPalette.getByRole('button', { name: 'iridescent light', exact: true }).click();
    const composerField = composer.getByRole('textbox');
    await composerField.fill('Build with Bloom');
    await composer.getByRole('button', { name: 'Send message', exact: true }).click();
    invariant((await composerField.inputValue()) === '', 'composer does not clear after sending');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const sidebar = page.locator('[data-bloom-preview="sidebar"]').first();
    await sidebar.scrollIntoViewIfNeeded();
    const mosaic = sidebar.locator('xpath=ancestor::section');
    await page.setViewportSize({ width: 2560, height: 1200 });
    await mosaic
      .locator('[data-bloom-preview="accounts"]')
      .getByText('Maya Collins', { exact: true })
      .waitFor();
    await mosaic
      .locator('[data-bloom-preview="auth"]')
      .getByRole('textbox', { name: 'Email', exact: false })
      .waitFor();
    async function assertMosaicFits() {
      const overlaps = await mosaic.locator('[data-bloom-preview]').evaluateAll((nodes) => {
        const boxes = nodes.map((node) => ({
          name: node.getAttribute('data-bloom-preview'),
          rect: node.getBoundingClientRect(),
        }));
        return boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left) > 1 &&
                Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top) > 1,
            )
            .map((b) => `${a.name}/${b.name}`),
        );
      });
      invariant(overlaps.length === 0, `mosaic cards overlap: ${overlaps.join(', ')}`);
    }
    await assertMosaicFits();
    const accounts = mosaic.locator('[data-bloom-preview="accounts"]');
    const auth = mosaic.locator('[data-bloom-preview="auth"]');
    const accountsBox = await accounts.boundingBox();
    const authBox = await auth.boundingBox();
    invariant(
      accountsBox?.height === 235 &&
        authBox &&
        authBox.y - accountsBox.y - accountsBox.height === 22,
      'access card does not fit the reference row and gap',
    );
    await accounts.getByRole('button', { name: 'Add user', exact: true }).click();
    await assertMosaicFits();
    await page.setViewportSize({ width: 375, height: 900 });
    await assertMosaicFits();
    await page.setViewportSize({ width: 1440, height: 1100 });
    await sidebar.scrollIntoViewIfNeeded();
    const progress = page.locator('[data-bloom-preview="progress"]').first();
    const models = page.locator('[data-bloom-preview="models"]').first();
    const before = [
      await sidebar.boundingBox(),
      await progress.boundingBox(),
      await models.boundingBox(),
    ];
    invariant(before.every(Boolean), 'mosaic geometry is unavailable');
    const [sidebarNode, progressNode, modelsNode] = await Promise.all(
      [sidebar, progress, models].map((locator) => locator.elementHandle()),
    );
    invariant(sidebarNode && progressNode && modelsNode, 'mosaic geometry is unavailable');
    await sidebar.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
    // The collapse is a transition: check the layout it ends in, on whichever
    // frame it lands, rather than wherever it is after a fixed sleep.
    await renderStage(
      page,
      `${mode} sidebar collapse moves the adjacent cards`,
      () =>
        page.waitForFunction(
          ([side, left, right, progressX, modelsX]) =>
            (side as Element).getBoundingClientRect().width === 60 &&
            (left as Element).getBoundingClientRect().x === (progressX as number) - 200 &&
            (right as Element).getBoundingClientRect().x === (modelsX as number) - 200,
          [sidebarNode, progressNode, modelsNode, before[1]?.x, before[2]?.x] as const,
        ),
      sidebar,
    );
    await sidebar.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
    await page.waitForTimeout(350);
    const search = page
      .locator('[data-bloom-preview="table"]')
      .first()
      .getByRole('textbox')
      .first();
    await search.scrollIntoViewIfNeeded();
    await search.fill('Maya');
    const table = page.locator('[data-bloom-preview="table"]').first();
    invariant(
      (await table.getByText('8 customers', { exact: true }).count()) === 1,
      'table search does not filter rows',
    );
    await search.fill('');
    invariant(
      (await page.locator('[data-bloom-agent-presets]').count()) === 0,
      'Bloom must keep the original decoration layout, without the preset row',
    );
    await renderStage(
      page,
      `${mode} heading and workspace avatars present`,
      async () => {
        invariant(
          (await page
            .locator('[data-agent-preset-marks] [data-testid="bloom-vector-drawing"]')
            .count()) === 4,
          'Bloom lost its four heading avatars',
        );
        invariant(
          (await page.locator('[data-agent-preset-decoration]').count()) === 2,
          'Bloom lost its two workspace avatars',
        );
      },
      page.locator('[data-agent-preset-marks]'),
    );
    await page.locator('[data-bloom-preview="multi-agent"]').scrollIntoViewIfNeeded();
    const chat = page.getByTestId('multi-agent-chat');
    await chat.getByRole('textbox', { name: 'Agent name', exact: true }).fill('Launch planner');
    // Filling the name scrolls the editor below its avatar. On a cold/slow
    // renderer the preview has not intersected yet, so capabilities stay
    // pending and Playwright will not scroll a disabled eye button into view.
    // Center the preview in both scroll containers; an edge-visible image can
    // still leave its lazy renderer outside the clipped editor viewport.
    const avatarPreview = chat.getByRole('img', {
      name: 'Launch planner, live avatar preview',
      exact: true,
    });
    // Revealing a cold preview can itself block on slow rendering.
    // The locator's default 30s expired before the existing 90s paint wait.
    await renderStage(page, `${mode} cold editor brought into view`, () =>
      avatarPreview.evaluate(
        (node) => node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }),
        undefined,
        { timeout: COLD_RENDER_TIMEOUT },
      ),
    );
    const previewDrawing = avatarPreview.locator('[data-testid="bloom-vector-drawing"]');
    await previewDrawing.waitFor();
    await renderStage(page, `${mode} editor preview painted`, async () =>
      previewDrawing
        .locator('path[d]')
        .first()
        .waitFor({ state: 'attached', timeout: COLD_RENDER_TIMEOUT }),
    );
    await chat.getByRole('button', { name: 'Sparkle capsules', exact: true }).click();
    invariant(
      (await chat
        .getByRole('button', { name: 'Sparkle capsules', exact: true })
        .getAttribute('aria-pressed')) === 'true',
      'agent eye style does not change',
    );
    await chat.getByRole('button', { name: 'Create bot or chat', exact: true }).click();
    // Opening the picker prepares its avatar portraits for the first time;
    // retain a real hit-tested click, with the same cold-render budget.
    await renderStage(page, `${mode} cold agent picker opened`, () =>
      page
        .getByRole('menuitem', { name: /Chat with your agents/ })
        .click({ timeout: COLD_RENDER_TIMEOUT }),
    );
    await page.getByRole('button', { name: 'Launch planner', exact: true }).last().click();
    await page.getByRole('button', { name: 'content reviewer', exact: true }).last().click();
    await page.getByRole('button', { name: /Start chat.*2 agents/ }).click();
    // Wait for THIS conversation. The team chat that was active is also an
    // empty group chat with the same headline, and Start chat measures the
    // picker before switching: typing on the generic headline raced into
    // the previous chat's composer and the send never happened.
    await chat.getByText(/^Launch planner, content reviewer are here\./).waitFor();
    await chat
      .getByPlaceholder('Hi, what do you need today?', { exact: true })
      .fill('Help me plan the release');
    await chat.getByRole('button', { name: 'Send message', exact: true }).click();
    await chat.getByRole('button', { name: 'Stop generating', exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    invariant(
      (await page.getByRole('dialog').count()) === 0,
      'resizing opens the agent editor over the page',
    );
    await chat
      .getByLabel('Agent conversation', { exact: true })
      .getByText('Help me plan the release', { exact: true })
      .waitFor();
    await page.setViewportSize({ width: 1440, height: 1100 });
    await chat
      .getByLabel('Agent conversation', { exact: true })
      .getByText('Help me plan the release', { exact: true })
      .waitFor();
    const templates = page.locator('section[aria-labelledby="bloom-examples"]');
    await templates.scrollIntoViewIfNeeded();
    const templateChat = templates.locator('[data-bloom-preview="template-chat"]');
    await templateChat.getByRole('textbox').last().fill('Build a release dashboard');
    await templateChat.getByRole('button', { name: 'Send message', exact: true }).click();
    await templateChat.getByText('Build a release dashboard', { exact: true }).waitFor();
    await templateChat.getByRole('button', { name: 'Dashboards', exact: true }).click();
    await templateChat.getByRole('heading', { name: 'Dashboards', exact: true }).waitFor();
    const chartPreviews = page.locator(
      'section[aria-labelledby="bloom-charts"] [data-bloom-preview]',
    );
    for (const chart of await chartPreviews.all()) {
      await chart.scrollIntoViewIfNeeded();
      await chart.locator('> div:not(.bloom-preview-placeholder)').waitFor();
      invariant(
        await chart.evaluate((node) => {
          const card = node.firstElementChild!;
          const reserved = node.parentElement!.parentElement!.parentElement!;
          return card.getBoundingClientRect().bottom <= reserved.getBoundingClientRect().bottom + 1;
        }),
        `chart clips its content: ${await chart.getAttribute('data-bloom-preview')}`,
      );
    }
    const earnings = page.locator(
      'section[aria-labelledby="bloom-charts"] [data-bloom-preview="earnings"]',
    );
    await earnings.scrollIntoViewIfNeeded();
    await earnings.getByRole('radio', { name: 'Month', exact: true }).click();
    await earnings.getByText('$18,240', { exact: true }).waitFor();
    await page
      .locator('section[aria-labelledby="bloom-examples"]')
      .getByRole('tab', { name: 'Project Management', exact: true })
      .click();
    const board = page.getByTestId('project-board');
    await board.getByRole('button', { name: 'New ticket', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Ticket title', exact: true })
      .fill('Ship the Bloom page');
    await page.getByRole('button', { name: 'Create ticket', exact: true }).click();
    await board.getByRole('button', { name: /Open .*Ship the Bloom page/ }).waitFor();
    await board
      .getByRole('button', {
        name: 'Open BL-1: Composer attachments',
        exact: true,
      })
      .click();
    await page.getByRole('button', { name: 'Add to favorites', exact: true }).click();
    await page.getByRole('button', { name: 'Remove from favorites', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close ticket details', exact: true }).click();
    const faq = page.locator('#bloom-faq').locator('xpath=ancestor::section');
    const question = faq.getByRole('button', {
      name: 'How do I install Bloom?',
    });
    await question.scrollIntoViewIfNeeded();
    const closedRow = await question.locator('..').boundingBox();
    invariant(
      closedRow?.height === 66,
      'closed FAQ row reserves answer padding instead of matching the 66px reference',
    );
    await question.click();
    invariant((await question.getAttribute('aria-expanded')) === 'true', 'FAQ does not expand');
    await page.setViewportSize({ width: 768, height: 1024 });
    await assertNoOverflow(page);
    const firstTablet = await cards.first().boundingBox();
    const secondTablet = await cards.nth(1).boundingBox();
    const thirdTablet = await cards.nth(2).boundingBox();
    invariant(
      firstTablet &&
        secondTablet &&
        thirdTablet &&
        firstTablet.y === secondTablet.y &&
        thirdTablet.y > firstTablet.y,
      'tablet gallery is not two columns',
    );
    await page.setViewportSize({ width: 375, height: 900 });
    await assertNoOverflow(page);
    const firstMobile = await cards.first().boundingBox();
    const secondMobile = await cards.nth(1).boundingBox();
    invariant(
      firstMobile && secondMobile && secondMobile.y > firstMobile.y,
      'mobile gallery is not one column',
    );
    // Locale readiness comes from the CMS. Its fallback still has to render
    // the Spanish landing, even when no localized HTML could be emitted.
    if (await Bun.file(join(ROOT, 'dist', 'es', 'bloom', 'index.html')).exists()) {
      await verifyOpeningHandoff(page, '/es/bloom/', mode);
    } else {
      await page.goto(`${origin}/es/bloom/`);
    }
    await heroHeading.waitFor();
    invariant(
      !(await heroHeading.innerText()).includes('React Design System'),
      'Spanish hero is not translated',
    );
    await assertNoOverflow(page);
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto(`${origin}/ai/`);
    await assertNoOverflow(page);
    const presets = page.locator('[data-bloom-agent-presets]');
    await presets.scrollIntoViewIfNeeded();
    invariant((await presets.locator('li').count()) === 9, 'named preset lineup is incomplete');
    await renderStage(page, `${mode} nine reduced-motion portraits painted`, () =>
      page.waitForFunction(
        () => {
          const gaveUp = [...document.querySelectorAll('[data-bloom-agent-presets] li')].filter(
            (item) =>
              !item.querySelector('[data-testid="bloom-vector-drawing"]') &&
              item.textContent?.includes('Avatar unavailable'),
          );
          if (gaveUp.length)
            throw new Error(`${gaveUp.length} preset avatar(s) gave up: "Avatar unavailable"`);
          const drawings = [
            ...document.querySelectorAll(
              '[data-bloom-agent-presets] [data-testid="bloom-vector-drawing"]',
            ),
          ];
          return drawings.length === 9 && drawings.every((svg) => svg.querySelector('path[d]'));
        },
        undefined,
        { timeout: COLD_RENDER_TIMEOUT },
      ),
    );
    const paintedPresets = await presets.locator('li').evaluateAll((items) =>
      items.map((item) => {
        const svg = item.querySelector('[data-testid="bloom-vector-drawing"]')!;
        const rgb = [0, 0, 0];
        let colored = 0;
        const paths = [...svg.querySelectorAll<SVGGraphicsElement>('path[d]')];
        for (const path of paths) {
          const match = getComputedStyle(path).fill.match(/rgba?\(([^)]+)\)/);
          if (!match) continue;
          const [r, g, b] = match[1].split(',').map((part) => Number.parseFloat(part));
          const box = path.getBBox();
          const weight = box.width * box.height;
          if (Math.max(r, g, b) - Math.min(r, g, b) < 32 || weight <= 0) continue;
          colored += weight;
          [r, g, b].forEach((value, channel) => {
            rgb[channel] += value * weight;
          });
        }
        return {
          name: item.textContent?.trim(),
          pixels: paths
            .map((path) => `${path.getAttribute('d')}|${path.getAttribute('fill')}`)
            .join(';'),
          colored,
          rgb: rgb.map((value) => value / Math.max(1, colored)),
        };
      }),
    );
    invariant(
      new Set(paintedPresets.map((preset) => preset.pixels)).size === 9,
      'preset portraits repeat the same appearance',
    );
    for (const name of ['Todd', 'Iris', 'Felipe']) {
      const preset = paintedPresets.find((item) => item.name === name)!;
      invariant(
        preset.colored > 0 && preset.rgb[0] > preset.rgb[1] && preset.rgb[0] > preset.rgb[2],
        `${name} lost its chosen warm body color`,
      );
    }
    const alfred = paintedPresets.find((item) => item.name === 'Alfred')!;
    invariant(
      alfred.colored > 0 && alfred.rgb[1] > alfred.rgb[0] && alfred.rgb[2] > alfred.rgb[0],
      'Alfred lost its chosen cyan body color',
    );
    const aiChat = page.getByTestId('multi-agent-chat');
    await aiChat.scrollIntoViewIfNeeded();
    await aiChat.getByRole('textbox', { name: 'Agent name', exact: true }).waitFor();
    invariant(
      (await page.locator('[data-agent-preset-decoration]').count()) === 0,
      'AI must retain the preset showcase, without the Bloom decorations',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await presets.scrollIntoViewIfNeeded();
    const portraitBounds = await presets.boundingBox();
    invariant(
      portraitBounds && portraitBounds.x >= 0 && portraitBounds.x + portraitBounds.width <= 390,
      'preset lineup overflows mobile',
    );
    await assertNoOverflow(page);
    invariant(errors.length === 0, `browser errors: ${errors.join('; ')}`);
    await context.close();
  }
  console.log(
    '[bloom-landing] light/dark prepaint, desktop/tablet/mobile layout, previews, table, FAQ and Spanish route passed',
  );
} finally {
  await browser.close();
  preview.kill();
  await preview.exited;
}
