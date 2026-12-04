/**
 * llms-full.txt: `public/llms.txt` followed by what the main product pages say.
 *
 * Every word under "Product pages" is taken from the page's own rendered HTML
 * and structured data, so there is no second copy of the product descriptions
 * to keep in step.
 */

/** The product pages expanded, in the order they appear in the file. */
export const LLMS_PRODUCT_PATHS = [
  '/ai',
  '/ai/inference',
  '/ai/models',
  '/ai/pricing',
  '/ai/enterprise',
  '/os',
  '/astro',
  '/mention',
  '/codea',
  '/bloom',
  '/apps',
  '/commons',
  '/inbox',
  '/homiio',
  '/mercaria',
  '/peable',
  '/tnp',
  '/faircoin',
  '/one',
  '/developers',
] as const;

export interface LlmsPage {
  url: string;
  description: string;
  /** The page's server-rendered markup. */
  markup: string;
  structuredData: readonly string[];
}

const PREFIXES: Record<string, string> = {
  h1: '',
  h2: '### ',
  h3: '#### ',
  h4: '#### ',
  p: '',
  li: '- ',
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#x27': "'",
  '#39': "'",
  nbsp: ' ',
};

function decode(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|#x27|#39|nbsp);/g,
    (_match, name: string) => ENTITIES[name],
  );
}

/** The headings, paragraphs and list items of a page's `<main>`, as Markdown. */
export function pageText(markup: string): string {
  const main = /<main\b[\s\S]*<\/main>/.exec(markup)?.[0] ?? '';
  const blocks: string[] = [];
  const seen = new Set<string>();
  // Decorative and repeated chrome inside <main> carries no description.
  const prose = main.replace(/<(svg|script|style|button|nav)\b[\s\S]*?<\/\1>/g, ' ');
  for (const [, tag, inner] of prose.matchAll(/<(h[1-4]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    // `<!-- -->` separates React's adjacent text nodes; it is not a space.
    const text = decode(
      inner
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' '),
    ).trim();
    if (!text || tag === 'h1' || seen.has(text)) continue;
    seen.add(text);
    blocks.push(`${PREFIXES[tag]}${text}`);
  }
  return blocks.join('\n\n');
}

function questions(structuredData: readonly string[]): string {
  return structuredData
    .map((json) => JSON.parse(json) as Record<string, unknown>)
    .filter((data) => data['@type'] === 'FAQPage')
    .flatMap((data) => data.mainEntity as { name: string; acceptedAnswer: { text: string } }[])
    .map(({ name, acceptedAnswer }) => `#### ${name}\n\n${acceptedAnswer.text}`)
    .join('\n\n');
}

function heading(markup: string): string {
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(markup)?.[1] ?? '';
  return decode(
    h1
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' '),
  ).trim();
}

export function buildLlmsFull(
  llms: string,
  pages: readonly LlmsPage[],
  urlFor: (path: string) => string,
): string {
  const sections = pages.map((page) =>
    [
      `## ${heading(page.markup) || page.url}`,
      urlFor(page.url),
      page.description,
      pageText(page.markup),
      questions(page.structuredData),
    ]
      .filter(Boolean)
      .join('\n\n'),
  );
  return `${[llms.trim(), '# Product pages', ...sections].join('\n\n')}\n`;
}
