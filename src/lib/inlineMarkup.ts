/**
 * Inline markup inside a translated string: `**bold**` and `[label](linkKey)`.
 *
 * A link names a KEY, never a URL, so a translator can move the link inside the
 * sentence but cannot change where it goes. The page that owns the string maps
 * each key to a destination (`InlineMarkup` takes the table); a key it does not
 * know is shown as its label, never as a dead link.
 */
export type InlineSegment =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'link'; text: string; key: string };

const INLINE = /\*\*(.+?)\*\*|\[(.+?)\]\((\w+)\)/g;

export function parseInlineMarkup(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) segments.push({ kind: 'text', text: text.slice(last, match.index) });
    const [, strong, label = '', key = ''] = match;
    segments.push(
      strong !== undefined ? { kind: 'strong', text: strong } : { kind: 'link', text: label, key },
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ kind: 'text', text: text.slice(last) });
  return segments;
}

/** The link keys a string uses, in order. */
export function inlineLinkKeys(text: string): string[] {
  return parseInlineMarkup(text).flatMap((segment) =>
    segment.kind === 'link' ? [segment.key] : [],
  );
}
