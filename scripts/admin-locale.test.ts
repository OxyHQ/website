import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * The admin is one language, English, on purpose, and this pins why that is a
 * whole and not a half.
 *
 * `/admin/*` is mounted outside `LocaleLayout`, so it has no `LocaleProvider`:
 * no locale comes from the URL (`/es/admin/` is the site's "Page not found"),
 * none from a stored preference, and there is no picker. Its document is always
 * `lang="en"`. The "locales" inside the admin are the languages of the CONTENT
 * being edited (`LocaleSwitcher`, `TranslationEditor`), not the interface.
 *
 * An interface that is translated in part is worse than one that is not, so
 * nothing in the admin may start reading the site's dictionaries one string at a
 * time. Translating the admin means mounting it inside `LocaleProvider`, adding
 * the locale routes and translating every string in every locale together; do
 * that in one change and delete this test with it.
 */

const ROOT = path.resolve(import.meta.dir, '..', 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(name) ? [full] : [];
  });
}

const ADMIN_FILES = [
  ...sourceFiles(path.join(ROOT, 'components/admin')),
  path.join(ROOT, 'pages/AdminPage.tsx'),
];

describe('the admin interface is English throughout', () => {
  test('no admin file reads the site dictionaries', () => {
    const offenders = ADMIN_FILES.filter((file) => {
      const source = readFileSync(file, 'utf8');
      return (
        /from ['"][./]*(?:\.\.\/)*lib\/i18n(?:\/[\w-]+)?['"]/.test(source) ||
        /\buseTranslation\(/.test(source) ||
        /\buseLocaleContext\(/.test(source)
      );
    });
    expect(offenders.map((file) => path.relative(ROOT, file))).toEqual([]);
  });

  test('/admin is mounted outside the locale provider, and has no locale-prefixed twin', () => {
    const app = readFileSync(path.join(ROOT, 'App.tsx'), 'utf8');
    const admin = app.indexOf('path="/admin/*"');
    const localeLayout = app.indexOf('<Route path="/" element={<LocaleLayout />}>');
    expect(admin).toBeGreaterThan(-1);
    expect(localeLayout).toBeGreaterThan(admin);
    // The locale branches mount the PUBLIC route table only.
    expect(app).not.toMatch(/path=\{?[`'"]\/?:?locale\/admin/);
  });
});
