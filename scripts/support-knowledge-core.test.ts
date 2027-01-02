import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { buildCoreDocs } from '../server/data/supportKnowledgeCore';
import { COMPANY_DOCUMENT_PATHS, PAGE_PATHS } from '../server/data/supportKnowledgePaths';
import {
  PRODUCT_PATHS,
  PRODUCTS_FALLBACK_PATH,
  CORE_DOCS,
} from '../server/data/supportKnowledgeCoreSpec';
import { CORE_PRODUCTS, CORE_TEXTS } from '../server/data/supportKnowledgeCore.generated';
import { KNOWLEDGE_LOCALES, knowledgeUrl } from '../server/services/supportKnowledgeText';
import { technologiesNavFallbackItems } from '../src/data/content';
import { PRODUCT_SITES } from '../src/data/productSites';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import { buildLocalizedSeoUrl } from '../src/lib/seoUrl';
import { TRANSPARENCY_DOCUMENTS } from '../src/lib/transparency';
import { buildCore, renderCore } from './generate-support-knowledge-core';

/* The curated core of the support knowledge feed (`docs/SUPPORT-KNOWLEDGE.md`):
   its words are copied from the site, it says nothing the owner's rules forbid,
   and it names every product the site lists. The live documents (help, newsroom,
   products, pages, legal) are pinned by `server/services/supportKnowledge.test.ts`. */

/** What Oxy never says about itself: no founding year, no "open source", no "ad-free" (any language the core is in). */
const FORBIDDEN =
  /open[- ]?source|ad[- ]free|no ads|sin anuncios|sense anuncis|werbefrei|sans publicit|senza pubblicit|c[oó]digo abierto|codi obert|2012/i;

const corpus = (): { where: string; text: string }[] =>
  KNOWLEDGE_LOCALES.flatMap((locale) =>
    buildCoreDocs(locale).map((doc) => ({
      where: `${doc.id} (${locale})`,
      text: [doc.title, doc.summary, doc.content, doc.tags.join(' ')].join('\n'),
    })),
  );

describe('the generated words', () => {
  test('are what the site dictionaries and product lists say today', async () => {
    const committed = readFileSync(
      new URL('../server/data/supportKnowledgeCore.generated.ts', import.meta.url),
      'utf8',
    );
    // A failure here means a sentence or a product changed on the site: run
    // `bun scripts/generate-support-knowledge-core.ts` and commit the result.
    expect(committed).toBe(renderCore(await buildCore()));
  });

  test('cover the fifteen site locales, with English complete', () => {
    expect([...KNOWLEDGE_LOCALES].sort()).toEqual([...SUPPORTED_LOCALES].sort());
    expect(Object.keys(CORE_TEXTS).sort()).toEqual([...SUPPORTED_LOCALES].sort());
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of Object.keys(CORE_TEXTS[locale] ?? {})) {
        expect(Object.hasOwn(CORE_TEXTS.en ?? {}, key)).toBe(true);
      }
    }
  });
});

describe('what the core says', () => {
  test('never a founding year, "open source" or "ad-free", in any locale', () => {
    const all = corpus();
    expect(all.length).toBeGreaterThan(KNOWLEDGE_LOCALES.length * 20);
    for (const { where, text } of all) {
      expect({ where, match: FORBIDDEN.exec(text)?.[0] ?? null }).toEqual({ where, match: null });
    }
    // Every word the core can carry, in every locale, not only what the documents use.
    for (const [locale, texts] of Object.entries(CORE_TEXTS)) {
      for (const [key, value] of Object.entries(texts)) {
        expect({ locale, key, match: FORBIDDEN.exec(value)?.[0] ?? null }).toEqual({
          locale,
          key,
          match: null,
        });
      }
    }
  });

  test('names every product the site lists, with its own site', () => {
    const english = buildCoreDocs('en');
    const overview = english.find((doc) => doc.id === 'core:products');
    expect(overview).toBeDefined();
    const names = [
      ...technologiesNavFallbackItems.map((item) => item.title),
      ...PRODUCT_SITES.map((site) => site.name),
    ];
    for (const name of names) {
      expect({ name, listed: overview?.content.includes(name) }).toEqual({ name, listed: true });
      expect({
        name,
        has: CORE_PRODUCTS.some(
          (product) => product.name === name || product.name.startsWith(name),
        ),
      }).toEqual({ name, has: true });
    }
    for (const site of PRODUCT_SITES) {
      expect(overview?.content).toContain(site.url);
    }
    for (const product of CORE_PRODUCTS) {
      const own = english.find((doc) => doc.id === `core:${product.id}`);
      expect(own?.title).toBe(product.name);
      expect(own?.content).toContain(product.name);
    }
  });

  test('carries the company, the account, the plans and the way to reach the team', () => {
    const english = new Map(buildCoreDocs('en').map((doc) => [doc.id, doc]));
    for (const spec of CORE_DOCS) expect(english.has(spec.id)).toBe(true);
    const oxy = english.get('core:oxy');
    expect(oxy?.content).toContain('Oxy Platforms, Inc.');
    const contact = english.get('core:contact')?.content ?? '';
    expect(contact).toContain('support@oxy.so');
    expect(contact).toContain('https://oxy.so/help/');
    expect(contact).toContain('https://oxy.so/status/');
    for (const name of [
      'Mention',
      'Peable',
      'FAIRWallet',
      'FairCoin',
      'Gemies',
      'Inbosh',
      'Mercaria',
      'Homiio',
    ]) {
      expect(english.get('core:products')?.content).toContain(name);
    }
    expect(english.get('core:gemies')?.url).toMatch(/^https:\/\/oxy\.so\//);
  });

  test('carries the two published answers the support assistant gives for licence and earnings', () => {
    for (const locale of KNOWLEDGE_LOCALES) {
      const docs = new Map(buildCoreDocs(locale).map((doc) => [doc.id, doc]));
      const licensing = docs.get('core:licensing');
      const earnings = docs.get('core:earnings');
      expect(licensing?.content, locale).toContain('Breathe');
      expect(earnings?.content.length, locale).toBeGreaterThan(40);
      expect(licensing?.title).not.toMatch(/open/i);
    }
    const english = new Map(buildCoreDocs('en').map((doc) => [doc.id, doc]));
    expect(english.get('core:licensing')?.title).toBe('Is the code public?');
    expect(english.get('core:licensing')?.url).toBe('https://oxy.so/');
    expect(english.get('core:earnings')?.url).toBe('https://oxy.so/transparency/business/');
    const spanish = new Map(buildCoreDocs('es').map((doc) => [doc.id, doc]));
    expect(spanish.get('core:licensing')?.locale).toBe('es');
    // The business page is served in English only, so its document is, whole, at its English address.
    expect(spanish.get('core:earnings')?.locale).toBe('en');
    expect(spanish.get('core:earnings')?.content).toContain('Optional paid plans');
  });

  test('describes Mention without a licence label, which a model turns into "open source" when it translates', () => {
    for (const locale of KNOWLEDGE_LOCALES) {
      const mention = buildCoreDocs(locale).find((doc) => doc.id === 'core:mention');
      expect(mention?.content, locale).toContain('Oxy');
      expect(mention?.content, locale).not.toMatch(/source|licen[cs]e|código|codi\b|code\b/i);
    }
  });

  test('is in a language only when the whole document is', () => {
    for (const locale of KNOWLEDGE_LOCALES) {
      for (const doc of buildCoreDocs(locale)) {
        expect([locale, 'en']).toContain(doc.locale);
        // The address follows the language the text is in.
        expect(
          doc.url.startsWith(
            doc.locale === 'en' ? 'https://oxy.so/' : `https://oxy.so/${doc.locale}/`,
          ),
        ).toBe(true);
      }
    }
    const spanish = buildCoreDocs('es');
    expect(spanish.find((doc) => doc.id === 'core:oxy')?.locale).toBe('es');
    // German has not translated the FAQ: the document is English, whole.
    expect(buildCoreDocs('de').find((doc) => doc.id === 'core:oxy')?.locale).toBe('en');
    expect(spanish.every((doc) => doc.content.length <= 12_000 && doc.tags.length <= 12)).toBe(
      true,
    );
  });
});

describe('where documents live on oxy.so', () => {
  test("the URL rule is the site's", () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const path of ['/', '/help', '/help/', '/transparency/legal/privacy']) {
        expect(knowledgeUrl(path, locale)).toBe(
          buildLocalizedSeoUrl('https://oxy.so', path, locale, 'en'),
        );
      }
    }
  });

  test('the institutional documents are the ones the site serves', () => {
    const served = Object.fromEntries(
      TRANSPARENCY_DOCUMENTS.map((document) => [document.slug, `${document.path}/`]),
    );
    expect(COMPANY_DOCUMENT_PATHS).toEqual(served);
  });

  test('every page the feed points a visitor to is a route of the site', () => {
    const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
    const paths = [
      ...Object.values(PRODUCT_PATHS),
      ...Object.values(PAGE_PATHS).filter((path) => path !== '/'),
      PRODUCTS_FALLBACK_PATH,
      ...CORE_DOCS.map((doc) => doc.path).filter((path) => path !== '/'),
    ];
    for (const path of paths) {
      const route = path.replace(/^\/|\/$/g, '');
      expect({ path, routed: app.includes(`path="${route}"`) }).toEqual({ path, routed: true });
    }
  });
});
