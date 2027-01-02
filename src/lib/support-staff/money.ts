/** Currencies a refund can be recorded in. Names come from `Intl.DisplayNames`. */
export const REFUND_CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'CAD',
  'AUD',
  'BRL',
  'MXN',
  'INR',
  'JPY',
  'KRW',
] as const;

/** Decimal digits of a currency's minor unit: 2 for EUR, 0 for JPY. */
function minorDigits(currency: string): number {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

/** First code point of each digit block a reader of these locales may type in. */
const DIGIT_ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0xff10];

function toAsciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (digit) => {
    const code = digit.codePointAt(0) ?? 0;
    const zero = DIGIT_ZEROS.find((start) => code >= start && code < start + 10);
    return zero === undefined ? digit : String(code - zero);
  });
}

/**
 * A typed amount in minor units, or `null` when it is not one.
 *
 * One decimal separator at most (`.`, `,` or the Arabic `٫`) and no thousands
 * separators: `1,234` is refused for euros rather than guessed at, because the
 * two readings differ a thousandfold.
 */
export function parseAmountMinor(text: string, currency: string): number | null {
  const digits = minorDigits(currency);
  const match = /^(\d+)(?:[.,٫](\d+))?$/.exec(toAsciiDigits(text.trim()));
  if (!match) return null;
  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;
  const minor = Number(`${match[1]}${fraction.padEnd(digits, '0')}`);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}

export function formatAmountMinor(amountMinor: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
    amountMinor / 10 ** minorDigits(currency),
  );
}
