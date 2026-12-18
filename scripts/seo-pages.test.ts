import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { breadcrumbList, faqPage, softwareApplication } from '../src/lib/structuredData';
import { parseGitLogDates } from './git-dates';
import { buildLlmsFull, pageText } from './llms-full';
import { splitPageHtml } from './page-html';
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

  test('reads animated lettering by its accessible name', async () => {
    const lettering = '<main><h2 aria-label="Hello"><span>H</span><span>i</span></h2></main>';
    expect(await pageText(lettering)).toBe('### Hello');
  });

  test('keeps words apart across wrappers, and punctuation with its link', async () => {
    const markup = '<main><h2><span>Homiio.</span>Rental</h2><p>See <a>this</a>.</p></main>';
    expect(await pageText(markup)).toBe('### Homiio. Rental\n\nSee this.');
  });

  test('leaves out decoration and product mockups, and reads on after them', async () => {
    const markup =
      '<main><div aria-hidden="true"><p>+12.5</p></div><article data-sample-content><p>Invented post</p></article><div><img src="/a.png" alt=""><p>Real.</p></div></main>';
    expect(await pageText(markup)).toBe('Real.');
  });

  test('takes the prose of <main> only', async () => {
    expect(await pageText(markup)).toBe("### Part one\n\nOxy's own.\n\n- Item");
  });

  test('follows llms.txt with each page and its questions', async () => {
    const text = await buildLlmsFull(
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

describe('a rendered page is divided into its document', () => {
  const sheet = '<style data-bloom-server-style="b">.a>b{content:"<"}</style>';
  const divided = splitPageHtml(
    '<link rel="preload" as="image" href="/a.png"/><title>T</title><meta name="x" content="y"/>' +
      '<style data-bloom-server-style="bloom-fonts">@font-face{font-display:swap}</style>' +
      `<main>${sheet}${sheet}<form action="/x"></form>` +
      '<script type="application/ld+json">{"@type":"FAQPage","a":"<p>"}</script>' +
      '<script id="breadcrumbs" type="application/ld+json">{}</script><h1>H</h1></main>',
  );

  test('keeps preloads and leaves the head tags to renderSEO', async () => {
    expect((await divided).body).toBe(
      '<link rel="preload" as="image" href="/a.png"/><main><form action="/x" inert=""></form><h1>H</h1></main>',
    );
  });

  test('collects each component sheet once and the page own JSON-LD', async () => {
    const parts = await divided;
    expect(parts.componentStyles).toBe(sheet);
    expect(parts.structuredData).toEqual(['{"@type":"FAQPage","a":"<p>"}']);
  });
});

describe('route stylesheets', () => {
  test('reads class names from selectors, not from values', () => {
    expect([
      ...selectorClasses('/* .x */@media (min-width:1px){.astro-a .astro-b:hover{margin:.5rem}}'),
    ]).toEqual(['astro-a', 'astro-b']);
  });
});
