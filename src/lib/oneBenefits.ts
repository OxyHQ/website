/**
 * The benefits of a plan on /one, in the reader's language.
 *
 * `GET /billing/personal-plans` describes each benefit with an English
 * `displayName` ("2 GB shared storage", "4000 monthly credits", "5%
 * credit-pack discount") and a structured `benefit` (`productId`, `key`,
 * `unit`, `included`). The page never prints the English name of a benefit it
 * can build from the structure: it composes the line from the locale
 * dictionary and formats the number for the language. A benefit it does not
 * know falls back to the name the API sent, so a new benefit shows up (in
 * English) before the site learns it rather than disappearing.
 */
import { formatNumber, formatPercent } from '@oxy.so/bloom/locale';
import type { TranslateFn } from './i18n';

export interface PlanBenefitEntry {
  displayName: string;
  benefit:
    | { kind: 'capability'; productId: string; key: string }
    | { kind: 'quota'; productId: string; key: string; unit: string; included: number };
}

const BYTES_PER_GB = 1_000_000_000;

/** "100 GB", "2 TB", with the number in the language's format. */
export function formatStorage(gb: number, locale: string): string {
  return `${formatNumber(gb >= 1000 ? gb / 1000 : gb, locale, { maximumFractionDigits: 2 })} ${gb >= 1000 ? 'TB' : 'GB'}`;
}

/**
 * The billing catalogue still names the assistant's plans and credits "Alia …"
 * (`Alia Go`, `Alia · monthly credits`). The assistant is Gemies now, so the page
 * shows the new name while the catalogue keeps its own until Accounts renames it.
 * Only the leading word changes; the plan and its tier are untouched.
 */
export function publicBenefitName(displayName: string): string {
  return displayName.replace(/^Alia(?=$|\s|·)/, 'Gemies');
}

/** The line that names a benefit. */
export function benefitLabel(entry: PlanBenefitEntry, t: TranslateFn, locale: string): string {
  const { benefit } = entry;
  if (benefit.kind === 'capability') {
    if (benefit.productId === 'noted' && benefit.key === 'plus_storage')
      return t('one.notedSharedStorage');
    return publicBenefitName(entry.displayName);
  }
  if (benefit.key === 'storage_bytes' && benefit.unit === 'byte')
    return t('one.sharedStorageAmount', {
      amount: formatStorage(benefit.included / BYTES_PER_GB, locale),
    });
  if (benefit.key === 'monthly_credits' && benefit.unit === 'alia_credit')
    return t('one.monthlyCreditAmount', { count: benefit.included.toLocaleString(locale) });
  if (benefit.key === 'credit_pack_discount' && benefit.unit === 'percent')
    return t('one.creditPacksOff', { discount: formatPercent(benefit.included / 100, locale) });
  return publicBenefitName(entry.displayName);
}

/** The figure beside a quota, or `undefined` for a benefit that has none. */
export function benefitValue(
  entry: PlanBenefitEntry,
  t: TranslateFn,
  locale: string,
): string | undefined {
  const { benefit } = entry;
  if (benefit.kind !== 'quota') return undefined;
  if (benefit.unit === 'byte') return formatStorage(benefit.included / BYTES_PER_GB, locale);
  if (benefit.unit === 'alia_credit')
    return `${benefit.included.toLocaleString(locale)} ${t('one.credits')}`;
  if (benefit.unit === 'percent') return formatPercent(benefit.included / 100, locale);
  return `${benefit.included.toLocaleString(locale)} ${benefit.unit}`;
}
