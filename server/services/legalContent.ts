/**
 * The content of a legal document and how two copies of it are compared.
 *
 * Pure on purpose: the boot sync (`legalPages.ts`) and the frontend contract
 * tests (`scripts/transparency.test.ts`) both read it, and the tests have no
 * database.
 */
import { createHash } from 'node:crypto';

/** One section as the CMS stores it. */
export type LegalSection = Record<string, unknown> & { heading?: unknown };

export interface LegalContent {
  title: string;
  description: string;
  sections: LegalSection[];
  promptPhrases?: string[];
}

/**
 * Locales with a translated copy of every legal document, at
 * `content/legal/<locale>/<file>`. English (`content/legal/<file>`) is the
 * source and prevails. Mirrors `LEGAL_TRANSLATION_LOCALES` in
 * `src/lib/transparency.ts`, which the server cannot import.
 */
export const LEGAL_TRANSLATION_LOCALES = ['es', 'ca'] as const;

/** JSON with object keys sorted, so the hash ignores the key order `jsonb` does not keep. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function hashLegalContent(document: LegalContent): { hash: string; bytes: number } {
  // The fields a file owns. `_id`, `slug` and the timestamps stay the row's.
  const canonical = canonicalJson({
    title: document.title,
    description: document.description,
    sections: document.sections,
    promptPhrases: document.promptPhrases,
  });
  return {
    hash: createHash('sha256').update(canonical).digest('hex'),
    bytes: Buffer.byteLength(canonical),
  };
}
