import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { HELP_ARTICLE_SLUG as SERVER_SLUG } from '../server/constants/helpSlug';
import { HELP_CATEGORY_IDS } from '../src/lib/helpCategories';
import {
  HELP_ARTICLE_SLUG,
  helpCmsCategoryId,
  helpCmsDescription,
  helpCmsPath,
  helpCmsReadingMinutes,
  isHelpCmsTranslated,
} from '../src/lib/helpCms';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import en from '../src/lib/i18n/locales/en';
import { parseFrontmatter } from './mdx-frontmatter';

/* The help centre as data: what makes a CMS article a public address, and that
   the repository's own articles and the interface are complete in the languages
   the site says it serves. */

const HELP_DIR = path.join(import.meta.dir, '..', 'src', 'content', 'help');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
  );
}

describe('a CMS help article address', () => {
  test('the site and the API enforce the same slug rule', () => {
    expect(HELP_ARTICLE_SLUG.source).toBe(SERVER_SLUG.source);
    expect(HELP_ARTICLE_SLUG.flags).toBe(SERVER_SLUG.flags);
  });

  test('is one segment, in the language it is written in', () => {
    expect(helpCmsPath('reset-password')).toBe('/help/reset-password/');
    expect(helpCmsPath('reset-password', 'en')).toBe('/help/reset-password/');
    expect(helpCmsPath('reset-password', 'es')).toBe('/es/help/reset-password/');
  });

  test('exists in a language only where the article is translated', () => {
    expect(isHelpCmsTranslated({ translatedLocales: ['es'] }, 'es')).toBe(true);
    expect(isHelpCmsTranslated({ translatedLocales: ['es'] }, 'ca')).toBe(false);
    expect(isHelpCmsTranslated({}, 'en')).toBe(true);
    expect(isHelpCmsTranslated({}, 'es')).toBe(false);
  });
});

describe('what a CMS article says about itself', () => {
  test('its description is its summary, or the opening of its body', () => {
    expect(helpCmsDescription({ summary: ' Reset it. ', content: 'Body' })).toBe('Reset it.');
    const fromBody = helpCmsDescription({
      summary: '',
      content: `# Title\n\n**Open** [Accounts](https://accounts.oxy.so/) now. ${'Word '.repeat(80)}`,
    });
    expect(fromBody.startsWith('Title Open Accounts now. Word')).toBe(true);
    expect(fromBody.endsWith('…')).toBe(true);
    expect(fromBody.length).toBeLessThanOrEqual(161);
    expect(fromBody).not.toMatch(/[*#[\]()]/);
  });

  test('its topic is a help-centre topic or nothing', () => {
    expect(helpCmsCategoryId({ category: { slug: 'account' } })).toBe('account');
    expect(helpCmsCategoryId({ category: { slug: 'cooking' } })).toBeNull();
    expect(helpCmsCategoryId({ category: 'someid' })).toBeNull();
    expect(helpCmsCategoryId({ category: null })).toBeNull();
  });

  test('its reading time is at least a minute', () => {
    expect(helpCmsReadingMinutes('short')).toBe(1);
    expect(helpCmsReadingMinutes('word '.repeat(450))).toBe(3);
  });
});

describe('the articles kept in the repository', () => {
  const files = walk(HELP_DIR).filter((file) => file.endsWith('.mdx'));
  const sources = files.filter((file) => !/\.[a-z]{2}\.mdx$/.test(file));

  test('every article is translated into Spanish and Catalan, with the same shape', () => {
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) {
      const base = source.replace(/\.mdx$/, '');
      const english = parseFrontmatter(readFileSync(source, 'utf8'));
      for (const locale of ['es', 'ca']) {
        const file = `${base}.${locale}.mdx`;
        const translated = parseFrontmatter(readFileSync(file, 'utf8'));
        const where = path.relative(HELP_DIR, file);
        expect(translated.title, where).toBeTruthy();
        expect(translated.description, where).toBeTruthy();
        expect(translated.title, `${where} title is still English`).not.toBe(english.title);
        expect(translated.description, `${where} description is still English`).not.toBe(
          english.description,
        );
        for (const key of ['category', 'order', 'audience', 'featured', 'updated']) {
          expect(translated[key], `${where} ${key}`).toEqual(english[key]);
        }
      }
    }
  });

  test('every article sits in a topic the help centre lists', () => {
    for (const source of sources) {
      const { category } = parseFrontmatter(readFileSync(source, 'utf8'));
      expect(HELP_CATEGORY_IDS as readonly unknown[], path.relative(HELP_DIR, source)).toContain(
        category,
      );
    }
  });

  test('no article claims what the site does not say of itself', () => {
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      expect(text, path.relative(HELP_DIR, file)).not.toMatch(
        /open[- ]source|ad[- ]free|since 2012|desde 2012|des del 2012|código abierto|codi obert/i,
      );
    }
  });
});

describe('the help centre interface', () => {
  const { help } = en;

  test('names every topic and the unavailable state in all fifteen languages', async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const dictionary = (await import(`../src/lib/i18n/locales/${locale}.ts`)).default;
      for (const id of HELP_CATEGORY_IDS) {
        const name = dictionary.help.categories[id];
        expect(name, `${locale} help.categories.${id}`).toBeTruthy();
        // A topic named as in English is a product (Inbosh, Console) or the
        // word the language itself uses (Italian "Account").
        const sameWord = ['inbox', 'console'].includes(id) || (locale === 'it' && id === 'account');
        if (locale !== 'en' && !sameWord) {
          expect(name, `${locale} help.categories.${id} is still English`).not.toBe(
            help.categories[id],
          );
        }
      }
      if (locale !== 'en') {
        expect(dictionary.help.articleUnavailable, `${locale} articleUnavailable`).not.toBe(
          help.articleUnavailable,
        );
      }
    }
  });

  test('carries every help string in the four languages that used to fall back to English', async () => {
    const identicalInEnglish = new Set(['articleCountOne', 'helpfulNo']);
    for (const locale of ['bn', 'hi', 'id', 'ru']) {
      const dictionary = (await import(`../src/lib/i18n/locales/${locale}.ts`)).default;
      for (const key of Object.keys(help) as Array<keyof typeof help>) {
        if (typeof help[key] !== 'string' || identicalInEnglish.has(key)) continue;
        expect(dictionary.help[key], `${locale} help.${key}`).not.toBe(help[key]);
      }
    }
  });
});
