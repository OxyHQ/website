/**
 * /one in every language, in a browser, in every state the page has: the
 * default plan cards, annual billing, Family, Creator and Business. The text a
 * visitor can read (and the labels a screen reader announces) must not be the
 * English page's, apart from brand and plan names, and the figures must be
 * formatted for the language.
 *
 * It reads the production build through `vite preview`, as
 * `one-catalogue.browser.test.ts` does. Set `ONE_I18N_ORIGIN` to test a server
 * that is already running (for example `vite` in development).
 *
 * The site header and footer are not /one's: their menus are translated for
 * the languages that have a mirror (`src/data/navCopy.ts`) and are checked by
 * `nav-copy.test.ts`. Everything else on the page is.
 */
import { chromium, type Page } from 'playwright';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SUPPORTED_LOCALES, type Locale } from '../src/lib/i18n/types';
import { PERSONAL_PLANS_RESPONSE } from './fixtures/personal-plans';

const root = join(import.meta.dir, '..');
const external = process.env.ONE_I18N_ORIGIN;
let preview: ReturnType<typeof Bun.spawn> | undefined;
let origin = external ?? '';
if (!external) {
  const reserved = Bun.serve({ port: 0, fetch: () => new Response('reserved') });
  const port = reserved.port;
  reserved.stop(true);
  preview = Bun.spawn(
    ['bun', 'x', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: root, stdout: 'ignore', stderr: 'ignore' },
  );
  origin = `http://127.0.0.1:${port}`;
}

function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

/** Names, not words: they are the same in every language. */
const NAME =
  /^(?:Oxy(?: One(?: Free| Go| Pro| Max| Ultra)?| Console| Accounts)?|Alia(?: Go| Pro| Max| Ultra)?|Mention(?: Plus)?|Allo Plus|Inbosh Plus|Inbox Plus|Noted\+|Clarity Plus|Homiio Plus|Mercaria(?: Go| Plus| Ultra| Creator)?|Free\.?|Go|Pro|Max|Ultra|Plus|Plan|Boost|Deck|\d[\d.,\s]*)$/;

/** The words the catalogue API names its benefits with: no language but English may show them. */
const API_ENGLISH =
  /shared storage|monthly credits|credit-pack|credit pack|\bpercent\b|\bdiscount\b/i;

/**
 * A line that is the same as English and is correct there: the word is the
 * language's own. Each entry says why, and an unlisted line fails.
 */
const SAME_AS_ENGLISH: Partial<Record<Locale, readonly string[]>> = {
  // Spanish and Catalan write "Personal" and "Individual" as English does.
  es: ['Personal', 'Individual', 'Personal (individual)', 'Personal (individual).'],
  ca: [
    'Personal',
    'Mention Plus ("',
    'Individual',
    'Personal (individual)',
    'Personal (individual).',
  ],
  pt: ['Individual'],
  // German and Italian use "Credits" / "Creator" / "Business" as English does.
  de: ['Credits', 'Creator', 'Creator.', 'Business', 'Business.', 'Plan'],
  it: ['Creator', 'Creator.', 'Business', 'Business.', 'Plan'],
  // French writes "section" as English does.
  fr: ['section 23.6'],
};

interface Snapshot {
  lines: string[];
  lang: string;
  dir: string;
  title: string;
  description: string;
  h1: string;
  structuredData: string;
  prices: string[];
  credits: string[];
  offers: string[];
}

async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const lines: string[] = [];
    const inChrome = (element: Element | null) => !!element?.closest('header, footer');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.replace(/\s+/g, ' ').trim();
      const parent = node.parentElement;
      if (!text || !parent || inChrome(parent)) continue;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) continue;
      lines.push(text);
    }
    for (const element of document.querySelectorAll('[aria-label],[title],[alt],[placeholder]')) {
      if (inChrome(element)) continue;
      for (const attribute of ['aria-label', 'title', 'alt', 'placeholder']) {
        const value = element.getAttribute(attribute);
        if (value) lines.push(value);
      }
    }
    return {
      lines,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      title: document.title,
      description:
        document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
      h1: document.querySelector('h1')?.textContent ?? '',
      structuredData: [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((script) => script.textContent ?? '')
        .join('\n'),
      prices: [...document.querySelectorAll('[data-testid="one-tier-price"] .sr-only')].map(
        (node) => node.textContent ?? '',
      ),
      credits: [...document.querySelectorAll('[data-monthly-credits]')].map(
        (node) => node.textContent ?? '',
      ),
      offers: [...document.querySelectorAll('[data-one-offers] article li')].map(
        (node) => node.textContent ?? '',
      ),
    };
  });
}

/** The states a visitor can put the page in, each as the lines it shows. */
async function states(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  locale: Locale,
  { script = true }: { script?: boolean } = {},
): Promise<Record<string, Snapshot>> {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      // The document as it arrives: with the application's scripts blocked, what is
      // left is the prerendered HTML a crawler, a link preview or a slow phone reads.
      if (!script && url.pathname.endsWith('.js')) return route.abort();
      if (url.pathname.endsWith('/billing/personal-plans'))
        // The catalogue exactly as the production API sends it, English benefit names included:
        // the page must compose its own lines from the structure, in the reader's language.
        return route.fulfill({ json: PERSONAL_PLANS_RESPONSE });
      // The site's own backend is outside this test: abort it rather than let it hang.
      if (url.origin === origin && url.pathname.startsWith('/api/')) return route.abort();
      return url.origin === origin ? route.continue() : route.abort();
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${origin}${locale === 'en' ? '' : `/${locale}`}/one/`, {
      waitUntil: 'networkidle',
      timeout: 120_000,
    });
    await page.locator('[data-one-tiers]').first().waitFor({ timeout: 60_000 });
    if (!script) return { personal: await snapshot(page) };
    const dictionary = (await import(`../src/lib/i18n/locales/${locale}`)).default as {
      pricing: { annual: string };
      one: { family: string };
    };
    const out: Record<string, Snapshot> = {};
    out.personal = await snapshot(page);
    await page.getByText(dictionary.pricing.annual, { exact: true }).first().click();
    await page.getByText(dictionary.pricing.annual, { exact: true }).first().waitFor();
    out.annual = await snapshot(page);
    await page.getByText(dictionary.one.family, { exact: true }).first().click();
    await page.waitForTimeout(150);
    out.family = await snapshot(page);
    await page.locator('#pricing-tab-creator').click();
    await page.waitForTimeout(150);
    out.creator = await snapshot(page);
    await page.locator('#pricing-tab-business').click();
    await page.waitForTimeout(150);
    out.business = await snapshot(page);
    assert(errors.length === 0, `${locale}: page errors: ${errors.join(' | ')}`);
    return out;
  } finally {
    await page.close();
  }
}

let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
const failures: string[] = [];
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try {
      ready = (await fetch(origin)).ok;
    } catch {
      /* not listening yet */
    }
    if (!ready) await Bun.sleep(100);
  }
  assert(ready, 'the server did not start');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_EXECUTABLE || undefined,
    args: ['--no-sandbox'],
  });
  const english = await states(browser, 'en');
  const englishDocument = await states(browser, 'en', { script: false });
  for (const locale of SUPPORTED_LOCALES) {
    if (locale === 'en') continue;
    const found = await states(browser, locale);
    // A language with a mirror in this build (see `translationReady`) is also a prerendered
    // document: check it without the application, where English would be the crawler's first read.
    if (existsSync(join(root, 'dist', locale, 'one', 'index.html')))
      found.document = (await states(browser, locale, { script: false })).personal!;
    for (const [name, now] of Object.entries(found)) {
      const label = `${locale}/${name}`;
      const before = name === 'document' ? englishDocument.personal! : english[name]!;
      if (now.lang !== locale) failures.push(`${label}: <html lang> is ${now.lang}`);
      if (now.dir !== (locale === 'ar' ? 'rtl' : 'ltr'))
        failures.push(`${label}: dir is ${now.dir}`);
      for (const field of ['title', 'description', 'h1'] as const)
        if (now[field] === before[field]) failures.push(`${label}: ${field} is English`);
      // Structured data: the breadcrumb and the product speak this language and point at its URLs.
      if (!now.structuredData.includes(`https://oxy.so/${locale}/one/`))
        failures.push(`${label}: structured data does not use the ${locale} URL`);
      const seen = new Set(before.lines);
      const allowed = new Set(SAME_AS_ENGLISH[locale] ?? []);
      for (const line of new Set(now.lines)) {
        if (!seen.has(line) || NAME.test(line) || allowed.has(line)) continue;
        if (!/\p{L}{3,}/u.test(line)) continue;
        failures.push(`${label}: English text "${line}"`);
      }
      for (const line of new Set(now.lines))
        if (API_ENGLISH.test(line)) failures.push(`${label}: API English "${line}"`);
      // The catalogue's articles are on the page, so the check above had something to read.
      if (name === 'personal' && !now.offers.some((text) => /\d/.test(text)))
        failures.push(`${label}: the catalogue's benefits are not on the page`);
      // Figures follow the language's number format.
      if (name === 'personal') {
        const expectedPro = new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(29.99);
        if (!now.prices.includes(expectedPro))
          failures.push(`${label}: Pro price is not "${expectedPro}" (${now.prices.join(' | ')})`);
        const expectedCredits = new Intl.NumberFormat(locale).format(10000);
        if (!now.credits.some((text) => text.includes(expectedCredits)))
          failures.push(`${label}: credits are not formatted as "${expectedCredits}"`);
      }
    }
  }
} finally {
  await browser?.close();
  preview?.kill();
}
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`/one reads as its own language in all ${SUPPORTED_LOCALES.length - 1} other locales.`);
