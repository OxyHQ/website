/**
 * Divide a server-rendered page into what goes where in its document.
 *
 * Parsed with `HTMLRewriter`, not matched with patterns: the markup carries CMS
 * and Markdown text, and an HTML parser is what knows where an element ends.
 */

export interface PageParts {
  /** The route's markup. */
  body: string;
  /** Bloom's component CSS, as `<style>` elements to serve beside the markup. */
  componentStyles: string;
  /** The JSON-LD the page adds to `<SEO>`'s own, serialized. */
  structuredData: string[];
}

/** The head tags React hoists to the front of a fragment; `renderSEO` owns them. */
const HOISTED_HEAD_TAG =
  /^(?:<title>[^<]*<\/title>|<meta\b[^>]*>|<link rel="(?:canonical|alternate)"[^>]*>)/;
const HOISTED_PRELOAD = /^<link rel="(?:preload|preconnect|dns-prefetch|stylesheet)"[^>]*>/;

/** `<SEO>`'s documents reach the head through `renderSEO`, with the route's resolved title. */
const SEO_OWNED_IDS = new Set(['site-identity', 'breadcrumbs']);

export async function splitPageHtml(html: string): Promise<PageParts> {
  let rest = html;
  let preloads = '';
  for (;;) {
    const head = HOISTED_HEAD_TAG.exec(rest)?.[0];
    const preload = head ? undefined : HOISTED_PRELOAD.exec(rest)?.[0];
    if (!head && !preload) break;
    preloads += preload ?? '';
    rest = rest.slice((head ?? preload ?? '').length);
  }

  const structuredData: string[] = [];
  // Every instance of a component renders its sheet; one copy of each is enough.
  const componentStyles = new Set<string>();
  // The raw text of a `<script>` or `<style>` arrives in chunks.
  let json = '';
  let keepJson = false;
  let css = '';
  let styleId = '';

  const rewritten = new HTMLRewriter()
    .on('script[type="application/ld+json"]', {
      element(element) {
        keepJson = !SEO_OWNED_IDS.has(element.getAttribute('id') ?? '');
        element.remove();
      },
      text(chunk) {
        json += chunk.text;
        if (!chunk.lastInTextNode) return;
        if (keepJson) structuredData.push(json);
        json = '';
      },
    })
    .on('style[data-bloom-server-style]', {
      element(element) {
        styleId = element.getAttribute('data-bloom-server-style') ?? '';
        element.remove();
      },
      text(chunk) {
        css += chunk.text;
        if (!chunk.lastInTextNode) return;
        // The entry stylesheet already contains these exact font assets. A
        // second @font-face in the body would override its display policy.
        if (styleId !== 'bloom-fonts') {
          componentStyles.add(`<style data-bloom-server-style="${styleId}">${css}</style>`);
        }
        css = '';
      },
    })
    // A form used before React mounts would submit natively and put what was
    // typed into the URL.
    .on('form', {
      element(element) {
        element.setAttribute('inert', '');
      },
    })
    .transform(new Response(rest));
  // The handlers run as the body is read.
  const body = await rewritten.text();

  return {
    body: preloads + body,
    componentStyles: [...componentStyles].join(''),
    structuredData,
  };
}
