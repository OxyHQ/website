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
 * The shared header, mega-menu and footer are part of the page and are read
 * too, on the desktop layout and in the opened mobile menu.
 */
import { chromium, type Page } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SUPPORTED_LOCALES, type Locale } from '../src/lib/i18n/types';
import { parseInlineMarkup } from '../src/lib/inlineMarkup';
import { dictionary, flatten } from './i18n-test-helpers';
import { PERSONAL_PLANS_RESPONSE } from './fixtures/personal-plans';

const root = join(import.meta.dir, '..');
/**
 * The product list the menus are built from. The site's API is outside this test,
 * but the menus read their app descriptions from it (`publicAppListing` rewrites
 * several), so the test serves a copy of the CMS records, including one product for
 * each rewrite, and the menus are read as a visitor sees them.
 */
const NAV_PRODUCTS = readFileSync(join(root, 'scripts/fixtures/nav-products.json'), 'utf8');

async function routeNavProducts(route: import('playwright').Route): Promise<boolean> {
  const url = new URL(route.request().url());
  if (!url.pathname.endsWith('/products') || url.searchParams.get('surface') !== 'nav')
    return false;
  await route.fulfill({ contentType: 'application/json', body: NAV_PRODUCTS });
  return true;
}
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
  /^(?:Oxy(?: One(?: Free| Go| Pro| Max| Ultra)?| Console| Accounts| AI| Inference)?|OxyOS|Oxy OS|Alia(?: Go| Pro| Max| Ultra| Models)?|Mention(?: Plus)?|Allo(?: Plus)?|Inbosh(?: Plus| by Oxy)?|Inbox Plus|Noted\+?|Clarity(?: Plus)?|Homiio(?: Plus)?|Mercaria(?: Go| Plus| Ultra| Creator)?|Commons|Bloom(?: UI)?|Nilo|Atlas|Astro(?: Browser)?|Gemies|Kaana|FairCoin(?: Explorer)?|FAIRWallet|Peable|Horizon|TNP|Moovo|Codea|Syra|Willo|LLMs|RSS|Free\.?|Go|Pro|Max|Ultra|Plus|Plan|Boost|Deck|(?:[A-Z]{3}\s)?\d[\d.,\s]*)$/;

/** The words the catalogue API names its benefits with: no language but English may show them. */
const API_ENGLISH =
  /shared storage|monthly credits|credit-pack|credit pack|\bpercent\b|\bdiscount\b/i;

/**
 * Text that is the same as English because the language's own dictionary says
 * so is not a leak: `one-i18n.test.ts` and `chrome-i18n.test.ts` hold every such
 * value to an explicit, justified list. A paragraph is read as the pieces the
 * page renders it in (bold lead-in, link, text between).
 */
function ownTexts(values: Iterable<string>): Set<string> {
  const texts = new Set<string>();
  for (const value of values) {
    texts.add(value);
    for (const segment of parseInlineMarkup(value)) texts.add(segment.text.trim());
  }
  return texts;
}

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
  /** The detail card of each plan: its name, the amount and the period printed beside it. */
  cards: { name: string; price: string; period: string }[];
}

async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const lines: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.replace(/\s+/g, ' ').trim();
      const parent = node.parentElement;
      if (!text || !parent) continue;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) continue;
      lines.push(text);
    }
    for (const element of document.querySelectorAll('[aria-label],[title],[alt],[placeholder]')) {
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
      cards: [...document.querySelectorAll('[data-one-offers] article')].map((card) => {
        const price = card.querySelector('[data-testid="one-price"]');
        return {
          name: card.querySelector('h2, h3')?.textContent?.trim() ?? '',
          price: price?.textContent?.trim() ?? '',
          period: price?.nextElementSibling?.textContent?.trim() ?? '',
        };
      }),
    };
  });
}

/**
 * The catalogue lists each paid plan twice (monthly and annual offers under one name).
 * Each plan has one detail card, and its amount is followed by the period it bills on.
 */
function checkOfferCards(
  label: string,
  now: Snapshot,
  billing: 'monthly' | 'annual',
  locale: Locale,
  dict: { one: { monthly: string; yearly: string } },
): string[] {
  const problems: string[] = [];
  const names = now.cards.map((card) => card.name);
  const expected = ['Oxy One Free', 'Oxy One Go', 'Oxy One Pro', 'Oxy One Max', 'Oxy One Ultra'];
  if (JSON.stringify(names) !== JSON.stringify(expected))
    problems.push(`${label}: detail cards are ${names.join(' | ')}, not each plan once`);
  const money = (amount: number) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: 'code',
    }).format(amount);
  const amounts =
    billing === 'monthly' ? [15, 29.99, 99, 400].map(money) : [144, 287.9, 950.4, 3840].map(money);
  const period = billing === 'monthly' ? dict.one.monthly : dict.one.yearly;
  const paid = now.cards.filter((card) => card.price);
  if (paid.length !== amounts.length)
    problems.push(`${label}: ${paid.length} priced detail cards, expected ${amounts.length}`);
  paid.forEach((card, index) => {
    if (card.price !== amounts[index])
      problems.push(`${label}: ${card.name} is "${card.price}", expected "${amounts[index]}"`);
    if (card.period !== period)
      problems.push(
        `${label}: ${card.name} ${card.price} is labelled "${card.period}", not "${period}"`,
      );
  });
  return problems;
}

/** Every top-level menu of the header, opened in turn, as one snapshot. */
async function openMenus(page: Page): Promise<Snapshot> {
  const merged = await snapshot(page);
  const triggers = page.locator('header [aria-haspopup], header [aria-expanded]');
  for (let index = 0; index < Math.min(await triggers.count(), 12); index++) {
    const trigger = triggers.nth(index);
    if (!(await trigger.isVisible())) continue;
    await trigger.hover({ timeout: 3000 }).catch(() => undefined);
    await page.waitForTimeout(250);
    merged.lines.push(...(await snapshot(page)).lines);
  }
  await page.mouse.move(700, 600);
  return merged;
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
    await page.route('**/*', async (route) => {
      if (await routeNavProducts(route)) return;
      const url = new URL(route.request().url());
      // The document as it arrives: with the application's scripts blocked, what is
      // left is the prerendered HTML a crawler, a link preview or a slow phone reads.
      if (!script && url.pathname.endsWith('.js')) return route.abort();
      if (url.pathname.endsWith('/billing/personal-plans'))
        return route.fulfill({
          // The catalogue exactly as the production API sends it, English benefit names
          // included: the page must compose its own lines in the reader's language.
          json: PERSONAL_PLANS_RESPONSE,
        });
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
    out.menus = await openMenus(page);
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

/** The opened menu of the narrow layout, which is a different surface from the desktop header. */
async function mobileMenu(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  locale: Locale,
): Promise<Snapshot> {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*', async (route) => {
      if (await routeNavProducts(route)) return;
      const url = new URL(route.request().url());
      if (url.origin === origin && url.pathname.startsWith('/api/')) return route.abort();
      return url.origin === origin ? route.continue() : route.abort();
    });
    await page.goto(`${origin}${locale === 'en' ? '' : `/${locale}`}/one/`, {
      waitUntil: 'networkidle',
      timeout: 120_000,
    });
    const names = ((await dictionary(locale)) as { common: { openMenu: string } }).common;
    await page.getByRole('button', { name: names.openMenu }).first().click();
    await page.waitForTimeout(300);
    return await snapshot(page);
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
  const englishDict = (await dictionary('en')) as { one: { monthly: string; yearly: string } };
  failures.push(
    ...checkOfferCards('en/personal', english.personal!, 'monthly', 'en', englishDict),
    ...checkOfferCards('en/annual', english.annual!, 'annual', 'en', englishDict),
  );
  // The prerendered documents exist only in a build; a development server has none.
  const documents = !external && existsSync(join(root, 'dist', 'one', 'index.html'));
  const englishDocument = documents ? await states(browser, 'en', { script: false }) : undefined;
  english.mobileMenu = await mobileMenu(browser, 'en');
  for (const locale of SUPPORTED_LOCALES) {
    if (locale === 'en') continue;
    const found = await states(browser, locale);
    found.mobileMenu = await mobileMenu(browser, locale);
    const own = ownTexts(flatten(await dictionary(locale)).values());
    // A language with a mirror in this build (see `translationReady`) is also a prerendered
    // document: check it without the application, where English would be the crawler's first read.
    if (documents && existsSync(join(root, 'dist', locale, 'one', 'index.html')))
      found.document = (await states(browser, locale, { script: false })).personal!;
    for (const [name, now] of Object.entries(found)) {
      const label = `${locale}/${name}`;
      const before = name === 'document' ? englishDocument!.personal! : english[name]!;
      if (now.lang !== locale) failures.push(`${label}: <html lang> is ${now.lang}`);
      if (now.dir !== (locale === 'ar' ? 'rtl' : 'ltr'))
        failures.push(`${label}: dir is ${now.dir}`);
      for (const field of ['title', 'description', 'h1'] as const)
        if (now[field] === before[field]) failures.push(`${label}: ${field} is English`);
      // The menu really opened: the narrow layout lists its sections in this language.
      if (name === 'mobileMenu') {
        const { nav } = (await dictionary(locale)) as { nav: { resources: string } };
        if (!now.lines.includes(nav.resources))
          failures.push(`${label}: the opened menu does not list "${nav.resources}"`);
      }
      // Structured data: the breadcrumb and the product speak this language and point at its URLs.
      if (!now.structuredData.includes(`https://oxy.so/${locale}/one/`))
        failures.push(`${label}: structured data does not use the ${locale} URL`);
      const seen = new Set(before.lines);
      for (const line of new Set(now.lines)) {
        if (!seen.has(line) || NAME.test(line) || own.has(line)) continue;
        if (!/\p{L}{3,}/u.test(line)) continue;
        failures.push(`${label}: English text "${line}"`);
      }
      for (const line of new Set(now.lines))
        if (API_ENGLISH.test(line)) failures.push(`${label}: API English "${line}"`);
      // The catalogue's articles are on the page, so the checks above had something to read.
      if (name === 'personal' && !now.offers.some((text) => /\p{N}/u.test(text)))
        failures.push(`${label}: the catalogue's benefits are not on the page`);
      if (name === 'personal' || name === 'annual')
        failures.push(
          ...checkOfferCards(
            label,
            now,
            name === 'annual' ? 'annual' : 'monthly',
            locale,
            (await dictionary(locale)) as { one: { monthly: string; yearly: string } },
          ),
        );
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
