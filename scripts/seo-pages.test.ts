import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { breadcrumbList, faqPage, softwareApplication } from '../src/lib/structuredData';
import { parseGitLogDates } from './git-dates';
import { buildLlmsFull, pageText } from './llms-full';
import { selectorClasses } from './page-styles';
import { contentFiles, matchPageRoute, pageRoutes } from './route-sources';

const ROOT = path.resolve(import.meta.dir, '..');
const routes = pageRoutes(readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8'));

describe('lastmod comes from the files a page is written in', () => {
  test('keeps the newest date of each file', () => {
    const log = '\0' + '2026-03-01T00:00:00Z\n\na.ts\n\0' + '2026-01-01T00:00:00Z\n\na.ts\nb.ts\n';
    expect(Object.fromEntries(parseGitLogDates(log))).toEqual({
      'a.ts': '2026-03-01T00:00:00Z',
      'b.ts': '2026-01-01T00:00:00Z',
    });
  });

  test('finds the page a URL mounts', () => {
    expect(matchPageRoute(routes, '/')?.file).toBe('src/pages/HomePage');
    expect(matchPageRoute(routes, '/os/')?.file).toBe('src/pages/OxyOSPage');
    expect(matchPageRoute(routes, '/help/auth/2fa-setup')?.file).toBe('src/pages/HelpArticlePage');
    expect(matchPageRoute(routes, '/transparency/charter')?.file).toBe(
      'src/pages/CompanyArticlePage',
    );
  });

  test('follows the page into its content and not into the shared frame', () => {
    const files = contentFiles(ROOT, 'src/pages/OxyOSPage');
    expect(files).toContain('src/components/oxyos/OxyOSPage.tsx');
    expect(files.filter((file) => file.startsWith('src/components/layout/'))).toEqual([]);
    expect(files).not.toContain('src/data/appCardImages.ts');
  });
});

describe('structured data', () => {
  test('a product page names its application at its canonical URL', () => {
    expect(
      softwareApplication({
        name: 'Oxy OS',
        path: '/os',
        description: 'd',
        applicationCategory: 'OperatingSystem',
        operatingSystem: 'Linux',
      }),
    ).toMatchObject({ '@type': 'SoftwareApplication', url: 'https://oxy.so/os/' });
  });

  test('only a nested route has a trail, through pages that exist', () => {
    const urlFor = (route: string) => `https://oxy.so${route}`;
    expect(breadcrumbList('/ai', 'Oxy AI', urlFor)).toBeNull();
    const trail = breadcrumbList('/help/auth/2fa-setup', '2FA', urlFor);
    expect(trail?.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Oxy', item: 'https://oxy.so/' },
      { '@type': 'ListItem', position: 2, name: 'Help Center', item: 'https://oxy.so/help' },
      { '@type': 'ListItem', position: 3, name: '2FA', item: 'https://oxy.so/help/auth/2fa-setup' },
    ]);
  });

  test('a FAQ page lists every question it shows', () => {
    const data = faqPage([
      { items: [{ question: 'q1', answer: 'a1' }] },
      { items: [{ question: 'q2', answer: 'a2' }] },
    ]);
    expect(data.mainEntity).toHaveLength(2);
  });
});

describe('llms-full.txt', () => {
  const markup =
    '<header><p>nav</p></header><main><h1>Title</h1><h2>Part <!-- -->one</h2><p>Oxy&#x27;s own.</p><button><p>Buy</p></button><ul><li>Item</li></ul></main>';

  test('takes the prose of <main> only', () => {
    expect(pageText(markup)).toBe("### Part one\n\nOxy's own.\n\n- Item");
  });

  test('follows llms.txt with each page and its questions', () => {
    const text = buildLlmsFull(
      '# Oxy\n',
      [
        {
          url: '/ai',
          description: 'About.',
          markup,
          structuredData: [
            JSON.stringify(faqPage([{ items: [{ question: 'Why?', answer: 'Because.' }] }])),
          ],
        },
      ],
      (route) => `https://oxy.so${route}/`,
    );
    expect(text).toStartWith(
      '# Oxy\n\n# Product pages\n\n## Title\n\nhttps://oxy.so/ai/\n\nAbout.',
    );
    expect(text).toContain('#### Why?\n\nBecause.');
  });
});

describe('route stylesheets', () => {
  test('reads class names from selectors, not from values', () => {
    expect([
      ...selectorClasses('/* .x */@media (min-width:1px){.astro-a .astro-b:hover{margin:.5rem}}'),
    ]).toEqual(['astro-a', 'astro-b']);
  });
});
