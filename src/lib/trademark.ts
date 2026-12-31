/**
 * The trademark mark for the Oxy and Mention names.
 *
 * It goes on the first prominent use of each name on a page: the page heading
 * and the line directly under it, never the body, navigation, metadata or a
 * product name. Pass the hero's texts in reading order and only the first bare
 * use of the brand across them is marked, so one page carries one mark per
 * brand in every locale, whatever the translation or the CMS puts there.
 */
export type TrademarkBrand = 'Oxy' | 'Mention';

/**
 * A brand followed by one of these is a product name (Oxy One, Oxy AI, OxyOS
 * is a different word altogether), which keeps its name unmarked.
 */
const PRODUCT_SUFFIX: Record<TrademarkBrand, string> = {
  Oxy: 'One|AI|ID|Inference|Store|Files|Console|OS',
  Mention: 'Watch',
};

const MARK = '™';

/** Latin letters and digits, with accents: a brand inside a longer word is not the brand. */
const WORD = 'A-Za-z0-9\\u00C0-\\u024F';

/**
 * Where a name is not a bare use of the brand, so it is never marked:
 * - after `@` or `/`, or after a dotted label: a handle, a URL, an address;
 * - before `.` and a letter, or `@`: a domain such as Oxy.so, or an address;
 * - before " Platforms": the legal entity name, Oxy Platforms, Inc.;
 * - before a product word (Oxy One, Oxy AI): a product name.
 */
function brandPattern(brand: TrademarkBrand): RegExp {
  return new RegExp(
    `(?<![${WORD}@/])(?<![${WORD}]\\.)${brand}` +
      `(?![${WORD}${MARK}@])(?!\\.[${WORD}])(?! Platforms)` +
      `(?! (?:${PRODUCT_SUFFIX[brand]})(?![${WORD}]))`,
  );
}

/**
 * Returns the texts with the mark added after the first bare use of `brand`
 * across them. A text that already carries it, or has no bare use, is returned
 * as it was.
 */
export function markBrand(brand: TrademarkBrand, ...texts: string[]): string[] {
  const pattern = brandPattern(brand);
  let marked = false;
  return texts.map((text) => {
    if (marked) return text;
    if (text.includes(`${brand}${MARK}`)) {
      marked = true;
      return text;
    }
    const match = pattern.exec(text);
    if (!match) return text;
    marked = true;
    const end = match.index + brand.length;
    return `${text.slice(0, end)}${MARK}${text.slice(end)}`;
  });
}
