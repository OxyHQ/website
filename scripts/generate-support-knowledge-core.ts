/**
 * Writes `server/data/supportKnowledgeCore.generated.ts`: the words of the
 * support knowledge feed's curated core, copied out of the site's own
 * dictionaries and product lists, because the server cannot import `src/`.
 *
 * What to copy is `server/data/supportKnowledgeCoreSpec.ts`. Nothing is written
 * by hand: `scripts/support-knowledge-core.test.ts` builds the same output in
 * memory and fails when the committed file differs, so a changed sentence or a
 * new product on the site shows up as a red test until this runs again:
 *
 *   bun scripts/generate-support-knowledge-core.ts
 */
import { writeFileSync } from 'node:fs';
import { NAV_COPY } from '../src/data/navCopy';
import { technologiesNavFallbackItems } from '../src/data/content';
import { PRODUCT_SITES } from '../src/data/productSites';
import { SUPPORT_EMAIL as SITE_SUPPORT_EMAIL } from '../src/lib/support';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import {
  LANGUAGE_NEUTRAL_KEYS,
  PRODUCT_EXTRA_KEYS,
  PRODUCT_IDS_BY_NAME,
  PRODUCT_PATHS,
  PRODUCT_TAGLINES,
  PRODUCTS_FALLBACK_PATH,
  SUPPORT_EMAIL,
  specKeys,
} from '../server/data/supportKnowledgeCoreSpec';

export interface GeneratedCoreProduct {
  id: string;
  name: string;
  /** The product's own site, when it has one. */
  site: string | null;
  /** Its page on oxy.so. */
  path: string;
  /** The dictionary key of the sentence the site carries for it, when it carries one. */
  descriptionKey: string | null;
}

export interface GeneratedCore {
  products: GeneratedCoreProduct[];
  /**
   * Dictionary key to text, per locale. English has every key; another locale
   * has only the keys it really translates (a key left out reads as English).
   */
  texts: Record<string, Record<string, string>>;
}

const OUTPUT = new URL('../server/data/supportKnowledgeCore.generated.ts', import.meta.url);

function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function productId(name: string): string {
  return PRODUCT_IDS_BY_NAME[name] ?? slugify(name);
}

/** A bare origin is published with the slash the site answers with. */
function externalSite(href: string): string | null {
  if (!/^https?:\/\//.test(href)) return null;
  return /^https?:\/\/[^/?#]+$/.test(href) ? `${href}/` : href;
}

function buildProducts(): GeneratedCoreProduct[] {
  const byId = new Map<string, GeneratedCoreProduct>();
  const taglineKey = (english: string | undefined): string | null => {
    if (!english) return null;
    const key = NAV_COPY[english];
    if (!key) throw new Error(`"${english}" has no entry in NAV_COPY (src/data/navCopy.ts)`);
    return `nav.${key}`;
  };

  for (const item of technologiesNavFallbackItems) {
    const id = productId(item.title);
    byId.set(id, {
      id,
      name: item.title,
      site: externalSite(item.href),
      path: PRODUCT_PATHS[id] ?? PRODUCTS_FALLBACK_PATH,
      descriptionKey: taglineKey(item.description),
    });
  }
  // The products with a site of their own (`PRODUCT_SITES`) win on the address and
  // add the ones the navigation list leaves out.
  for (const site of PRODUCT_SITES) {
    const id = productId(site.name);
    const known = byId.get(id);
    if (known) {
      known.site = site.url;
    } else {
      byId.set(id, {
        id,
        name: site.name,
        site: site.url,
        path: PRODUCT_PATHS[id] ?? PRODUCTS_FALLBACK_PATH,
        descriptionKey: taglineKey(PRODUCT_TAGLINES[id]),
      });
    }
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function lookup(dictionary: unknown, key: string): string | undefined {
  let node: unknown = dictionary;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export async function buildCore(): Promise<GeneratedCore> {
  if (SUPPORT_EMAIL !== SITE_SUPPORT_EMAIL) {
    throw new Error(`the spec's ${SUPPORT_EMAIL} is not the site's ${SITE_SUPPORT_EMAIL}`);
  }
  const products = buildProducts();
  const keys = new Set(specKeys());
  for (const product of products) {
    if (product.descriptionKey) keys.add(product.descriptionKey);
  }
  for (const [id, list] of Object.entries(PRODUCT_EXTRA_KEYS)) {
    if (!products.some((product) => product.id === id)) {
      throw new Error(`PRODUCT_EXTRA_KEYS names "${id}", which is not in the site's product list`);
    }
    for (const key of list) keys.add(key);
  }

  const english = (await import('../src/lib/i18n/locales/en')).default;
  const texts: GeneratedCore['texts'] = {};
  for (const locale of [...SUPPORTED_LOCALES].sort()) {
    const dictionary =
      locale === 'en' ? english : (await import(`../src/lib/i18n/locales/${locale}`)).default;
    const own: Record<string, string> = {};
    for (const key of [...keys].sort()) {
      const source = lookup(english, key);
      if (source === undefined) throw new Error(`the English dictionary has no "${key}"`);
      const value = lookup(dictionary, key);
      // A locale that has not translated a key carries the English sentence
      // (most dictionaries spread `en`): it is English, so it is not listed.
      // A name the same in every language is listed everywhere.
      if (locale === 'en' || LANGUAGE_NEUTRAL_KEYS.has(key)) own[key] = value ?? source;
      else if (value !== undefined && value !== source) own[key] = value;
    }
    texts[locale] = own;
  }
  return { products, texts };
}

/** The file's exact bytes. */
export function renderCore(core: GeneratedCore): string {
  return `/**
 * GENERATED by scripts/generate-support-knowledge-core.ts: do not edit.
 * The words of the support knowledge feed's curated core, copied from the
 * site's dictionaries and product lists (see supportKnowledgeCoreSpec.ts).
 */

export interface GeneratedCoreProduct {
  id: string;
  name: string;
  site: string | null;
  path: string;
  descriptionKey: string | null;
}

export const CORE_PRODUCTS: readonly GeneratedCoreProduct[] = ${JSON.stringify(core.products, null, 2)};

export const CORE_TEXTS: Readonly<Record<string, Readonly<Record<string, string>>>> = ${JSON.stringify(core.texts, null, 2)};
`;
}

if (import.meta.main) {
  writeFileSync(OUTPUT, renderCore(await buildCore()));
  console.log(`wrote ${OUTPUT.pathname}`);
}
