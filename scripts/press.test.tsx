import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import PressCard from '../src/components/press/PressCard';
import {
  type PressArticle,
  pressArticles,
  pressArticlesFor,
  pressOutletsFor,
} from '../src/data/press';

const PUBLIC = path.resolve(import.meta.dir, '..', 'public');

function article(outlet: string, locale: PressArticle['locale'], date: string): PressArticle {
  return {
    outlet,
    locale,
    date,
    logo: '/logo.svg',
    url: `https://example.com/${outlet}/${locale}/${date}`,
    headline: `${outlet} ${date}`,
  };
}

const fixtures = [
  article('a', 'en', '2026-01-01'),
  article('a', 'es', '2026-01-01'),
  article('a', 'en', '2026-02-01'),
  article('b', 'en', '2026-03-01'),
];

describe('press coverage in a language', () => {
  test('shows an outlet in the page language, else in English, newest first', () => {
    expect(pressArticlesFor('es', fixtures).map((item) => `${item.outlet}/${item.locale}`)).toEqual(
      ['b/en', 'a/es'],
    );
    expect(pressArticlesFor('ca', fixtures)).toEqual(pressArticlesFor('en', fixtures));
    expect(pressArticlesFor('en', fixtures).map((item) => item.date)).toEqual([
      '2026-03-01',
      '2026-02-01',
      '2026-01-01',
    ]);
  });

  test('has one logo per outlet, linking to its newest article', () => {
    expect(pressOutletsFor('en', fixtures).map((item) => item.url)).toEqual([
      'https://example.com/b/en/2026-03-01',
      'https://example.com/a/en/2026-02-01',
    ]);
  });
});

describe('the published coverage', () => {
  test('ships every logo and an English article for every outlet', () => {
    const english = new Set(pressArticlesFor('en').map((item) => item.outlet));
    for (const item of pressArticles) {
      expect(existsSync(path.join(PUBLIC, item.logo))).toBe(true);
      expect(english.has(item.outlet)).toBe(true);
    }
  });

  test('a card links out in a new tab, in its article language, dated in the page one', () => {
    const [spanish] = pressArticlesFor('es');
    if (!spanish) throw new Error('No press coverage');
    const html = renderToStaticMarkup(<PressCard article={spanish} locale="es" />);

    expect(html).toContain(
      `<a href="${spanish.url}" target="_blank" rel="noopener noreferrer" lang="es"`,
    );
    expect(html).toContain(spanish.headline);
    expect(html).toContain('4 de diciembre de 2026');
  });
});
