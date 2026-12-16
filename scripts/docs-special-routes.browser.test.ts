import { appMounted } from './browser-handoff';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';

const ROOT = join(import.meta.dir, '..');
const MIN_USABLE_MENTION_FEED_WIDTH = 280;
const MAX_STABLE_MENTION_PREVIEW_HEIGHT = 1200;
const docsIndex = JSON.parse(
  readFileSync(join(ROOT, 'src', 'content', '_synced', 'index.json'), 'utf8'),
) as { packages: Array<{ shortName: string; latestVersion: string }> };
const bloom = docsIndex.packages.find((pkg) => pkg.shortName === 'bloom');

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

invariant(bloom, 'Bloom is absent from the synced docs index');
const bloomVersion = bloom.latestVersion;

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
  } catch (error) {
    if (attempt === 49) throw error;
  }
  await Bun.sleep(100);
}
invariant(previewReady, 'Vite preview did not start');

const browser = await chromium.launch({
  headless: true,
  // Same escape hatch the other two browser suites carry: Playwright resolves
  // its own pinned Chromium build, which a machine whose browser cache predates
  // the last `playwright` bump does not have.
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors: string[] = [];
page.on('pageerror', (error) => pageErrors.push(error.message));

async function assertGlobalChrome(activePage: Page): Promise<void> {
  await appMounted(activePage);
  await activePage.getByRole('banner').locator('nav').waitFor();
  const footer = activePage.locator('footer');
  await footer.waitFor({ state: 'attached' });
  await footer.scrollIntoViewIfNeeded();
  await footer.waitFor({ state: 'visible' });
  invariant(
    (await activePage.locator('main').count()) === 1,
    `expected one main landmark at ${activePage.url()}`,
  );
  const overflow = await activePage.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  invariant(overflow <= 1, `page overflows horizontally by ${overflow}px at ${activePage.url()}`);
}

async function assertGlobalDocsChrome(activePage: Page): Promise<void> {
  await assertGlobalChrome(activePage);
  await activePage
    .locator('nav[aria-label="Documentation sections"] a[href="/developers/docs/services/"]')
    .waitFor({ state: 'attached' });
}

async function openRoute(path: string): Promise<void> {
  await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded' });
  await assertGlobalDocsChrome(page);
}

async function assertLazyMarkdownCopy(): Promise<void> {
  const isolated = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  try {
    const article = await isolated.newPage();
    const chunks = new Set<string>();
    article.on('pageerror', (error) => pageErrors.push(error.message));
    article.on('request', (request) => {
      const name = new URL(request.url()).pathname;
      if (/\/docs-(page|source)-\d+-/.test(name)) chunks.add(name);
    });
    await article.goto(`${origin}/developers/docs/bloom/${bloomVersion}/getting-started/`);
    await article.locator('[data-docs-install]').first().waitFor();
    const compiled = [...chunks].filter((name) => name.includes('/docs-page-'));
    invariant(
      compiled.length > 0 && compiled.length <= 4,
      `one article loaded ${compiled.length} document chunks`,
    );
    invariant(
      ![...chunks].some((name) => name.includes('/docs-source-')),
      'Markdown sources loaded before copy was requested',
    );
    await article.getByRole('button', { name: 'More actions', exact: true }).click();
    await article.getByRole('menuitem', { name: 'Copy as Markdown', exact: true }).click();
    const source = readFileSync(
      join(ROOT, 'src/content/_synced/bloom', bloomVersion, 'getting-started.mdx'),
      'utf8',
    )
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '')
      .trim();
    await article.waitForFunction(
      async (expected) => (await navigator.clipboard.readText()).endsWith(`${expected}\n`),
      source,
    );
    invariant(
      [...chunks].filter((name) => name.includes('/docs-source-')).length === 1,
      'copy did not lazily fetch exactly one source chunk',
    );
  } finally {
    await isolated.close();
  }
}

async function assertCurrentSidebarLink(href: string): Promise<void> {
  const sidebar = page.locator('aside');
  await sidebar.locator(`a[href="${href}"][aria-current="page"]`).waitFor();
  invariant(
    (await sidebar.locator('a[aria-current="page"]').count()) === 1,
    `expected exactly one current sidebar link at ${page.url()}`,
  );
}

async function assertContained(selector: string): Promise<void> {
  const measurement = await page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, viewport: document.documentElement.clientWidth };
  });
  invariant(
    measurement.left >= -1 && measurement.right <= measurement.viewport + 1,
    `${selector} is clipped horizontally: ${JSON.stringify(measurement)}`,
  );
}

try {
  await assertLazyMarkdownCopy();
  for (const path of [
    '/developers/docs/bloom/playground',
    '/developers/docs/bloom/playground/',
    `/developers/docs/bloom/${bloom.latestVersion}/playground`,
  ]) {
    await openRoute(path);
    await page.waitForURL(`${origin}/developers/docs/bloom/components/`);
    await page.getByPlaceholder('Search buttons, composers, calendars…').waitFor();
    invariant(
      (await page.locator('main a[href*="/playground"]').count()) === 0,
      'catalog links to the retired playground',
    );
  }

  await openRoute('/developers/docs/bloom/color-system');
  await page.locator('[data-testid="color-system-playground"]').waitFor();
  await assertCurrentSidebarLink('/developers/docs/bloom/color-system/');
  invariant(
    (await page.getByRole('button', { name: /^Switch version/ }).count()) === 0,
    'latest color playground must not expose historical docs version controls',
  );
  await assertContained('[data-testid="color-system-playground"]');
  const familyFilters = page.getByRole('group', { name: 'Color family filters' });
  const pairingFilters = page.getByRole('group', { name: 'Color pairing filters' });
  await familyFilters.getByRole('button', { name: 'All', exact: true, pressed: true }).waitFor();
  await pairingFilters
    .getByRole('button', { name: 'Curated combinations', exact: true, pressed: true })
    .waitFor();
  invariant(
    (await page.locator('[data-testid^="color-recipe-"]').count()) === 47,
    'curated filter did not render exactly 47 recipes',
  );
  await pairingFilters.getByRole('button', { name: 'All', exact: true }).click();
  await pairingFilters.getByRole('button', { name: 'All', exact: true, pressed: true }).waitFor();
  invariant(
    (await page.locator('[data-testid^="color-recipe-"]').count()) === 65,
    'all filter did not render exactly 65 recipes',
  );
  await page.getByRole('button', { name: 'Derived', exact: true }).click();
  await pairingFilters
    .getByRole('button', { name: 'Derived', exact: true, pressed: true })
    .waitFor();
  invariant(
    (await page.locator('[data-testid^="color-recipe-"]').count()) === 18,
    'derived filter did not render exactly 18 recipes',
  );
  await page.getByRole('radio', { name: 'Public view', exact: true }).click();
  await page.getByText("Don't miss what's happening", { exact: true }).first().waitFor();

  await openRoute('/developers/docs/bloom/color-system/');
  invariant(
    new URL(page.url()).pathname === '/developers/docs/bloom/color-system/',
    'trailing-slash canonical route must remain canonical instead of redirecting',
  );
  await page.locator('[data-testid="color-system-playground"]').waitFor();
  await assertCurrentSidebarLink('/developers/docs/bloom/color-system/');

  await openRoute(`/developers/docs/bloom/${bloom.latestVersion}/color-system`);
  await page.waitForURL(`${origin}/developers/docs/bloom/color-system/`);
  await page.locator('[data-testid="color-system-playground"]').waitFor();
  await assertCurrentSidebarLink('/developers/docs/bloom/color-system/');

  await openRoute(`/developers/docs/bloom/${bloom.latestVersion}`);
  invariant(
    (await page.locator('main a[href="/developers/docs/bloom/color-system/"]').count()) === 1,
    'Bloom overview must render one color-system hub link',
  );
  await page.locator('main a[href="/developers/docs/bloom/components/"]').waitFor();

  await page.goto(`${origin}/developers`, { waitUntil: 'domcontentloaded' });
  await assertGlobalChrome(page);
  await page.getByRole('link', { name: /^Bloom color system/ }).waitFor();
  await page
    .locator('main')
    .getByRole('link', { name: /^Bloom components/ })
    .waitFor();

  for (const width of [1440, 1200, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await openRoute('/developers/docs/bloom/color-system');
    await page.waitForFunction(
      ({ minWidth, maxHeight }) => {
        const content = document.querySelector('[data-testid="mention-content-light"]');
        if (!content) return false;
        const rect = content.getBoundingClientRect();
        return rect.width >= minWidth && rect.height <= maxHeight;
      },
      {
        minWidth: MIN_USABLE_MENTION_FEED_WIDTH,
        maxHeight: MAX_STABLE_MENTION_PREVIEW_HEIGHT,
      },
    );
    for (const selector of [
      '[data-testid="color-system-playground"]',
      '[data-testid="color-lab-heading"]',
      '[data-testid="color-lab-legend"]',
      '[data-testid="color-lab-filters"]',
      '[data-testid="color-lab-recipes"]',
    ]) {
      await assertContained(selector);
    }
    const contentBox = await page.locator('[data-testid="mention-content-light"]').boundingBox();
    invariant(contentBox, `Mention feed is absent at ${width}px`);
    invariant(
      contentBox.width >= MIN_USABLE_MENTION_FEED_WIDTH,
      `Mention feed collapsed to ${contentBox.width}px at ${width}px`,
    );
    invariant(
      contentBox.height <= MAX_STABLE_MENTION_PREVIEW_HEIGHT,
      `Mention preview grew to ${contentBox.height}px at ${width}px`,
    );
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  let firstRail: { left: number; width: number; indent: number } | undefined;
  for (const slug of ['', 'accounts/', 'mcp/', 'api/']) {
    await openRoute(`/developers/docs/${slug}`);
    const currentTabs = page.locator('nav[aria-label="Documentation sections"] a[aria-current]');
    invariant(
      (await currentTabs.count()) === (slug === 'accounts/' ? 0 : 1),
      `the current section is ambiguous at ${slug}`,
    );
    const rail = await page.locator('[data-docs-navigation] aside').evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const first = element.querySelector('[data-docs-sidebar-scroll] button span');
      return {
        left: bounds.x,
        width: bounds.width,
        indent: first?.getBoundingClientRect().x ?? -1,
      };
    });
    firstRail ??= rail;
    invariant(rail.left <= 1 && rail.indent >= 0 && rail.width > 0, 'docs navigation is misplaced');
    invariant(JSON.stringify(rail) === JSON.stringify(firstRail), `inconsistent rail at ${slug}`);
  }

  // Wait for Scalar, rather than the server-rendered loading title.
  const endpoints = page.locator('.docs-api .endpoint');
  await endpoints.first().waitFor({ state: 'attached' });
  await page.getByRole('heading', { name: 'Oxy REST API', exact: true }).waitFor();
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const row = page.locator('.docs-api .endpoint:visible').first();
    await row.scrollIntoViewIfNeeded();
    const paired = await row.evaluate((element) => {
      const method = element.querySelector('.endpoint-method')?.getBoundingClientRect();
      const path = element.querySelector('.endpoint-path')?.getBoundingClientRect();
      return (
        element instanceof HTMLButtonElement &&
        method &&
        path &&
        method.left > 0 &&
        method.right < path.left &&
        path.right < document.documentElement.clientWidth &&
        element.scrollWidth <= element.clientWidth + 1
      );
    });
    invariant(paired, `API method and path are misaligned at ${width}px`);
    await assertGlobalDocsChrome(page);
  }

  // Locale prefixes must resolve the REST viewer and select the matching tab on a narrow screen.
  await page.goto(`${origin}/es/developers/docs/api/`, { waitUntil: 'domcontentloaded' });
  await appMounted(page);
  await page.locator('.docs-api .endpoint').first().waitFor({ state: 'attached' });
  const apiTab = page.locator(
    'nav[aria-label="Documentation sections"] a[aria-current="page"][href="/es/developers/docs/api/"]',
  );
  await apiTab.waitFor();
  invariant(
    await apiTab.evaluate((tab) => {
      const viewport = tab.parentElement?.getBoundingClientRect();
      const bounds = tab.getBoundingClientRect();
      return viewport && bounds.left >= viewport.left - 1 && bounds.right <= viewport.right + 1;
    }),
    'the active API tab is outside its horizontal scroller',
  );
  await openRoute('/developers/docs/bloom/playground');
  await page.waitForURL(`${origin}/developers/docs/bloom/components/`);
  await page.getByPlaceholder('Search buttons, composers, calendars…').waitFor();

  await page.setViewportSize({ width: 1440, height: 1000 });
  await openRoute(`/developers/docs/bloom/${bloom.latestVersion}/getting-started/`);
  const articleInstall = page.locator('[data-docs-install]').first();
  await articleInstall.getByRole('tab', { name: 'pnpm', exact: true }).click();
  invariant(
    (await articleInstall.innerText()).includes('pnpm add @oxy.so/bloom'),
    'MDX install blocks must use the shared package manager switcher',
  );
  invariant(
    (await page.locator('main h1:visible').count()) === 1,
    'article duplicates the page title',
  );
  // A synced <Callout> renders as a note (Bloom's theme guide has one in every release since 1.0).
  await openRoute(`/developers/docs/bloom/${bloom.latestVersion}/theme/`);
  await page.getByRole('note').first().waitFor();

  for (const mode of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    // Finish the previous document before blocking scripts. Aborting a pending
    // import there triggers Vite's recovery reload during the next navigation.
    await page.evaluate((mode) => localStorage.setItem('theme', mode), mode);
    await page.goto('about:blank');
    await page.route('**/*.js', (route) => route.abort());
    await page.goto(`${origin}/developers/docs/bloom/components/`);
    const prepaint = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.className = 'docs-theme';
      probe.style.backgroundColor = 'color-mix(in srgb, var(--primary) 4%, var(--background))';
      document.body.appendChild(probe);
      return getComputedStyle(probe).backgroundColor;
    });
    await page.unroute('**/*.js');
    await page.reload();
    await appMounted(page);
    const cards = page.locator('[data-catalog-card]');
    await cards.first().waitFor();
    invariant((await cards.count()) >= 36, 'catalog omits existing Bloom compositions');
    await assertCurrentSidebarLink('/developers/docs/bloom/components/');
    const rail = await page.locator('[data-docs-navigation] aside').boundingBox();
    const article = await page.locator('main').boundingBox();
    invariant(
      rail && article && rail.x <= 1 && Math.abs(rail.x + rail.width - article.x) <= 1,
      'Bloom navigation should sit against the page edge and article column',
    );
    invariant(
      (await page.locator('main').evaluate((node) => getComputedStyle(node).backgroundColor)) ===
        prepaint,
      `${mode} catalog palette changes after JavaScript loads`,
    );
    const search = page.getByPlaceholder('Search buttons, composers, calendars…');
    await search.fill('composer loader');
    await page.locator('[data-catalog-card="composer-loader"]').waitFor();
    invariant((await cards.count()) === 1, 'catalog search does not filter visual examples');
    await page.locator('main').getByRole('link', { name: 'Composer loader', exact: true }).click();
    await page.getByRole('heading', { name: 'Preview', exact: true }).waitFor();
    await page.locator('main [data-bloom-composer-pill]').waitFor();
    await assertCurrentSidebarLink('/developers/docs/bloom/components/composer-loader/');
    invariant(
      (await page.locator('main .bloom-preview-fallback').count()) === 0,
      'catalog detail demo failed',
    );
    const example = page.locator('[data-docs-example]').first();
    await example.getByRole('tab', { name: 'Code', exact: true }).click();
    invariant(
      (await example.innerText()).includes('ComposerLoader'),
      'example code must document the rendered composer',
    );
    await example.getByRole('tab', { name: 'Preview', exact: true }).click();
    await page.locator('main [data-bloom-composer-pill]').waitFor();
    const install = page.locator('[data-docs-install]');
    await install.getByRole('tab', { name: 'bun', exact: true }).click();
    invariant(
      (await install.innerText()).includes('bun add @oxy.so/bloom'),
      'package-manager tab did not update the install command',
    );

    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await assertGlobalDocsChrome(page);
    }
    const navigationToggle = page.getByRole('button', {
      name: 'Documentation navigation',
      exact: true,
    });
    await navigationToggle.click();
    await page.getByPlaceholder('Quick search…').focus();
    await page.keyboard.press('Escape');
    invariant(
      (await navigationToggle.getAttribute('aria-expanded')) === 'false' &&
        (await navigationToggle.evaluate((button) => button === document.activeElement)),
      'Escape should close mobile navigation and return focus',
    );
    await navigationToggle.click();
    await page.getByPlaceholder('Quick search…').fill('Calendar');
    await page
      .locator('[data-docs-navigation] a[href="/developers/docs/bloom/components/calendar/"]')
      .click();
    await page.getByRole('heading', { name: 'Calendar', exact: true }).waitFor();
    invariant(
      (await navigationToggle.getAttribute('aria-expanded')) === 'false',
      'mobile navigation must close after selecting a search result',
    );
    await assertGlobalDocsChrome(page);
    await openRoute('/developers/docs/bloom/components/');
    await cards.first().waitFor();
    await assertGlobalDocsChrome(page);
    await search.fill('no-matching-component-xyz');
    await page.getByRole('heading', { name: 'No matching components' }).waitFor();
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await cards.first().waitFor();
  }

  invariant(pageErrors.length === 0, `browser page errors: ${pageErrors.join('; ')}`);
  console.info(
    '[docs-special-routes] global chrome, playgrounds, catalog previews/search, example tabs, install commands, mobile navigation, light/dark prepaint and responsive overflow passed',
  );
} finally {
  await context.close();
  await browser.close();
  preview.kill();
  await preview.exited;
}
