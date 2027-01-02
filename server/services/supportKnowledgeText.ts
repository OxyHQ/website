/**
 * Text helpers of the support knowledge feed (`supportKnowledge.ts`): Markdown
 * and MDX down to plain prose, front matter, and the canonical public URL of a
 * document. Pure on purpose, so the unit tests need no database.
 */

/** The one limit a document's `content` honours (the contract says `<= 12000`). */
export const MAX_CONTENT_CHARS = 12_000;
export const MAX_SUMMARY_CHARS = 500;
export const MAX_TAGS = 12;

/** The fifteen site locales (`src/lib/i18n/types.ts`), which the server cannot import. */
export const KNOWLEDGE_LOCALES = [
  'ar',
  'bn',
  'ca',
  'de',
  'en',
  'es',
  'fr',
  'hi',
  'id',
  'it',
  'ja',
  'ko',
  'pt',
  'ru',
  'zh',
] as const;
export type KnowledgeLocale = (typeof KNOWLEDGE_LOCALES)[number];
export const DEFAULT_KNOWLEDGE_LOCALE: KnowledgeLocale = 'en';

/** Anything that is not one of the fifteen is English. */
export function resolveKnowledgeLocale(value: unknown): KnowledgeLocale {
  if (typeof value !== 'string') return DEFAULT_KNOWLEDGE_LOCALE;
  const wanted = value.trim().toLowerCase();
  return KNOWLEDGE_LOCALES.find((code) => code === wanted) ?? DEFAULT_KNOWLEDGE_LOCALE;
}

export const KNOWLEDGE_ORIGIN = 'https://oxy.so';

/**
 * A document's canonical public URL: the page's path with the trailing slash
 * every document on oxy.so ends in, under `/<locale>/` for a locale other than
 * the default. Mirrors `buildLocalizedSeoUrl` in `src/lib/seoUrl.ts`.
 */
export function knowledgeUrl(path: string, locale: string): string {
  const rooted = path.startsWith('/') ? path : `/${path}`;
  const normalized = rooted === '/' ? '/' : `${rooted.replace(/\/+$/, '')}/`;
  if (locale === DEFAULT_KNOWLEDGE_LOCALE) return `${KNOWLEDGE_ORIGIN}${normalized}`;
  return normalized === '/'
    ? `${KNOWLEDGE_ORIGIN}/${locale}/`
    : `${KNOWLEDGE_ORIGIN}/${locale}${normalized}`;
}

/** Cuts `text` to `max` characters, at a word boundary when one is near, marking the cut. */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1);
  const boundary = Math.max(head.lastIndexOf('\n'), head.lastIndexOf(' '));
  const cut = boundary > max * 0.8 ? head.slice(0, boundary) : head;
  return `${cut.trimEnd()}…`;
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

/** The string values of a JSON block (`article-callout` and friends), as prose. */
function jsonBlockText(body: string): string {
  try {
    const parts: string[] = [];
    const walk = (value: unknown, key = ''): void => {
      if (typeof value === 'string') {
        // Layout and link fields are not prose.
        if (!/^(tone|width|href|url|src|icon|id|type|variant|align)$/i.test(key)) parts.push(value);
      } else if (Array.isArray(value)) {
        for (const entry of value) walk(entry, key);
      } else if (value && typeof value === 'object') {
        for (const [name, entry] of Object.entries(value)) walk(entry, name);
      }
    };
    walk(JSON.parse(body));
    return parts.join('\n');
  } catch {
    return '';
  }
}

/**
 * Applies a removal until nothing is left to remove. One pass of a tag or comment strip can
 * assemble a new one from what surrounds it (`<scr<!-- -->ipt>`), so the only complete removal is
 * the fixed point.
 */
function removeRepeatedly(text: string, pattern: RegExp): string {
  let current = text;
  for (;;) {
    const next = current.replace(pattern, '');
    if (next === current) return current;
    current = next;
  }
}

/**
 * Markdown or MDX to plain text: no front matter, imports, JSX tags, HTML,
 * fences, link targets or emphasis marks, paragraphs kept apart by a blank line.
 * The words stay; the syntax goes.
 */
export function toPlainText(source: string): string {
  let text = source.replace(/\r\n?/g, '\n');

  // A leading front matter block is never prose.
  text = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  // MDX module statements.
  text = text.replace(/^(?:import|export)\s.*$/gm, '');
  // Comments, in both syntaxes.
  text = removeRepeatedly(text, /<!--[\s\S]*?-->/g);
  text = removeRepeatedly(text, /\{\/\*[\s\S]*?\*\/\}/g);

  // Fenced blocks: the site's `article-*` blocks carry JSON prose; a code fence keeps its lines.
  text = text.replace(/^(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)\n\1[ \t]*$/gm, (_all, _f, info, body) =>
    String(info).trim().startsWith('article-') ? jsonBlockText(String(body)) : String(body),
  );

  // JSX: a component's `title` is visible text; every other attribute is not.
  text = text.replace(/<([A-Z][\w.]*)\b([^<>]*?)\/?>/g, (_tag, _name, attrs) => {
    const title = /\btitle=(?:"([^"]*)"|'([^']*)')/.exec(String(attrs));
    return title ? `\n${title[1] ?? title[2]}\n` : '\n';
  });
  text = text.replace(/<\/[A-Z][\w.]*\s*>/g, '\n');
  // Plain HTML: keep the words, drop the tags (and what script or style hold).
  text = removeRepeatedly(text, /<(script|style)\b[\s\S]*?<\/\1>/gi);
  // The block ends of HTML are where its paragraphs were.
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(?:p|div|li|tr|h[1-6]|ul|ol|table|blockquote|section)>/gi, '\n\n');
  text = text.replace(/<\/?[a-z][^<>]*>/gi, ' ');

  // Images become their description; links their text; bare URLs stay.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1');
  text = text.replace(/^\[[^\]]+\]:\s*\S+.*$/gm, '');

  // Block marks.
  text = text.replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '');
  text = text.replace(/^[ \t]*>+[ \t]?/gm, '');
  // A numbered item keeps its number: in a policy, "11. Paid services" is how it is cited.
  text = text.replace(/^[ \t]*[-*+][ \t]+(?:\[[ xX]\][ \t]+)?/gm, '');
  text = text.replace(/^[ \t]*(?:[-*_][ \t]*){3,}$/gm, '');
  // Tables: the separator row goes, the cells become words.
  text = text.replace(
    /^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(?:\|[ \t]*:?-{2,}:?[ \t]*)*\|?[ \t]*(?:\n|$)/gm,
    '',
  );
  text = text.replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_row, cells) =>
    String(cells)
      .split('|')
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(' · '),
  );

  // Inline marks.
  text = text.replace(/`([^`\n]+)`/g, '$1');
  text = text.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2');
  text = text.replace(/(?<![\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, '$1');
  text = text.replace(/(?<![\w_])_(?=\S)([^_\n]*?\S)_(?![\w_])/g, '$1');
  text = text.replace(/~~([^~\n]+)~~/g, '$1');
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!|>])/g, '$1');
  text = text.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);

  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** The first paragraph of a plain text, as a summary. */
export function firstParagraph(text: string): string {
  return clipText((text.split(/\n{2,}/)[0] ?? '').replace(/\s+/g, ' ').trim(), MAX_SUMMARY_CHARS);
}

/** Tags as the contract wants them: trimmed, unique, at most `MAX_TAGS`. */
export function cleanTags(tags: readonly unknown[] | null | undefined): string[] {
  const seen = new Set<string>();
  for (const tag of tags ?? []) {
    if (typeof tag !== 'string') continue;
    const value = tag.trim();
    if (value) seen.add(value);
    if (seen.size === MAX_TAGS) break;
  }
  return [...seen];
}

export interface FrontMatter {
  data: Record<string, string | boolean | number | string[]>;
  body: string;
}

function scalar(raw: string): string | boolean | number {
  const value = raw.trim();
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  return value;
}

/**
 * The subset of YAML the site's MDX front matter uses: `key: value`, quoted
 * strings and one-line lists (`tags: [a, b]`).
 */
export function parseFrontMatter(source: string): FrontMatter {
  const normalized = source.replace(/\r\n?/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (!match) return { data: {}, body: normalized };
  const data: FrontMatter['data'] = {};
  for (const line of (match[1] ?? '').split('\n')) {
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;
    const [, key, raw = ''] = pair;
    const value = raw.trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      data[key as string] = value
        .slice(1, -1)
        .split(',')
        .map((entry) => String(scalar(entry)))
        .filter(Boolean);
    } else {
      data[key as string] = scalar(value);
    }
  }
  return { data, body: normalized.slice(match[0].length) };
}
