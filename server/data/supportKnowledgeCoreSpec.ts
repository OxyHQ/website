/**
 * What the curated core of the support knowledge feed is made of
 * (`services/supportKnowledge.ts`, `docs/SUPPORT-KNOWLEDGE.md`).
 *
 * Nothing here is prose. Every sentence of a core document is a KEY into the
 * site's own dictionaries (`src/lib/i18n/locales/*`), so the words are the ones
 * oxy.so shows, in the languages it shows them in, and a sentence nobody wrote
 * cannot get in. `scripts/generate-support-knowledge-core.ts` reads those keys
 * and writes `supportKnowledgeCore.generated.ts`, which the server reads (the
 * server cannot import `src/`); `scripts/support-knowledge-core.test.ts` fails
 * when the committed copy no longer matches the dictionaries.
 *
 * A literal (`{ text }`) is only ever language-neutral: a brand name, an e-mail
 * address or a URL.
 */

/** One piece of a core document: a dictionary key, or a language-neutral literal. */
export type CorePart =
  | {
      key: string /** Language-neutral text appended to the localized sentence. */;
      append?: string;
    }
  | { text: string };

export interface CoreDocSpec {
  /** `core:<slug>`: stable, never reused. */
  id: string;
  /** The page on oxy.so the document is about. */
  path: string;
  title: CorePart;
  summary: CorePart;
  /** Paragraphs, in order. */
  content: readonly CorePart[];
  tags: readonly string[];
}

/** The help centre, the status page and the team's address, as the site gives them. */
export const SUPPORT_EMAIL = 'support@oxy.so';
export const HELP_CENTRE_PATH = '/help/';
export const STATUS_PATH = '/status/';

/**
 * The documents that are not about one product. The company and the mission are
 * the site's home page copy and its Frequently asked questions.
 */
export const CORE_DOCS: readonly CoreDocSpec[] = [
  {
    id: 'core:oxy',
    path: '/',
    title: { key: 'home.seoTitle' },
    summary: { key: 'home.heroCompanyParagraph' },
    content: [
      { key: 'home.heroCompanyParagraph' },
      { key: 'home.seoDescription' },
      { key: 'home.heroTitleDefault' },
      { key: 'company.seoDescription' },
      { key: 'home.faq1Question' },
      { key: 'home.faq1Answer' },
      { key: 'home.faq2Question' },
      { key: 'home.faq2Answer' },
      { key: 'home.faq4Question' },
      { key: 'home.faq4Answer' },
      { key: 'home.faq5Question' },
      { key: 'home.faq5Answer' },
      { key: 'home.faq9Question' },
      { key: 'home.faq9Answer' },
      { key: 'footer.trademarks' },
    ],
    tags: ['oxy', 'company', 'mission', 'about'],
  },
  {
    id: 'core:account',
    path: '/commons/',
    title: { key: 'one.accountTitle' },
    summary: { key: 'home.faq6Answer' },
    content: [
      { key: 'home.faq6Question' },
      { key: 'home.faq6Answer' },
      { key: 'home.commonsTitle' },
      { key: 'home.commonsDescription' },
      { key: 'home.commonsDetails' },
      { key: 'home.faq7Question' },
      { key: 'home.faq7Answer' },
      { key: 'home.faq8Question' },
      { key: 'home.faq8Answer' },
    ],
    tags: ['oxy account', 'oxy id', 'sign in', 'commons'],
  },
  {
    id: 'core:oxy-one',
    path: '/one/',
    title: { key: 'one.title' },
    summary: { key: 'one.seoDescription' },
    content: [
      { key: 'one.lead' },
      { key: 'one.seoDescription' },
      { key: 'pricingHub.faqPlanQuestion' },
      { key: 'pricingHub.faqPlanAnswer' },
      { key: 'pricingHub.faqCreditsQuestion' },
      { key: 'pricingHub.faqCreditsAnswer' },
      { key: 'pricingHub.faqBillingQuestion' },
      { key: 'pricingHub.faqBillingAnswer' },
      { key: 'pricingHub.faqGemiesPlansQuestion' },
      { key: 'pricingHub.faqGemiesPlansAnswer' },
    ],
    tags: ['oxy one', 'plans', 'pricing', 'credits', 'billing'],
  },
  {
    // The published answer to "is the code available, and under what licence?": the support assistant
    // answers that question, in any language, with exactly this (`docs/SUPPORT-KNOWLEDGE.md`).
    id: 'core:licensing',
    path: '/',
    title: { key: 'home.faq4Question' },
    summary: { key: 'home.faq4Answer' },
    content: [{ key: 'home.faq4Answer' }],
    tags: ['code', 'licence', 'license', 'source code', 'github'],
  },
  {
    // The published answer to "how does Oxy earn money?", which is also what it says about advertising:
    // the revenue sources, and the business page that explains them.
    id: 'core:earnings',
    path: '/transparency/business/',
    title: { key: 'home.faq2Question' },
    summary: { key: 'home.faq2Answer' },
    content: [{ key: 'home.faq2Answer' }],
    tags: ['earnings', 'revenue', 'money', 'business model', 'pricing'],
  },
  {
    id: 'core:products',
    path: '/apps/',
    title: { key: 'nav.allProducts' },
    summary: { key: 'appsPage.seoDescription' },
    // The list itself (every product with its own site) is appended from the
    // generated product list: names and addresses, in no language.
    content: [{ key: 'appsPage.seoDescription' }],
    tags: ['products', 'apps', 'ecosystem'],
  },
  {
    id: 'core:contact',
    path: HELP_CENTRE_PATH,
    title: { key: 'help.contactCtaButton' },
    summary: { key: 'help.seoDescription' },
    content: [
      { key: 'help.seoDescription' },
      { key: 'help.contactCtaButton', append: `: ${SUPPORT_EMAIL}` },
      { key: 'nav.helpCenter', append: `: https://oxy.so${HELP_CENTRE_PATH}` },
      { key: 'nav.statusPage', append: `: https://oxy.so${STATUS_PATH}` },
      { key: 'nav.statusDesc' },
    ],
    tags: ['support', 'contact', 'help', 'status'],
  },
];

/**
 * Products whose id is not the slug of their name in the site's product list
 * (`technologiesNavFallbackItems`, `PRODUCT_SITES`).
 */
export const PRODUCT_IDS_BY_NAME: Readonly<Record<string, string>> = {
  'Inbosh by Oxy': 'inbosh',
  Inbosh: 'inbosh',
  'Astro Browser': 'astro',
  'Wholesale by Mercaria': 'mercaria-wholesale',
};

/**
 * The page a product has on oxy.so, where it has one of its own (`src/App.tsx`).
 * Any other product is introduced on the apps directory, which exists.
 */
export const PRODUCT_PATHS: Readonly<Record<string, string>> = {
  mention: '/mention/',
  inbosh: '/inbox/',
  astro: '/astro/',
  peable: '/peable/',
  homiio: '/homiio/',
  mercaria: '/mercaria/',
  faircoin: '/faircoin/',
  fairwallet: '/faircoin/wallet/',
  tnp: '/tnp/',
  horizon: '/horizon/',
};
export const PRODUCTS_FALLBACK_PATH = '/apps/';

/**
 * A product the footer lists (`PRODUCT_SITES`) that the navigation list does
 * not, with the sentence the site's catalogue carries for it (`NAV_COPY` maps
 * that English sentence to its translations). A product with no sentence on the
 * site gets none here.
 */
export const PRODUCT_TAGLINES: Readonly<Record<string, string>> = {
  syra: 'Music, artists and live',
};

/**
 * More sentences the site already has about a product, as dictionary keys:
 * its home page captions, its product page and the AI page.
 */
export const PRODUCT_EXTRA_KEYS: Readonly<Record<string, readonly string[]>> = {
  // What Mention is, not what it is licensed under: the licence has its own document (`core:licensing`).
  // "A source-available social network" (`products.mentionDescription`) was the product's card line, and a
  // model describing Mention in a language the site has not translated turned "source-available" into
  // "open source" (production evaluation, 2027-01-02).
  mention: ['mentionPage.faq1Answer', 'home.appCaptions.mention'],
  allo: ['products.alloDescription', 'home.appCaptions.allo'],
  gemies: ['ai.gemiesBody', 'home.appCaptions.gemies', 'pricingHub.faqGemiesPlansAnswer'],
  homiio: ['home.appCaptions.homiio'],
  mercaria: ['home.appCaptions.mercaria'],
  inbosh: ['home.appCaptions.inbox'],
  astro: ['home.appCaptions.astro'],
  'mercaria-wholesale': ['home.appCaptions.wholesale'],
  faircoin: ['home.faircoinDescription', 'home.appCaptions.faircoin'],
};

/**
 * Keys whose text is a name, the same in every language: they carry no evidence
 * of a translation either way, so the generator copies them into every locale and
 * the document's language is decided by its other keys.
 */
export const LANGUAGE_NEUTRAL_KEYS: ReadonlySet<string> = new Set([
  'one.title',
  'home.commonsTitle',
  'home.seoTitle',
]);

/** Every dictionary key the spec names (products' keys are added by the generator). */
export function specKeys(): string[] {
  const keys = new Set<string>();
  const add = (part: CorePart): void => {
    if ('key' in part) keys.add(part.key);
  };
  for (const doc of CORE_DOCS) {
    add(doc.title);
    add(doc.summary);
    for (const part of doc.content) add(part);
  }
  for (const list of Object.values(PRODUCT_EXTRA_KEYS)) for (const key of list) keys.add(key);
  return [...keys].sort();
}
