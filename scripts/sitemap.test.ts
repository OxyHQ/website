import { describe, expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import {
  buildSitemapIndexXml,
  buildSitemapXml,
  LIVE_SITEMAP_CHILDREN,
  SITEMAP_CHILDREN,
} from './sitemap';

describe('sitemap alternates for data-translated documents', () => {
  const options = { siteUrl: 'https://oxy.so', defaultLocale: 'en', localeCodes: ['es', 'ca'] };
  const post = { path: '/newsroom/a-post', changefreq: 'monthly', priority: 0.7 };

  test('lists only the locales the document is translated into', () => {
    const xml = buildSitemapXml([{ ...post, translatedLocales: ['es'] }], options);
    expect(xml).toContain('hreflang="es" href="https://oxy.so/es/newsroom/a-post/"');
    expect(xml).toContain('hreflang="x-default" href="https://oxy.so/newsroom/a-post/"');
    expect(xml).not.toContain('/ca/newsroom/a-post/');
  });

  test('an untranslated document is a bare URL with no alternates', () => {
    const xml = buildSitemapXml([{ ...post, translatedLocales: [] }], options);
    expect(xml).toContain('<loc>https://oxy.so/newsroom/a-post/</loc>');
    expect(xml).not.toContain('xhtml:link');
    expect(xml).not.toContain('/es/');
  });

  test('a document that states nothing keeps every translation-ready locale', () => {
    const xml = buildSitemapXml([post], options);
    expect(xml).toContain('hreflang="es" href="https://oxy.so/es/newsroom/a-post/"');
    expect(xml).toContain('hreflang="ca" href="https://oxy.so/ca/newsroom/a-post/"');
  });
});

describe('sitemap presentation', () => {
  test('associates the generated sitemap with its human-readable stylesheet', () => {
    const xml = buildSitemapXml(
      [
        { path: '/', changefreq: 'weekly', priority: 1 },
        { path: '/pricing', changefreq: 'monthly', priority: 0.9 },
      ],
      { siteUrl: 'https://oxy.so', defaultLocale: 'en', localeCodes: ['es'] },
    );

    expect(xml).toStartWith('<?xml version="1.0" encoding="UTF-8"?>\n');
    expect(xml).toContain('<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>');
    expect(xml).toContain('<loc>https://oxy.so/</loc>');
    expect(xml).toContain('<loc>https://oxy.so/pricing/</loc>');
    expect(xml).toContain('hreflang="es" href="https://oxy.so/es/pricing/"');
    expect(xml).not.toContain('href="https://oxy.so/pricing"');
  });

  test('indexes the developer docs apart, each child dated by its newest URL', () => {
    const entry = (path: string, lastmod: string) => ({
      path,
      lastmod,
      changefreq: 'monthly',
      priority: 0.5,
    });
    const entries = [
      entry('/pricing', '2026-01-02'),
      entry('/developers/docs', '2026-03-01'),
      entry('/developers/docs/core/1.0.0', '2026-02-01'),
    ];
    const children = SITEMAP_CHILDREN.map(({ file, includes }) => ({
      file,
      entries: entries.filter((item) => includes(item.path)),
    }));

    expect(children.map((child) => child.entries.map((item) => item.path))).toEqual([
      ['/pricing', '/developers/docs'],
      ['/developers/docs/core/1.0.0'],
    ]);

    const index = buildSitemapIndexXml(children, 'https://oxy.so');
    expect(index).toContain('<sitemapindex');
    expect(index).toContain(
      '<loc>https://oxy.so/sitemap-pages.xml</loc>\n    <lastmod>2026-03-01</lastmod>',
    );
    expect(index).toContain(
      '<loc>https://oxy.so/sitemap-docs.xml</loc>\n    <lastmod>2026-02-01</lastmod>',
    );
  });

  test('leaves the Newsroom to the edge: no built child lists it, the index points at the live one', () => {
    const entry = (path: string) => ({
      path,
      lastmod: '2026-12-01',
      changefreq: 'monthly',
      priority: 0.7,
    });
    const entries = [entry('/pricing'), entry('/newsroom'), entry('/newsroom/a-post')];
    const owners = (path: string) =>
      [...SITEMAP_CHILDREN, ...LIVE_SITEMAP_CHILDREN]
        .filter(({ includes }) => includes(path))
        .map(({ file }) => file);

    expect(entries.map((item) => owners(item.path))).toEqual([
      ['sitemap-pages.xml'],
      ['sitemap-newsroom.xml'],
      ['sitemap-newsroom.xml'],
    ]);
    // A page that merely starts with the same letters is not the Newsroom.
    expect(owners('/newsroom-archive')).toEqual(['sitemap-pages.xml']);

    const built = SITEMAP_CHILDREN.map(({ file, includes }) => ({
      file,
      entries: entries.filter((item) => includes(item.path)),
    }));
    const index = buildSitemapIndexXml(built, 'https://oxy.so');
    // Its URLs carry their own dates, so the index states none for it.
    expect(index).toContain('<loc>https://oxy.so/sitemap-newsroom.xml</loc>\n  </sitemap>');
    expect(index).not.toContain('sitemap-newsroom.xml</loc>\n    <lastmod>');
    expect(built.flatMap((child) => child.entries.map((item) => item.path))).toEqual(['/pricing']);
  });

  test('ships an XSLT 1.0 view that understands the sitemap namespace', async () => {
    const stylesheet = await readFile(new URL('../public/sitemap.xsl', import.meta.url), 'utf8');

    expect(stylesheet).toContain('version="1.0"');
    expect(stylesheet).toContain('xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(stylesheet).toContain('select="sitemap:urlset/sitemap:url"');
    expect(stylesheet).toContain('select="sitemap:sitemapindex/sitemap:sitemap"');
  });
});

describe('sitemap and the Newsroom preview', () => {
  test('never lists a preview address, whoever supplies the entries', () => {
    const xml = buildSitemapXml(
      [
        { path: '/newsroom/a-post', changefreq: 'monthly', priority: 0.7 },
        { path: '/newsroom/preview/a-draft', changefreq: 'monthly', priority: 0.7 },
        { path: '/es/newsroom/preview/a-draft/', changefreq: 'monthly', priority: 0.7 },
      ],
      {
        siteUrl: 'https://oxy.so',
        defaultLocale: 'en',
        localeCodes: ['es'],
        listTranslations: true,
      },
    );
    expect(xml).toContain('/newsroom/a-post/');
    expect(xml).not.toContain('preview');
    expect(xml).not.toContain('a-draft');
  });
});
