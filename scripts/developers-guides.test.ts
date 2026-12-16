import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { docsNavigationPrefix } from '../src/components/docs/docsNavigation';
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
  test('localized landings link straight to the shared Docs tree', () => {
    for (const prefix of ['', '/es', '/ca']) {
      expect(docsNavigationPrefix(`${prefix}/developers/`)).toBe('');
      expect(docsNavigationPrefix(`${prefix}/developers/docs/`)).toBe(prefix);
      expect(docsNavigationPrefix(`${prefix}/developers/docs/api/`)).toBe(prefix);
    }
  });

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
      if (kit.id === 'services') {
        // The current guide specifies the React major. Its installation instructions
        // ship in the README of that release, since Services 17 only ships Bloom UI.
        const manifest = new URL(import.meta.resolve('@oxy.so/services/package.json'));
        const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
        const major = version.split('.')[0];
        expect(source).toContain(`React and Expo apps stay on \`@oxy.so/services\` ${major}.x`);
        expect(kit.packages).toBe(`@oxy.so/services@${major} @oxy.so/core`);
        const setup = readFileSync(new URL('README.md', manifest), 'utf8');
        expect(setup.split('\n')).toContain('bun add @oxy.so/services @oxy.so/core');
        return;
      }
      expect(source.split('\n')).toContain(`bun add ${kit.packages}`);
    });
  }
});
