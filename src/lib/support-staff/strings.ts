import { createTranslator } from '../i18n/lookup';
import { isRtlLocale, type Locale, type LocaleDict, type TranslationVars } from '../i18n/types';
import en, { type AdminSupportStrings } from '../i18n/locales/admin-support/en';

const imports: Record<Exclude<Locale, 'en'>, () => Promise<{ default: AdminSupportStrings }>> = {
  ar: () => import('../i18n/locales/admin-support/ar'),
  bn: () => import('../i18n/locales/admin-support/bn'),
  ca: () => import('../i18n/locales/admin-support/ca'),
  de: () => import('../i18n/locales/admin-support/de'),
  es: () => import('../i18n/locales/admin-support/es'),
  fr: () => import('../i18n/locales/admin-support/fr'),
  hi: () => import('../i18n/locales/admin-support/hi'),
  id: () => import('../i18n/locales/admin-support/id'),
  it: () => import('../i18n/locales/admin-support/it'),
  ja: () => import('../i18n/locales/admin-support/ja'),
  ko: () => import('../i18n/locales/admin-support/ko'),
  pt: () => import('../i18n/locales/admin-support/pt'),
  ru: () => import('../i18n/locales/admin-support/ru'),
  zh: () => import('../i18n/locales/admin-support/zh'),
};

const requests = new Map<Locale, Promise<AdminSupportStrings>>();

/** One stable promise per locale, for React's `use`. A chunk that fails to load reads as English. */
export function loadSupportStrings(locale: Locale): Promise<AdminSupportStrings> {
  let request = requests.get(locale);
  if (!request) {
    request =
      locale === 'en'
        ? Promise.resolve(en)
        : imports[locale]().then(
            (module) => module.default,
            () => en,
          );
    requests.set(locale, request);
  }
  return request;
}

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** Every string of the section, as a dotted key; a typo does not compile. */
export type SupportTextKey = Paths<Omit<AdminSupportStrings, 'messageCount'>>;

export interface SupportText {
  locale: Locale;
  t: (key: SupportTextKey, vars?: TranslationVars) => string;
  messageCount: (count: number) => string;
  number: (value: number) => string;
  dateTime: (iso: string) => string;
  currencyName: (code: string) => string;
  languageName: (code: string) => string;
}

/**
 * Keep an email or a permission key whole inside a right-to-left sentence:
 * without an isolate, its punctuation jumps to the other side of it.
 */
function isolate(vars: TranslationVars | undefined): TranslationVars | undefined {
  if (!vars) return vars;
  return Object.fromEntries(
    Object.entries(vars).map(([name, value]) => [name, `\u2068${value}\u2069`]),
  );
}

export function createSupportText(locale: Locale, strings: AdminSupportStrings): SupportText {
  const translate = createTranslator(strings as unknown as LocaleDict, en as unknown as LocaleDict);
  const plural = new Intl.PluralRules(locale);
  const number = new Intl.NumberFormat(locale);
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const rtl = isRtlLocale(locale);
  const currencies = new Intl.DisplayNames(locale, { type: 'currency' });
  const languages = new Intl.DisplayNames(locale, { type: 'language' });
  return {
    locale,
    t: (key, vars) => translate(key, rtl ? isolate(vars) : vars),
    messageCount: (count) => {
      const forms = strings.messageCount;
      return (forms[plural.select(count)] ?? forms.other).replace('{count}', number.format(count));
    },
    number: (value) => number.format(value),
    dateTime: (iso) => {
      const date = new Date(iso);
      return Number.isNaN(date.getTime()) ? iso : dateTime.format(date);
    },
    currencyName: (code) => `${code} · ${currencies.of(code) ?? code}`,
    languageName: (code) => {
      try {
        return languages.of(code) ?? code;
      } catch {
        return code; // not a language tag: whatever the client sent
      }
    },
  };
}
