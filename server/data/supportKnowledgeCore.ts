/**
 * The curated core of the support knowledge feed (kind `core`): what Oxy is, its
 * account, Oxy One, every product the site lists, and how to reach the team.
 *
 * The words come from `supportKnowledgeCore.generated.ts`, which is copied out of
 * the site's dictionaries by `scripts/generate-support-knowledge-core.ts`; the
 * recipe is `supportKnowledgeCoreSpec.ts`. A document is in a language only when
 * every sentence of it is: a document the site has not fully translated is served
 * whole in English, marked `en`, never half and half.
 */
import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import type { KnowledgeDoc } from '../contracts/supportKnowledge.js';
import {
  cleanTags,
  clipText,
  DEFAULT_KNOWLEDGE_LOCALE,
  firstParagraph,
  knowledgeUrl,
  MAX_CONTENT_CHARS,
} from '../services/supportKnowledgeText.js';
import {
  CORE_DOCS,
  type CoreDocSpec,
  type CorePart,
  LANGUAGE_NEUTRAL_KEYS,
  PRODUCT_EXTRA_KEYS,
  specKeys,
} from './supportKnowledgeCoreSpec.js';
import { type ServedIn, servedWhereTranslated } from './supportKnowledgePaths.js';
import {
  CORE_PRODUCTS,
  CORE_TEXTS,
  type GeneratedCoreProduct,
} from './supportKnowledgeCore.generated.js';

/** A hash of everything the core is made of: it moves the feed's version when the core changes. */
export const CORE_REVISION: string = createHash('sha256')
  .update(JSON.stringify({ docs: CORE_DOCS, products: CORE_PRODUCTS, texts: CORE_TEXTS }))
  .digest('hex');

/** When the generated words were last written (the deploy's copy of the file). */
const CORE_UPDATED_AT: string = (() => {
  try {
    return statSync(
      new URL('./supportKnowledgeCore.generated.ts', import.meta.url),
    ).mtime.toISOString();
  } catch {
    return new Date(0).toISOString();
  }
})();

interface ResolvedDoc {
  id: string;
  path: string;
  title: CorePart;
  summary: CorePart;
  content: readonly CorePart[];
  tags: readonly string[];
}

function partKeys(parts: readonly CorePart[]): string[] {
  return parts.flatMap((part) => ('key' in part ? [part.key] : []));
}

/**
 * The language a document can be served in: `locale` when it has every sentence
 * in it and the page it is about is served in that language. A page the site
 * does not serve in `locale` (its address would redirect to the English page) is
 * described in English, so the text and the page it points at agree.
 */
function languageOf(doc: ResolvedDoc, locale: string, served: ServedIn): string {
  if (locale === DEFAULT_KNOWLEDGE_LOCALE) return DEFAULT_KNOWLEDGE_LOCALE;
  if (!served(doc.path, locale)) return DEFAULT_KNOWLEDGE_LOCALE;
  const own = CORE_TEXTS[locale];
  if (!own) return DEFAULT_KNOWLEDGE_LOCALE;
  const keys = partKeys([doc.title, doc.summary, ...doc.content]).filter(
    (key) => !LANGUAGE_NEUTRAL_KEYS.has(key),
  );
  // A document made only of names says nothing in any language: it is the English one.
  if (keys.length === 0) return DEFAULT_KNOWLEDGE_LOCALE;
  return keys.every((key) => Object.hasOwn(own, key)) ? locale : DEFAULT_KNOWLEDGE_LOCALE;
}

function text(part: CorePart, language: string): string {
  if ('text' in part) return part.text;
  const value =
    CORE_TEXTS[language]?.[part.key] ?? CORE_TEXTS[DEFAULT_KNOWLEDGE_LOCALE]?.[part.key];
  if (value === undefined) throw new Error(`the core has no text for "${part.key}"`);
  return value + (part.append ?? '');
}

function build(
  doc: ResolvedDoc,
  locale: string,
  served: ServedIn,
  around: { before?: readonly string[]; after?: readonly string[] } = {},
): KnowledgeDoc {
  const language = languageOf(doc, locale, served);
  const paragraphs = [
    ...(around.before ?? []),
    ...doc.content.map((part) => text(part, language)),
    ...(around.after ?? []),
  ]
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
  const summary = text(doc.summary, language).replace(/\s+/g, ' ').trim();
  return {
    id: doc.id,
    kind: 'core',
    title: text(doc.title, language).replace(/\s+/g, ' ').trim(),
    summary: firstParagraph(summary),
    content: clipText(paragraphs.join('\n\n'), MAX_CONTENT_CHARS),
    url: knowledgeUrl(doc.path, language),
    tags: cleanTags(doc.tags),
    locale: language,
    updatedAt: CORE_UPDATED_AT,
  };
}

/** A product as a line of the overview: its name, and its own site when it has one. */
function productLine(product: GeneratedCoreProduct): string {
  return product.site ? `${product.name} — ${product.site}` : product.name;
}

function productDoc(product: GeneratedCoreProduct): ResolvedDoc {
  const keys = [
    ...(product.descriptionKey ? [product.descriptionKey] : []),
    ...(PRODUCT_EXTRA_KEYS[product.id] ?? []),
  ];
  return {
    id: `core:${product.id}`,
    path: product.path,
    title: { text: product.name },
    // A product the site says nothing about is only named, with its address.
    summary: keys[0] ? { key: keys[0] } : { text: productLine(product) },
    content: keys.map((key) => ({ key })),
    tags: ['product', product.name.toLowerCase()],
  };
}

/**
 * Every core document, in `locale` where it is fully translated and its page is
 * served in that language, and in English where not.
 */
export function buildCoreDocs(
  locale: string,
  served: ServedIn = servedWhereTranslated,
): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = [];
  for (const spec of CORE_DOCS as readonly CoreDocSpec[]) {
    docs.push(
      build(spec, locale, served, {
        after:
          spec.id === 'core:products' ? CORE_PRODUCTS.map((product) => productLine(product)) : [],
      }),
    );
  }
  for (const product of CORE_PRODUCTS) {
    const doc = productDoc(product);
    // The name and the address lead the sentences, language-neutral.
    docs.push(build(doc, locale, served, { before: [productLine(product)] }));
  }
  return docs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Every dictionary key the core reads, for the freshness test. */
export function coreKeys(): string[] {
  const keys = new Set(specKeys());
  for (const product of CORE_PRODUCTS) if (product.descriptionKey) keys.add(product.descriptionKey);
  return [...keys].sort();
}
