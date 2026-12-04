import { describe, expect, test } from 'bun:test';
import { renderNewsroomIndex, renderSEO } from '../src/entry-server';
import type { NewsroomPostSummary } from '../src/data/newsroom';
import { BLOOM_SEO } from '../src/content/bloom-landing';
import en from '../src/lib/i18n/locales/en';
import {
  INITIAL_NEWSROOM_ARTICLE_COUNT,
  isExternalEntry,
  newsroomIndexEntries,
  orderNewsroomSummaries,
} from '../src/lib/newsroom-index';
import { renderNewsroomCardFirstPaintThemes } from './newsroom-first-paint-theme';
import { buildSiteIdentity, type SeoData } from '../src/lib/seo';
import { localizedSeoCopy } from './localized-seo';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import es from '../src/lib/i18n/locales/es';

const cms: SeoData = {
  oxy: {
    default: null,
    routes: {
      '/pricing': {
        title: 'Plans | Oxy',
        description: 'Choose your Oxy plan.',
        ogImage: '/og-default.png',
      },
    },
  },
  faircoin: { default: null, routes: {} },
};
const input = { title: 'Precios', description: 'Elige tu plan de Oxy.', canonicalPath: '/pricing' };

describe('shared SEO output', () => {
  test('prerender translates marketing copy using the mounted page dictionaries', async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { default: dictionary } = await import(`../src/lib/i18n/locales/${locale}.ts`);
      for (const path of ['/', '/pricing', '/one', '/store', '/company', '/enterprise', '/help']) {
        const copy = localizedSeoCopy(path, dictionary);
        expect(copy?.title).toBeTruthy();
        expect(copy?.description).toBeTruthy();
      }
    }
    expect(localizedSeoCopy('/pricing/', es)).toEqual({
      title: es.pricingHub.seoTitle,
      description: es.pricingHub.description,
    });
    expect(localizedSeoCopy('/apps/mention', es)).toBeNull();
    expect(localizedSeoCopy('/developers/docs', es)).toBeNull();
  });
  test('Bloom uses a bare route for enumeration and localized document URLs in the head', () => {
    expect(BLOOM_SEO.canonicalPath).toBe('/bloom');

    const copy = localizedSeoCopy(BLOOM_SEO.canonicalPath, es);
    const { head } = renderSEO({ ...BLOOM_SEO, ...copy }, null, {
      locale: 'es',
      locales: [
        { code: 'es', translationReady: true },
        { code: 'ca', translationReady: true },
      ],
    });

    expect(head).toContain(es.bloom.seoTitle);
    expect(head).toContain(es.bloom.description);
    expect(head).toContain('rel="canonical" href="https://oxy.so/es/bloom/"');
    expect(head).toContain('hreflang="ca" href="https://oxy.so/ca/bloom/"');
  });

  test('keeps translated metadata when the CMS contains default-language copy', () => {
    const { head } = renderSEO(input, cms, {
      locale: 'es',
      locales: [{ code: 'es', translationReady: true }],
    });
    expect(head).toContain('<title>Precios | Oxy</title>');
    expect(head).toContain('content="Elige tu plan de Oxy."');
    expect(head).toContain('href="https://oxy.so/es/pricing/"');
    expect(head).toContain('property="og:locale:alternate" content="en_US"');
    expect(head).not.toContain('Choose your Oxy plan.');
  });

  test('retains editorial overrides in the default locale', () => {
    const { head } = renderSEO(input, cms);
    expect(head).toContain('<title>Plans | Oxy</title>');
    expect(head).toContain('content="Choose your Oxy plan."');
  });

  test('uses approved brand covers when a page has no editorial image', () => {
    const { head } = renderSEO(input);
    const image = 'https://oxy.so/images/social/oxy.jpg?v=2';
    expect(head).toContain(`property="og:image" content="${image}"`);
    expect(head).toContain(`name="twitter:image" content="${image}"`);
    expect(head).toContain('property="og:image:width" content="1200"');
    expect(head).toContain('property="og:image:height" content="630"');
    expect(head).toContain('property="og:image:type" content="image/jpeg"');
    const { head: editorial } = renderSEO(input, cms);
    expect(editorial).toContain('property="og:image" content="https://oxy.so/og-default.png"');
    expect(editorial).not.toContain('og:image:width');
  });

  test('advertises the dedicated card for an app and its product page', () => {
    const ogImage = 'https://oxy.so/images/social/mention.jpg?v=2';
    for (const canonicalPath of ['/mention/', '/apps/mention']) {
      const { head } = renderSEO({ ...input, canonicalPath, ogImage: '/old.png' });
      expect(head).toContain(`property="og:image" content="${ogImage}"`);
      expect(head).toContain(`name="twitter:image" content="${ogImage}"`);
      expect(head).toContain('property="og:image:width" content="1200"');
      expect(head).toContain('property="og:image:height" content="630"');
    }
    const { head } = renderSEO({ ...input, canonicalPath: '/apps/unlisted', ogImage: '/old.png' });
    expect(head).toContain('property="og:image" content="https://oxy.so/old.png"');
    expect(head).not.toContain('og:image:width');
  });

  test('uses the normal share image on Codea pages', () => {
    for (const canonicalPath of [
      '/codea/',
      '/codea/extension/',
      '/apps/codea/',
      '/apps/codex-extension/',
    ]) {
      const { head } = renderSEO({ ...input, canonicalPath, ogImage: '/og-default.png' });
      expect(head).toContain('property="og:image" content="https://oxy.so/og-default.png"');
      expect(head).toContain('name="twitter:image" content="https://oxy.so/og-default.png"');
      expect(head).not.toContain('og:image:width');
    }
  });

  test('empty editorial fields cannot erase a page title or description', () => {
    const empty: SeoData = {
      ...cms,
      oxy: {
        default: null,
        routes: {
          '/pricing': {
            title: ' ',
            description: '',
            ogImage: '',
          },
        },
      },
    };
    const { head } = renderSEO(input, empty);
    expect(head).toContain('<title>Precios | Oxy</title>');
    expect(head).toContain('content="Elige tu plan de Oxy."');
  });

  test('site identity is valid JSON in the initial HTML with stable entity IDs', () => {
    const { head } = renderSEO(input);
    const scripts = [
      ...head.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ];
    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0][1])).toEqual(buildSiteIdentity());
    expect(head).toContain('content="max-image-preview:large"');
  });

  test('non-indexable pages do not advertise translated alternates', () => {
    const { head } = renderSEO({ ...input, noIndex: true }, null, {
      locales: [{ code: 'es', translationReady: true }],
    });
    expect(head).toContain('content="noindex, nofollow"');
    expect(head).not.toContain('hreflang');
    expect(head).not.toContain('application/ld+json');
  });

  test('external canonicals never advertise a competing locale set', () => {
    const { head } = renderSEO(
      { ...input, canonicalUrl: 'https://mention.org/jobs/example/' },
      null,
      {
        locales: [{ code: 'es', translationReady: true }],
      },
    );
    expect(head).toContain('href="https://mention.org/jobs/example/"');
    expect(head).not.toContain('hreflang');
  });

  test('FairCoin never inherits the Oxy organization or its social identities', () => {
    const data = buildSiteIdentity('fairco.in');
    expect(data['@graph']).toEqual([
      {
        '@type': 'WebSite',
        '@id': 'https://fairco.in/#website',
        name: 'FairCoin',
        url: 'https://fairco.in/',
      },
    ]);
    expect(JSON.stringify(data)).not.toContain('oxy');
  });
});

describe('Newsroom index first paint', () => {
  const posts: NewsroomPostSummary[] = Array.from({ length: 11 }, (_, index) => ({
    slug: `story-${index}`,
    title: `Newsroom story ${index}`,
    resume: '',
    coverImage: index === 3 ? 'https://media.example.com/cover.webp' : undefined,
    categories: ['Product'],
    publishedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
    featured: index === 3,
    themePreset: index === 3 ? 'cobalt' : undefined,
  }));

  test('renders a real heading, featured image and ten canonical article links', () => {
    const ordered = orderNewsroomSummaries(posts).slice(0, INITIAL_NEWSROOM_ARTICLE_COUNT);
    const { body: html, head } = renderNewsroomIndex(ordered, en.newsroom);
    const links = [...html.matchAll(/href="(\/newsroom\/[^"]+\/)"/g)].map((match) => match[1]);

    expect(html).toMatch(/<h1[^>]*>Newsroom<\/h1>/);
    expect(html).toMatch(/<h2[^>]*>Newsroom story 3<\/h2>/);
    expect(head).toContain('rel="preload" as="image" href="https://media.example.com/cover.webp"');
    expect(html).toContain('src="https://media.example.com/cover.webp"');
    expect(html).toContain('data-newsroom-card-theme="cobalt"');
    expect(links.slice(0, 2)).toEqual(['/newsroom/story-3/', '/newsroom/story-10/']);
    expect(links).toHaveLength(10);
    expect(links).not.toContain('/newsroom/story-0/');
  });

  test('scopes only the visible card roles and emits each light and dark recipe once', () => {
    const css = renderNewsroomCardFirstPaintThemes(['cobalt', 'cobalt', 'oxy']);

    expect(css.match(/data-newsroom-card-theme="cobalt"/g)).toHaveLength(2);
    expect(css).toContain('--color-foreground:var(--foreground)');
    expect(css).toContain('--color-muted-foreground:var(--muted-foreground)');
    expect(css).toContain('--color-primary:var(--primary)');
    expect(css).toContain('--color-surface:var(--surface)');
    expect(css).not.toContain('--background');
  });

  test('renders each external item in its language, linking out to its publisher', () => {
    const english = renderNewsroomIndex(newsroomIndexEntries([], 'en'), en.newsroom).body;
    const spanish = renderNewsroomIndex(newsroomIndexEntries([], 'es'), es.newsroom).body;
    const article = 'https://globalworldjournal.com/article/mention-bets-on-the-fediverse';

    expect(english).toContain(`href="${article}" target="_blank" rel="noopener noreferrer"`);
    expect(english).toContain('As social media splinters, Mention bets on the fediverse');
    expect(english).toContain('alt="The Global World Journal"');
    expect(spanish).toContain(
      'href="https://globalworldjournal.com/es/article/mention-apuesta-por-el-fediverso"',
    );
    expect(spanish).not.toContain(article);
    // A language the publisher has not written reads the English entry, marked as English.
    expect(newsroomIndexEntries([], 'ca')).toEqual(newsroomIndexEntries([], 'en'));
  });

  test('adds an external item note line only where the entry sets one', () => {
    const [entry] = newsroomIndexEntries([], 'en');
    if (!entry || !isExternalEntry(entry)) throw new Error('No external newsroom item');
    const render = (note?: string) => renderNewsroomIndex([{ ...entry, note }], en.newsroom).body;
    const line = /<span class="text-xs text-muted-foreground">([^<]*)<\/span>/;

    expect(render()).not.toMatch(line);
    expect(render('A line under the entry').match(line)?.[1]).toBe('A line under the entry');
  });

  test('keeps the real heading when publication data is temporarily unavailable', () => {
    const { body: html, head } = renderNewsroomIndex([], en.newsroom);
    expect(head).toBe('');
    expect(html).toMatch(/<h1[^>]*>Newsroom<\/h1>/);
    expect(html).not.toContain('/newsroom/');
  });
});
