import { describe, expect, test } from 'bun:test';
import { docsProductIntro, withDocsIntro } from '../src/content/docs-intro';
import { docsPageTitle } from '../src/content/docs-titles';
import type { SyncedIndex } from './types';
import indexJson from '../src/content/_synced/index.json';

const peable = { displayName: 'Peable', shortName: 'peable' };

describe('documentation page titles', () => {
  test('a package index is not titled twice with its own name', () => {
    expect(docsPageTitle('Peable', peable)).toBe('Peable developer documentation: payments API');
    expect(docsPageTitle('Mention', { displayName: 'Mention', shortName: 'mention' })).toBe(
      'Mention developer documentation',
    );
    expect(docsPageTitle('bloom', { displayName: 'Bloom', shortName: 'bloom' })).toBe(
      'Bloom developer documentation',
    );
  });

  test('any other page keeps `<page>, <package>`', () => {
    expect(docsPageTitle('Quickstart', peable)).toBe('Quickstart, Peable');
    expect(docsPageTitle('Objects: Price', peable)).toBe('Objects: Price, Peable');
  });

  test('no synced page is titled with the same word twice', () => {
    const index = indexJson as unknown as SyncedIndex;
    for (const pkg of index.packages) {
      for (const version of pkg.versions) {
        for (const page of version.pages) {
          const doubled = `${pkg.displayName}, ${pkg.displayName}`.toLowerCase();
          expect(docsPageTitle(page.title, pkg).toLowerCase()).not.toBe(doubled);
        }
      }
    }
  });
});

describe('the Peable documentation index introduction', () => {
  test('links to Peable and to its page on oxy.so, with the anchors asked for', () => {
    const parts = docsProductIntro('peable') ?? [];
    const links = parts.filter((part) => typeof part !== 'string');
    expect(links).toEqual([
      { label: 'Peable', href: 'https://peable.to/' },
      { label: 'Peable payment features', href: '/peable/' },
    ]);
    const markdown = withDocsIntro('peable', '# Peable\n\nWelcome.\n');
    expect(markdown.startsWith('[Peable](https://peable.to/) is')).toBe(true);
    expect(markdown).toContain('[Peable payment features](/peable/)');
    expect(markdown).not.toContain('# Peable');
    expect(markdown).toContain('Welcome.');
  });

  test('other packages are left as they are', () => {
    expect(docsProductIntro('mention')).toBeNull();
    expect(withDocsIntro('mention', '# Mention\n')).toBe('# Mention\n');
  });
});
