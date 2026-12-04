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

/** Chrome inside `<main>`, which carries no description. */
const SKIPPED_TAGS = new Set(['svg', 'script', 'style', 'button', 'nav']);
const BLOCK_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'p', 'li']);
const VOID_TAGS = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'source', 'wbr']);

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#x27': "'",
  '#39': "'",
  nbsp: ' ',
};

/** One pass, so an escaped entity is not decoded twice. */
function decode(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|#x27|#39|nbsp);/g,
    (_match, name: string) => ENTITIES[name],
  );
}

interface Block {
  tag: string;
  text: string;
}

/**
 * The headings, paragraphs and list items of a page's `<main>`, in order.
 * Decoration (`aria-hidden`) and product mockups (`data-sample-content`: invented
 * posts, balances and listings) are left out, so none of it reads as fact.
 */
async function mainBlocks(markup: string): Promise<Block[]> {
  const blocks: Block[] = [];
  let open: Block | null = null;
  /** An element that names itself (animated lettering) is read by that name. */
  let named = false;
  let skipping = 0;

  // One handler per element: an element keeps only the last `onEndTag` given.
  const rewritten = new HTMLRewriter()
    .on('main *', {
      element(element) {
        const tag = element.tagName;
        // A new element inside a block starts a new word.
        if (open && !named) open.text += ' ';
        if (VOID_TAGS.has(tag)) return;

        const skipped =
          SKIPPED_TAGS.has(tag) ||
          element.getAttribute('aria-hidden') === 'true' ||
          element.hasAttribute('data-sample-content');
        // A paragraph inside a list item reads as part of the item.
        const starts = !skipped && !open && skipping === 0 && BLOCK_TAGS.has(tag);
        // A wrapper's end separates words too: a block span is followed by bare text.
        const wraps = tag === 'span' || tag === 'div';
        if (!skipped && !starts && !wraps) return;

        let block: Block | null = null;
        if (skipped) skipping++;
        if (starts) {
          const label = element.getAttribute('aria-label');
          block = { tag, text: label ?? '' };
          open = block;
          named = label !== null;
        }
        element.onEndTag(() => {
          if (skipped) skipping--;
          if (block) {
            blocks.push(block);
            open = null;
          } else if (open && !named) {
            open.text += ' ';
          }
        });
      },
    })
    .on('main', {
      // Comments are not text, so React's `<!-- -->` separators add no space.
      text(chunk) {
        if (open && !named && skipping === 0) open.text += chunk.text;
      },
    })
    .transform(new Response(markup));
  // The handlers run as the body is read.
  await rewritten.text();

  return blocks
    .map(({ tag, text }) => ({ tag, text: decode(text.replace(/\s+/g, ' ')).trim() }))
    .filter((block) => block.text);
}

/** The prose under a page's title, as Markdown. */
export async function pageText(markup: string): Promise<string> {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const { tag, text } of await mainBlocks(markup)) {
    if (tag === 'h1' || seen.has(text)) continue;
    seen.add(text);
    lines.push(`${PREFIXES[tag]}${text}`);
  }
  return lines.join('\n\n');
}

function questions(structuredData: readonly string[]): string {
  return structuredData
    .map((json) => JSON.parse(json) as Record<string, unknown>)
    .filter((data) => data['@type'] === 'FAQPage')
    .flatMap((data) => data.mainEntity as { name: string; acceptedAnswer: { text: string } }[])
    .map(({ name, acceptedAnswer }) => `#### ${name}\n\n${acceptedAnswer.text}`)
    .join('\n\n');
}

async function heading(markup: string): Promise<string> {
  return (await mainBlocks(markup)).find((block) => block.tag === 'h1')?.text ?? '';
}

export async function buildLlmsFull(
  llms: string,
  pages: readonly LlmsPage[],
  urlFor: (path: string) => string,
): Promise<string> {
  const sections: string[] = [];
  for (const page of pages) {
    const parts = [
      `## ${(await heading(page.markup)) || page.url}`,
      urlFor(page.url),
      page.description,
      await pageText(page.markup),
      questions(page.structuredData),
    ];
    sections.push(parts.filter(Boolean).join('\n\n'));
  }
  return `${[llms.trim(), '# Product pages', ...sections].join('\n\n')}\n`;
}
