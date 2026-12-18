import { describe, expect, test } from 'bun:test';
import { renderNewsroomIndex, renderSEO } from '../src/entry-server';
import type { NewsroomPostSummary } from '../src/data/newsroom';
import { BLOOM_SEO } from '../src/content/bloom-landing';
import en from '../src/lib/i18n/locales/en';
import { INITIAL_NEWSROOM_ARTICLE_COUNT, orderNewsroomSummaries } from '../src/lib/newsroom-index';
import { renderNewsroomCardFirstPaintThemes } from './newsroom-first-paint-theme';
import { buildSiteIdentity, type SeoData } from '../src/lib/seo';
import { localizedSeoCopy } from './localized-seo';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import es from '../src/lib/i18n/locales/es';
import ca from '../src/lib/i18n/locales/ca';

/** Every string leaf of a dictionary node, in key order. */
const strings = (node: unknown): string[] =>
  typeof node === 'string'
    ? [node]
    : node && typeof node === 'object'
      ? Object.values(node).flatMap(strings)
      : [];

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
      title: es.pricingHub.pricingPageSeoTitle,
      description: es.pricingHub.description,
    });
    expect(localizedSeoCopy('/apps/mention', es)).toBeNull();
    expect(localizedSeoCopy('/developers/docs', es)).toBeNull();
  });
  test('the Mention page is titled and described in the language of its URL', () => {
    expect(localizedSeoCopy('/mention', en)?.title).toBe(
      'Mention: a social network connected to the Fediverse and Bluesky',
    );
    expect(localizedSeoCopy('/mention', es)?.title).toBe(
      'Mention: una red social conectada al Fediverso y a Bluesky',
    );
    expect(localizedSeoCopy('/mention', ca)?.title).toBe(
      'Mention: una xarxa social connectada al Fedivers i a Bluesky',
    );
    expect(es.mentionPage.sentence).toBe(
      'Mention es la red social de Oxy, conectada al Fediverso y a Bluesky',
    );
    expect(ca.mentionPage.sentence).toBe(
      "Mention és la xarxa social d'Oxy, connectada al Fedivers i a Bluesky",
    );
    const forbidden =
      /open[- ]source|ad-free|no ads|sin anuncios|sense anuncis|open social network|red social abierta|xarxa social oberta/i;
    for (const dictionary of [en, es, ca]) {
      expect(Object.keys(dictionary.mentionPage).length).toBe(Object.keys(en.mentionPage).length);
      for (const text of Object.values(dictionary.mentionPage)) expect(text).not.toMatch(forbidden);
    }
  });
  test('the Newsroom is titled and described in the language of its URL', () => {
    expect(localizedSeoCopy('/newsroom', en)).toEqual({
      title: 'Newsroom',
      description:
        'Announcements, product updates and engineering posts from across the Oxy ecosystem.',
    });
    expect(localizedSeoCopy('/newsroom', es)).toEqual({
      title: 'Sala de prensa',
      description:
        'Anuncios, novedades de producto y artículos de ingeniería de todo el ecosistema Oxy.',
    });
    expect(localizedSeoCopy('/newsroom', ca)).toEqual({
      title: 'Sala de premsa',
      description: "Anuncis, novetats de producte i articles d'enginyeria de tot l'ecosistema Oxy.",
    });

    const { head } = renderSEO(
      { ...localizedSeoCopy('/newsroom', ca)!, canonicalPath: '/newsroom' },
      null,
      {
        locale: 'ca',
        locales: [
          { code: 'es', translationReady: true },
          { code: 'ca', translationReady: true },
        ],
      },
    );
    expect(head).toContain('<title>Sala de premsa | Oxy</title>');
    expect(head).toContain('property="og:title" content="Sala de premsa | Oxy"');
    expect(head).toContain(
      'property="og:description" content="Anuncis, novetats de producte i articles d&#x27;enginyeria de tot l&#x27;ecosistema Oxy."',
    );
    expect(head).toContain('rel="canonical" href="https://oxy.so/ca/newsroom/"');
    for (const [code, path] of [
      ['en', '/newsroom/'],
      ['es', '/es/newsroom/'],
      ['ca', '/ca/newsroom/'],
      ['x-default', '/newsroom/'],
    ]) {
      expect(head).toContain(`hreflang="${code}" href="https://oxy.so${path}"`);
    }
  });

  test('every locale carries the Newsroom toolbar, categories and Keep up to date copy', async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { default: dictionary } = await import(`../src/lib/i18n/locales/${locale}.ts`);
      expect(Object.keys(dictionary.newsroom.categories)).toEqual(
        Object.keys(en.newsroom.categories),
      );
      expect(Object.keys(dictionary.keepUpToDate.cards)).toEqual(
        Object.keys(en.keepUpToDate.cards),
      );
      // The two locales the site publishes: a string left in English would pass the
      // key check above, so compare the values. Brand names and "Blog" are the same.
      if (locale !== 'es' && locale !== 'ca') continue;
      const sameAsEnglish = new Set(['LinkedIn', 'X', 'Blog']);
      for (const block of ['newsroom', 'keepUpToDate'] as const) {
        const own = strings(dictionary[block]);
        const source = strings(en[block]);
        expect(own.length).toBe(source.length);
        own.forEach((text, index) => {
          if (sameAsEnglish.has(text)) return;
          expect(text, `${locale}.${block}[${index}]`).not.toBe(source[index]!);
        });
      }
    }
  });

  test('the Catalan nav says where the money comes from in the plural', () => {
    expect(ca.nav.howBusinessWorksDesc).toBe('D’on venen els diners i què ens neguem a guanyar');
    for (const text of strings(ca)) expect(text).not.toMatch(/D[’']on ve els/i);
  });

  test('a Newsroom article is canonical in a locale only where it is translated', () => {
    const locales = [
      { code: 'es', translationReady: true },
      { code: 'ca', translationReady: true },
    ];
    const article = {
      title: 'Mention se vuelve más inteligente',
      description: 'Un resumen.',
      canonicalPath: '/newsroom/a-post',
    };
    const head = (locale: string | undefined, translatedLocales?: string[]) =>
      renderSEO({ ...article, translatedLocales }, null, { locale, locales }).head;

    // Translated into Spanish only.
    const es = head('es', ['es']);
    expect(es).toContain('rel="canonical" href="https://oxy.so/es/newsroom/a-post/"');
    expect(es).toContain('hreflang="en" href="https://oxy.so/newsroom/a-post/"');
    expect(es).toContain('hreflang="es" href="https://oxy.so/es/newsroom/a-post/"');
    expect(es).toContain('hreflang="x-default" href="https://oxy.so/newsroom/a-post/"');
    expect(es).not.toContain('hreflang="ca"');

    const en = head(undefined, ['es']);
    expect(en).toContain('rel="canonical" href="https://oxy.so/newsroom/a-post/"');
    expect(en).toContain('hreflang="es"');
    expect(en).not.toContain('hreflang="ca"');

    // The Catalan URL shows the English text: it defers to the English URL and
    // joins no hreflang set.
    const ca = head('ca', ['es']);
    expect(ca).toContain('rel="canonical" href="https://oxy.so/newsroom/a-post/"');
    expect(ca).toContain('property="og:url" content="https://oxy.so/newsroom/a-post/"');
    expect(ca).not.toContain('hreflang=');

    // Nothing translated: the default URL advertises no alternates either.
    expect(head(undefined, [])).not.toContain('hreflang=');
    expect(head('es', [])).toContain('rel="canonical" href="https://oxy.so/newsroom/a-post/"');

    // Translation data not known: behave as every other route does.
    expect(head('ca')).toContain('rel="canonical" href="https://oxy.so/ca/newsroom/a-post/"');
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

  test('the Oxy organization lists its former names once each, describes the project and has no founding date', () => {
    const graph = buildSiteIdentity()['@graph'] as Record<string, unknown>[];
    const organization = graph.find((node) => node['@type'] === 'Organization');
    expect(organization).not.toHaveProperty('foundingDate');
    expect(String(organization?.description).toLowerCase()).toContain('project since 2012');
    const names = organization?.alternateName as string[];
    expect(names).toEqual(expect.arrayContaining(['Oxy Platforms', 'OxyHQ', 'DumDarac', 'Kaana']));
    expect(new Set(names).size).toBe(names.length);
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
        alternateName: ['Fair Coin'],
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

  test('keeps the real heading when publication data is temporarily unavailable', () => {
    const { body: html, head } = renderNewsroomIndex([], en.newsroom);
    expect(head).toBe('');
    expect(html).toMatch(/<h1[^>]*>Newsroom<\/h1>/);
    expect(html).not.toContain('/newsroom/');
  });
});
