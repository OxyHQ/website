import { appMounted } from './browser-handoff';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const reserved = Bun.serve({ port: 0, fetch: () => new Response('reserved') });
const port = reserved.port;
reserved.stop(true);
const preview = process.env.TEST_ORIGIN
  ? undefined
  : Bun.spawn(
      ['bunx', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
      { stdout: 'ignore', stderr: 'ignore' },
    );
const origin = process.env.TEST_ORIGIN || `http://127.0.0.1:${port}`;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_EXECUTABLE || undefined,
});
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {
      /* Preview starting. */
    }
    await Bun.sleep(100);
  }
  const CMS_ARTICLE = {
    _id: 'a'.repeat(24),
    slug: 'reset-password',
    title: 'Reset your password',
    summary: 'Set a new password for your Oxy account.',
    content:
      '## Steps\n\nOpen Security and choose a new password.\n\n## After that\n\nSign in again.',
    category: { _id: 'b'.repeat(24), slug: 'account', name: 'Account' },
    tags: [],
    featured: false,
    status: 'published',
    publishedAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-21T10:00:00.000Z',
    translatedLocales: [],
  };
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  let feedbackFails = false;
  const feedbackRequests: { slug: string; locale: string; token: string; helpful: boolean }[] = [];
  // The real embed is a third-party script that sends nothing from a test. This
  // stands in for it at its real URL: it records every call on the widget and
  // arrives only when `embedGate` opens, like a slow network would.
  const embedGate = Promise.withResolvers<void>();
  let embedRequests = 0;
  const EMBED_STUB = `window.OxySupport = {
    init: (config) => window.supportCalls.push(['init', {
      ...config,
      getAuthToken: typeof config.getAuthToken,
      onRequestSignIn: typeof config.onRequestSignIn,
    }]),
    update: (patch) => window.supportCalls.push(['update', patch]),
    destroy: () => window.supportCalls.push(['destroy']),
    startConversation: (draft) => window.supportCalls.push(['startConversation', draft]),
  };`;
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.href === 'https://api.gemies.ai/support/embed.js') {
      embedRequests++;
      await embedGate.promise;
      return route.fulfill({ contentType: 'text/javascript', body: EMBED_STUB });
    }
    if (url.pathname === '/api/help/feedback') {
      feedbackRequests.push(route.request().postDataJSON());
      return route.fulfill({
        status: feedbackFails ? 503 : 200,
        json: feedbackFails ? { error: 'Unavailable' } : { ok: true },
      });
    }
    // An article written in the CMS, the way the API serves it; a draft and an
    // unknown slug are the same 404.
    if (url.pathname === '/api/help' && url.searchParams.get('brief') === 'true') {
      const { content: _content, ...card } = CMS_ARTICLE;
      return route.fulfill({ json: { articles: [card], total: 1, page: 1, pages: 1 } });
    }
    if (url.pathname === `/api/help/${CMS_ARTICLE.slug}`)
      return route.fulfill({ json: CMS_ARTICLE });
    if (/^\/api\/help\/[^/]+$/.test(url.pathname) && url.pathname !== '/api/help/feedback') {
      return route.fulfill({ status: 404, json: { error: 'Help article not found' } });
    }
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/'))
      return route.fulfill({ status: 503, json: { error: 'Offline test' } });
    return route.continue();
  });
  await context.addInitScript(() => {
    (window as unknown as { supportCalls: unknown[][] }).supportCalls = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          (window as unknown as { copiedCode: string }).copiedCode = text;
        },
      },
    });
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${origin}/help/`);
  await appMounted(page);
  await page.locator('[data-help-center]').waitFor();
  assert.equal(await page.locator('main').count(), 1);
  assert.equal(await page.locator('h1').count(), 1);
  const composer = page.getByRole('textbox', { name: 'Ask Oxy support a question' });
  const send = page.getByRole('button', { name: 'Submit', exact: true });
  const supportCalls = (name: string) =>
    page.evaluate(
      (wanted) =>
        (window as unknown as { supportCalls: unknown[][] }).supportCalls
          .filter((call) => call[0] === wanted)
          .map((call) => call[1]),
      name,
    );
  const sentMessages = () => supportCalls('startConversation');
  const draftCleared = () =>
    page.waitForFunction(
      () =>
        document.querySelector<HTMLTextAreaElement>('[data-testid=help-composer-input]')?.value ===
        '',
    );
  assert.equal(await page.locator('[data-testid=help-composer]').count(), 1);

  // The human contact stays printed on the page, whatever the widget does.
  const email = page.locator('[data-support-email]');
  assert.equal(await email.textContent(), 'support@oxy.so');
  assert.equal(await email.getAttribute('href'), 'mailto:support@oxy.so');
  assert.equal(await email.isVisible(), true);
  // Nothing loads for a visitor who has not interacted with the page.
  assert.equal(embedRequests, 0);

  // A blocked/slow widget must leave the draft intact and never send it later.
  await page.clock.install();
  await composer.fill('Keep this draft if support is unavailable');
  assert.equal(new URL(page.url()).search, '');
  assert.equal(await page.locator('[data-help-result]').count(), 0);
  await send.click();
  await page.getByText('Opening support…').waitFor();
  assert.equal(await send.isDisabled(), true);
  assert.deepEqual(await sentMessages(), []);
  assert.equal(embedRequests, 1, 'the composer loads the widget on demand, from its real URL');
  await page.clock.fastForward(20_100);
  await page.getByRole('alert').waitFor();
  assert.equal(await composer.inputValue(), 'Keep this draft if support is unavailable');
  embedGate.resolve(); // the widget arrives after the composer gave up
  await page.waitForFunction(() => 'OxySupport' in window);
  await page.clock.resume();
  assert.deepEqual(await sentMessages(), []);
  await send.click();
  await draftCleared();
  assert.deepEqual(await sentMessages(), ['Keep this draft if support is unavailable']);

  // The widget was initialised once, for this page, in the page's language.
  const inits = (await supportCalls('init')) as {
    tenantId: string;
    apiBaseUrl: string;
    locale: string;
    clientContext: string;
    branding: { supportEmail: string };
  }[];
  assert.equal(inits.length, 1);
  assert.deepEqual(inits[0], {
    tenantId: 'oxy',
    apiBaseUrl: 'https://api.gemies.ai',
    locale: 'en',
    clientContext: '/help/',
    branding: { supportEmail: 'support@oxy.so' },
    getAuthToken: 'function',
    onRequestSignIn: 'function',
  });

  await composer.fill('I need help with my account.\nMy message stays private.');
  await send.click();
  await draftCleared();
  await composer.fill('A second question');
  await composer.press('Enter');
  await draftCleared();
  assert.deepEqual(await sentMessages(), [
    'Keep this draft if support is unavailable',
    'I need help with my account.\nMy message stays private.',
    'A second question',
  ]);
  assert.equal(await send.isDisabled(), true);
  assert.equal((await supportCalls('init')).length, 1);
  assert.equal(embedRequests, 1);

  // The AI composer's native mic dictates into the draft without submitting.
  await page.evaluate(() => {
    const fixture = window as unknown as {
      SpeechRecognition: unknown;
      supportRecognition: { onresult: ((event: unknown) => void) | null; stop: () => void };
    };
    fixture.SpeechRecognition = class {
      lang = '';
      interimResults = false;
      onresult: ((event: unknown) => void) | null = null;
      onerror = null;
      onend: (() => void) | null = null;
      start() {
        fixture.supportRecognition = this;
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    };
  });
  await page.getByRole('button', { name: 'Voice input', exact: true }).click();
  await page.evaluate(() => {
    const recognition = (
      window as unknown as {
        supportRecognition: { onresult: (event: unknown) => void; stop: () => void };
      }
    ).supportRecognition;
    recognition.onresult({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: 'A dictated support question' } }],
    });
    recognition.stop();
  });
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLTextAreaElement>('[data-testid=help-composer-input]')?.value ===
      'A dictated support question',
  );
  assert.equal((await sentMessages()).length, 3);

  // Article search is separate from the support composer, even while drafting.
  const articleSearch = page.getByPlaceholder('Search help articles…');
  await articleSearch.fill('Bitwarden');
  await page.waitForFunction(() => document.querySelectorAll('[data-help-result]').length === 2);
  assert.equal(new URL(page.url()).search, '?q=Bitwarden');
  assert.equal(await composer.inputValue(), 'A dictated support question');
  assert.equal((await sentMessages()).length, 3);
  await page.locator('#help-results [data-testid="searchTextInputClearBtn"]').click();
  await page.waitForFunction(
    () => !window.location.search && !document.querySelector('[data-help-result]'),
  );
  assert.equal(await articleSearch.inputValue(), '');
  assert.equal(await composer.inputValue(), 'A dictated support question');
  assert.equal((await sentMessages()).length, 3);

  await page.goto(`${origin}/help/?q=Bitwarden`);
  await appMounted(page);
  await page.waitForFunction(() => document.querySelectorAll('[data-help-result]').length === 2);
  assert.ok(
    (await page.locator('[data-help-result]').allTextContents()).some((text) =>
      text.includes('Change your password'),
    ),
  );
  await page.locator('[data-help-result][href*="change-password"]').click();
  await page.waitForURL('**/help/account/change-password/');
  await page.locator('[data-article-body] > h2').first().waitFor();
  assert.equal(await page.locator('h1').textContent(), 'Change your password');
  assert.equal(await page.locator('main').count(), 1);
  const feedback = page.locator('[data-help-article-footer]');
  await feedback.getByRole('button', { name: 'Yes', exact: true }).click();
  await feedback.getByText('Thanks for your feedback.').waitFor();
  assert.equal(feedbackRequests.length, 1);
  await page.reload();
  await appMounted(page);
  await feedback.getByText('Thanks for your feedback.').waitFor();
  assert.equal(
    await feedback.getByRole('button', { name: 'Yes', exact: true }).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(feedbackRequests.length, 1);
  feedbackFails = true;
  await feedback.getByRole('button', { name: 'No', exact: true }).click();
  await feedback.getByRole('alert').waitFor();
  assert.equal(
    await feedback.getByRole('button', { name: 'Yes', exact: true }).getAttribute('aria-pressed'),
    'true',
  );
  feedbackFails = false;
  await feedback.getByRole('button', { name: 'No', exact: true }).click();
  await feedback.getByText('Thanks for your feedback.').waitFor();
  assert.equal(
    await feedback.getByRole('button', { name: 'No', exact: true }).getAttribute('aria-pressed'),
    'true',
  );
  assert.ok(feedbackRequests.every((request) => request.token === feedbackRequests[0].token));
  assert.equal(await feedback.getByRole('heading', { name: 'Related articles' }).count(), 1);
  await page.getByRole('link', { name: 'View all articles', exact: true }).click();
  await page.locator('[data-help-result]').first().waitFor();
  // The repository's 17 articles and the one the CMS holds.
  // The CMS card arrives with its own request, after the repository's articles.
  await page.waitForFunction(() => document.querySelectorAll('[data-help-result]').length === 18);
  assert.equal(await page.locator('[data-help-result]').count(), 18);
  const assertArticleShareImage = async (path: string, product: string, prerendered = true) => {
    const image = `https://oxy.so/images/social/${product}.jpg?v=2`;
    const response = await page.goto(`${origin}${path}`);
    await appMounted(page);
    if (prerendered) {
      assert.ok(response && response.ok(), `${path}: expected prerendered HTML`);
      const html = await response.text();
      assert.ok(
        html.includes(`property="og:image" content="${image}"`),
        `${path}: prerendered OG image`,
      );
      assert.ok(
        html.includes(`name="twitter:image" content="${image}"`),
        `${path}: prerendered Twitter image`,
      );
    }
    await page.locator('[data-article-body] > h2').first().waitFor();
    assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), image);
    assert.equal(await page.locator('meta[name="twitter:image"]').getAttribute('content'), image);
  };
  // Help uses the manifesto's reading screen. Tutorial blocks, warning
  // callouts and code must remain in its prose column at every viewport.
  for (const [slug, product] of [
    ['account/add-recovery-email', 'accounts'],
    ['console/api-keys', 'console'],
    ['inbox/encryption', 'inbox'],
  ]) {
    await assertArticleShareImage(`/help/${slug}/`, product);
    assert.equal(await page.locator('meta[property="og:type"]').getAttribute('content'), 'article');
    assert.equal(await page.locator('nav[aria-label*="breadcrumb" i]').count(), 0);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        `${slug} / ${width}: overflow`,
      );
      const geometry = await page.locator('[data-article-body]').evaluate((body) => {
        const prose = body.querySelector(':scope > p')!.getBoundingClientRect();
        return [...body.querySelectorAll(':scope > div, :scope > pre')].map((node) => {
          const rect = node.getBoundingClientRect();
          return { left: rect.left - prose.left, right: rect.right - prose.right };
        });
      });
      assert.ok(
        geometry.every((rect) => Math.abs(rect.left) < 2 && Math.abs(rect.right) < 2),
        `${slug}: article furniture leaves prose column`,
      );
    }
    const tocLinks = await page
      .locator('[data-toc-rail] a[href^="#"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')!.slice(1)));
    assert.ok(tocLinks.length > 0);
    for (const id of tocLinks)
      assert.equal(await page.locator(`[data-article-body] [id="${id}"]`).count(), 1);
    if (slug === 'console/api-keys') {
      const expectedCode = readFileSync(
        new URL('../src/content/help/console/api-keys.mdx', import.meta.url),
        'utf8',
      ).match(/```ts\n([\s\S]*?)\n```/)![1];
      await page.getByRole('button', { name: 'Copy code', exact: true }).click();
      assert.equal(
        await page.evaluate(() => (window as unknown as { copiedCode: string }).copiedCode),
        expectedCode,
      );
      await page.getByRole('button', { name: 'Code copied', exact: true }).waitFor();
    }
  }
  const localeManifest = await fetch(`${origin}/prerendered-locales.json`);
  assert.ok(localeManifest.ok);
  const { prerendered } = (await localeManifest.json()) as { prerendered: string[] };
  await assertArticleShareImage(
    '/es/help/account/add-recovery-email/',
    'accounts',
    prerendered.includes('es'),
  );
  assert.ok((await page.locator('h1').textContent())?.includes('recuperación'));
  const legacyImage = await fetch(`${origin}/images/help-og/es/account/add-recovery-email.png`);
  assert.equal(legacyImage.status, 200);
  assert.equal(legacyImage.headers.get('content-type'), 'image/png');
  // An article written in the CMS is one more page of the help centre: the
  // same reading screen, votes and printed address, at its own one-segment URL.
  feedbackRequests.length = 0;
  await page.goto(`${origin}/help/${CMS_ARTICLE.slug}/`);
  await appMounted(page);
  await page.locator('[data-article-body] > h2').first().waitFor();
  assert.equal(await page.locator('h1').textContent(), 'Reset your password');
  assert.equal(await page.locator('main').count(), 1);
  assert.ok((await page.locator('[data-article-body]').textContent())?.includes('Open Security'));
  const cmsFooter = page.locator('[data-help-article-footer]');
  assert.equal(await cmsFooter.locator('[data-support-email]').textContent(), 'support@oxy.so');
  assert.equal(await cmsFooter.locator('[data-support-email]').isVisible(), true);
  await cmsFooter.getByRole('button', { name: 'Yes', exact: true }).click();
  await cmsFooter.getByText('Thanks for your feedback.').waitFor();
  assert.deepEqual(
    feedbackRequests.map(({ slug, locale, helpful }) => ({ slug, locale, helpful })),
    [{ slug: 'reset-password', locale: 'en', helpful: true }],
  );
  assert.equal(
    await page.locator('link[rel="canonical"]').getAttribute('href'),
    'https://oxy.so/help/reset-password/',
  );
  // An MDX article prints the address too.
  await page.goto(`${origin}/help/account/change-password/`);
  await appMounted(page);
  const mdxFooter = page.locator('[data-help-article-footer]');
  assert.equal(await mdxFooter.locator('[data-support-email]').textContent(), 'support@oxy.so');
  assert.equal(await mdxFooter.locator('[data-support-email]').isVisible(), true);
  await page.goto(`${origin}/help/no-such-article/`);
  await appMounted(page);
  await page.getByRole('heading', { name: '404 — Page not found', exact: true }).waitFor();
  assert.ok(
    (await page.locator('meta[name="robots"]').getAttribute('content'))?.includes('noindex'),
  );
  await page.goto(`${origin}/help/`);
  await appMounted(page);
  await page.locator('[data-help-topic="inbox"]').click();
  await page.locator('[data-help-result]').first().waitFor();
  assert.equal(await page.locator('[data-help-result]').count(), 3);
  assert.ok(
    (
      await page
        .locator('[data-help-result]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    ).every((href) => href?.includes('/inbox/')),
  );
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await page.goto(`${origin}/help/?q=no-such-help-article-98765`);
  await appMounted(page);
  await page.getByText('No articles found. Try another search or clear the filters.').waitFor();
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await page.goto(`${origin}/es/help/?q=recuperacion`);
  await appMounted(page);
  await page.locator('[data-help-result]').first().waitFor();
  assert.ok(
    (await page.locator('[data-help-result]').allTextContents()).some((text) =>
      text.includes('recuperación'),
    ),
  );
  for (const theme of ['light', 'dark']) {
    await page.addInitScript((mode) => localStorage.setItem('theme', mode), theme);
    await page.goto(`${origin}/help/`);
    await appMounted(page);
    await page.locator('[data-help-center]').waitFor();
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        `${theme} / ${width}: overflow`,
      );
    }
  }
  // The scoped photo palette must exist before React, not just after its JS loads.
  const before = await context.newPage();
  await before.route('**/*.js', (route) => route.abort());
  await before.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await before.goto(`${origin}/help/`);
  const prepaint = await before.evaluate(() => {
    return ['help-theme', 'help-photo-theme'].map((className) => {
      const probe = document.createElement('div');
      probe.className = className;
      document.body.appendChild(probe);
      const css = getComputedStyle(probe);
      return ['--background', '--foreground', '--primary', '--color-primary'].map((token) =>
        css.getPropertyValue(token).trim(),
      );
    });
  });
  const painted = await page.evaluate(() =>
    ['help-theme', 'help-photo-theme'].map((className) => {
      const css = getComputedStyle(document.querySelector(`.${className}`)!);
      return ['--background', '--foreground', '--primary', '--color-primary'].map((token) =>
        css.getPropertyValue(token).trim(),
      );
    }),
  );
  assert.ok(prepaint.flat().every(Boolean));
  assert.deepEqual(prepaint, painted);
  assert.deepEqual(errors, []);
  console.log(
    'Help browser checks passed: Bloom composer, Gemies Support handoff, timeout/retry, printed support email, topics, links, locale, responsive layout, prepaint palette.',
  );
} finally {
  await browser.close();
  preview?.kill();
}
