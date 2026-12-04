import { DEFAULT_LOCALE, type Locale } from '../lib/i18n/types';

/** An article another publication carries about Oxy, read on their site. */
export interface PressArticle {
  /** The publication's name. Articles with the same name share one logo in a row. */
  outlet: string;
  /** The outlet's logo, saved under `public/` — never hotlinked. */
  logo: string;
  /** The article itself, on the publisher's site. */
  url: string;
  /** The article's headline, as its publisher wrote it. */
  headline: string;
  /** `YYYY-MM-DD`, the publication date. */
  date: string;
  /** The language the article is written in. */
  locale: Locale;
  /** At most one sentence quoted verbatim from the article. Never more of its text. */
  quote?: string;
}

/**
 * Press coverage, shown on `/press/` and in the home page's logo row.
 *
 * To add an article, save the outlet's logo in `public/images/press/` and append
 * one object: `outlet`, `logo`, `url`, `headline`, `date`, `locale` and, if
 * wanted, `quote`. A translation of the same article is its own object. A page
 * shows an outlet's articles in its own language, or the English ones where the
 * outlet has none, so give every outlet an English entry. The build prerenders
 * them; there is nothing else to register.
 *
 * The logo row draws each logo in one ink, so use a mark on a transparent
 * background.
 */
export const pressArticles: readonly PressArticle[] = [
  {
    outlet: 'The Global World Journal',
    logo: '/images/press/gwj-logo.svg',
    url: 'https://globalworldjournal.com/article/mention-bets-on-the-fediverse',
    headline: 'As social media splinters, Mention bets on the fediverse',
    date: '2026-12-04',
    locale: 'en',
    quote:
      'Registered accounts on the open social web have risen over the past year while monthly use has not, leaving new entrants to prove that connection can draw an audience.',
  },
  {
    outlet: 'The Global World Journal',
    logo: '/images/press/gwj-logo.svg',
    url: 'https://globalworldjournal.com/es/article/mention-apuesta-por-el-fediverso',
    headline: 'En unas redes sociales fragmentadas, Mention apuesta por el fediverso',
    date: '2026-12-04',
    locale: 'es',
    quote:
      'Las cuentas registradas en la web social abierta han aumentado en un año, pero el uso mensual no, y los nuevos competidores deben demostrar que la conexión atrae público.',
  },
];

/** What a page in `locale` shows, newest first. */
export function pressArticlesFor(
  locale: Locale,
  articles: readonly PressArticle[] = pressArticles,
): PressArticle[] {
  const translated = new Set(
    articles.filter((article) => article.locale === locale).map((article) => article.outlet),
  );
  return articles
    .filter(
      (article) => article.locale === (translated.has(article.outlet) ? locale : DEFAULT_LOCALE),
    )
    .sort((left, right) => right.date.localeCompare(left.date));
}

/** One entry per outlet, for a logo row: its newest article in `locale`. */
export function pressOutletsFor(
  locale: Locale,
  articles: readonly PressArticle[] = pressArticles,
): PressArticle[] {
  const outlets = new Map<string, PressArticle>();
  for (const article of pressArticlesFor(locale, articles)) {
    if (!outlets.has(article.outlet)) outlets.set(article.outlet, article);
  }
  return [...outlets.values()];
}
