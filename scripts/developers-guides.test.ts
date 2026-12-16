import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { developerKits, signInGuides } from '../src/data/developers';
import type { SyncedIndex } from './types';
import synced from '../src/content/_synced/index.json';

function latestGuide(href: string) {
  const [, , , shortName, ...path] = href.split('/');
  const pkg = (synced as SyncedIndex).packages.find((item) => item.shortName === shortName);
  const page = pkg?.versions
    .find((version) => version.version === pkg.latestVersion)
    ?.pages.find((item) => item.slug === path.filter(Boolean).join('/'));
  if (!page) throw new Error(`Missing current documentation for ${href}`);
  return page;
}

describe('developer landing', () => {
  test('sign-in guides resolve to published pages', () => {
    for (const guide of signInGuides) expect(latestGuide(guide.href).file).toBeTruthy();
  });
  for (const kit of developerKits) {
    test(`${kit.name} install command matches the setup guide`, () => {
      const page = latestGuide(kit.href);
      const source = readFileSync(
        new URL(`../src/content/_synced/${page.file}`, import.meta.url),
        'utf8',
      );
      expect(page.file.startsWith(`${kit.id}/`)).toBe(true);
      expect(source.split('\n')).toContain(`bun add ${kit.packages}`);
    });
  }
});
