/**
 * The shape of the public support knowledge feed (`GET /api/support/knowledge`),
 * which Gemies' support assistant indexes. `docs/SUPPORT-KNOWLEDGE.md` is the
 * contract; this file is its types.
 */

export const KNOWLEDGE_KINDS = ['core', 'help', 'newsroom', 'page', 'product', 'legal'] as const;
export type KnowledgeKind = (typeof KNOWLEDGE_KINDS)[number];

export interface KnowledgeDoc {
  /** Stable: `core:oxy`, `help:<slug>`, `newsroom:<slug>`, `page:<slug>`, `product:<slug>`, `legal:<slug>`. */
  id: string;
  kind: KnowledgeKind;
  title: string;
  summary: string;
  /** Plain text: no HTML, no Markdown syntax. At most 12,000 characters. */
  content: string;
  /** Canonical public URL on https://oxy.so, in the language the text is in. */
  url: string;
  /** At most 12. */
  tags: string[];
  /** The language the text is ACTUALLY in; English when there is no translation. */
  locale: string;
  /** ISO 8601. */
  updatedAt: string;
}

export interface KnowledgePage {
  version: string;
  locale: string;
  page: number;
  pages: number;
  total: number;
  documents: KnowledgeDoc[];
}

export interface KnowledgeVersion {
  version: string;
}

export const KNOWLEDGE_PAGE_LIMIT = 100;
