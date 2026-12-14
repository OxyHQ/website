import { describe, expect, test } from 'bun:test';
import { renderSEO, renderStructuredData } from '../src/entry-server';
import {
  NEWSROOM_PRERENDER_MARKER,
  buildNewsroomRoutes,
  renderNewsroomBootstrapTemplate,
  renderNewsroomIndexBootstrapTemplate,
} from './newsroom-prerender';
import {
  buildNewsroomArticleStructuredData,
  buildNewsroomCollectionStructuredData,
  newsroomDocumentLocale,
  newsroomSeoCopy,
  normalizeNewsroomSeoTitle,
} from '../src/lib/newsroomSeo';

const brand = {
  origin: 'https://oxy.so',
  siteName: 'Oxy',
  ogImage: 'https://oxy.so/og-default.png',
};

const post = {
  slug: 'a-faster-newsroom',
  title: 'A faster Newsroom',
  resume: 'How the Newsroom became faster.',
  coverImage: '/images/newsroom/faster.webp',
  publishedAt: '2026-08-29T10:00:00.000Z',
  updatedAt: '2026-08-30T12:00:00.000Z',
  authorUsername: 'nate',
  categories: ['Engineering'],
  tags: ['performance', 'web'],
};

describe('Newsroom SEO title', () => {
  test('removes every editorial brand suffix before SEO appends one', () => {
    expect(normalizeNewsroomSeoTitle('A faster Newsroom | Oxy', 'Oxy')).toBe('A faster Newsroom');
    expect(normalizeNewsroomSeoTitle('A faster Newsroom | Oxy | Oxy', 'Oxy')).toBe(
      'A faster Newsroom',
    );
    expect(normalizeNewsroomSeoTitle('How Oxy works', 'Oxy')).toBe('How Oxy works');
  });

  test('renders one suffix plus canonical and translation-ready hreflang', () => {
    const title = normalizeNewsroomSeoTitle('A faster Newsroom | Oxy', 'Oxy');
    const { head } = renderSEO(
      {
        title,
        description: post.resume,
        canonicalPath: `/newsroom/${post.slug}`,
        ogType: 'article',
      },
      null,
      { locales: [{ code: 'es', translationReady: true }] },
    );

    expect(head).toContain('<title>A faster Newsroom | Oxy</title>');
    expect(head).not.toContain('| Oxy | Oxy');
    expect(head).toContain('rel="canonical" href="https://oxy.so/newsroom/a-faster-newsroom/"');
    expect(head).toContain('hreflang="es" href="https://oxy.so/es/newsroom/a-faster-newsroom/"');
    expect(head).toContain(
      'hreflang="x-default" href="https://oxy.so/newsroom/a-faster-newsroom/"',
    );
  });

  test('normalizes an exact-route CMS override too', () => {
    const canonicalPath = `/newsroom/${post.slug}`;
    const { head } = renderSEO(
      { title: post.title, description: post.resume, canonicalPath },
      {
        oxy: {
          default: null,
          routes: {
            [canonicalPath]: {
              title: 'A faster Newsroom | Oxy | Oxy',
              description: post.resume,
              ogImage: '',
            },
          },
        },
        faircoin: { default: null, routes: {} },
      },
    );

    expect(head).toContain('<title>A faster Newsroom | Oxy</title>');
    expect(head).not.toContain('| Oxy | Oxy');
  });
});

describe('Newsroom structured data', () => {
  test('describes the article and its breadcrumbs with real editorial fields', () => {
    const data = buildNewsroomArticleStructuredData(post, brand);
    const graph = data['@graph'] as Array<Record<string, unknown>>;
    const article = graph.find((entry) => entry['@type'] === 'NewsArticle');
    const breadcrumbs = graph.find((entry) => entry['@type'] === 'BreadcrumbList');

    expect(article).toMatchObject({
      headline: post.title,
      image: 'https://oxy.so/images/newsroom/faster.webp',
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      articleSection: 'Engineering',
      keywords: ['performance', 'web'],
    });
    expect(article?.author).toMatchObject({
      '@type': 'Person',
      name: 'nate',
      url: 'https://oxy.so/u/nate/',
    });
    expect(breadcrumbs?.itemListElement).toHaveLength(3);
  });

  test('links a mixed-case author handle to the lowercase profile', () => {
    const data = buildNewsroomArticleStructuredData({ ...post, authorUsername: 'Nate' }, brand);
    const graph = data['@graph'] as Array<Record<string, unknown>>;
    const article = graph.find((entry) => entry['@type'] === 'NewsArticle');
    expect(article?.author).toMatchObject({ url: 'https://oxy.so/u/nate/' });
  });

  test('adds a real ItemList to the Newsroom collection', () => {
    const data = buildNewsroomCollectionStructuredData(
      [post],
      brand,
      'Newsroom',
      'Latest Oxy news.',
    );
    const graph = data['@graph'] as Array<Record<string, unknown>>;
    const collection = graph.find((entry) => entry['@type'] === 'CollectionPage');
    const list = graph.find((entry) => entry['@type'] === 'ItemList');

    expect(collection?.mainEntity).toEqual({ '@id': 'https://oxy.so/newsroom/#articles' });
    expect(list).toMatchObject({ numberOfItems: 1 });
    expect(list?.itemListElement).toEqual([
      {
        '@type': 'ListItem',
        position: 1,
        name: post.title,
        url: 'https://oxy.so/newsroom/a-faster-newsroom/',
      },
    ]);
  });

  test('a translated Newsroom collection names its own URL and language', () => {
    const data = buildNewsroomCollectionStructuredData(
      [post],
      brand,
      'Sala de premsa',
      'Anuncis i novetats.',
      'ca',
    );
    const graph = data['@graph'] as Array<Record<string, unknown>>;
    const collection = graph.find((entry) => entry['@type'] === 'CollectionPage');

    expect(collection).toMatchObject({
      '@id': 'https://oxy.so/ca/newsroom/#collection',
      name: 'Sala de premsa',
      description: 'Anuncis i novetats.',
      url: 'https://oxy.so/ca/newsroom/',
      inLanguage: 'ca',
    });
    expect(collection?.mainEntity).toEqual({ '@id': 'https://oxy.so/ca/newsroom/#articles' });
  });

  test('an article names the locale of the text it is actually served in', () => {
    expect(newsroomDocumentLocale({ translatedLocales: ['es'] }, 'es')).toBe('es');
    expect(newsroomDocumentLocale({ translatedLocales: ['es'] }, 'ca')).toBe('en');
    expect(newsroomDocumentLocale({ translatedLocales: [] }, 'es')).toBe('en');
    expect(newsroomDocumentLocale({}, 'ca')).toBe('ca');
    expect(newsroomDocumentLocale({ translatedLocales: ['es'] })).toBe('en');

    const data = buildNewsroomArticleStructuredData(
      post,
      brand,
      newsroomDocumentLocale({ translatedLocales: ['es'] }, 'ca'),
    );
    const article = (data['@graph'] as Array<Record<string, unknown>>).find(
      (entry) => entry['@type'] === 'NewsArticle',
    );
    expect(article?.['@id']).toBe('https://oxy.so/newsroom/a-faster-newsroom/#article');
    expect(article?.inLanguage).toBeUndefined();
  });

  test('serializes CMS text without allowing a script breakout', () => {
    const html = renderStructuredData({
      '@context': 'https://schema.org',
      name: '</script><script>alert(1)</script>',
    });

    expect(html).toContain('type="application/ld+json"');
    expect(html).not.toContain('</script><script>');
    expect(html).toContain('\\u003c/script\\u003e');
  });
});

describe('Newsroom prerender bootstrap', () => {
  test('emits an inert, escaped default-locale payload and the edge marker', () => {
    const template = renderNewsroomBootstrapTemplate({
      ...post,
      title: 'A faster <Newsroom>',
      content: 'Never close </template> from CMS content.',
      tags: [...post.tags],
      products: [],
      featured: false,
      status: 'published',
      createdAt: post.publishedAt,
      updatedAt: post.updatedAt,
    });

    expect(template).toStartWith('<template id="newsroom-post-bootstrap">');
    expect(template).toContain('&quot;locale&quot;:&quot;en&quot;');
    expect(template).toContain('&lt;/template&gt;');
    expect(template).not.toContain('<script');
    expect(NEWSROOM_PRERENDER_MARKER).toBe('<meta data-prerender-kind="newsroom-post">');
  });

  test('emits an inert index payload for the default Newsroom route', () => {
    const template = renderNewsroomIndexBootstrapTemplate([
      {
        slug: post.slug,
        title: 'A faster <Newsroom>',
        resume: post.resume,
        categories: post.categories,
        featured: false,
        publishedAt: post.publishedAt,
      },
    ]);

    expect(template).toStartWith('<template id="newsroom-index-bootstrap">');
    expect(template).toContain('&quot;total&quot;:1');
    expect(template).toContain('A faster &lt;Newsroom&gt;');
    expect(template).not.toContain('<script');
  });
});

test('a translated article supplies its own head copy', () => {
  expect(
    newsroomSeoCopy(
      { title: 'Titular en español | Oxy', resume: 'Entradilla', description: '' },
      'Oxy',
    ),
  ).toEqual({ title: 'Titular en español', description: 'Entradilla' });
});

describe('translated Newsroom articles', () => {
  const served = {
    ...post,
    title: 'Una redacción más rápida',
    resume: 'Cómo la redacción se hizo más rápida.',
    content: 'Cuerpo del artículo.',
    tags: [...post.tags],
    products: [],
    featured: false,
    status: 'published' as const,
    createdAt: post.publishedAt,
  };
  const articleOf = (data: Record<string, unknown>) => {
    const graph = data['@graph'] as Array<Record<string, unknown>>;
    const article = graph.find((entry) => entry['@type'] === 'NewsArticle');
    if (!article) throw new Error('no NewsArticle');
    return article;
  };

  test.each(['es', 'ca'] as const)('%s declares its own canonical and language', (locale) => {
    const [english] = buildNewsroomRoutes([served]);
    const [route] = buildNewsroomRoutes([served], locale);
    const url = `https://oxy.so/${locale}/newsroom/a-faster-newsroom/`;
    const article = articleOf(route.structuredData);

    expect(article).toEqual({
      ...articleOf(english.structuredData),
      '@id': `${url}#article`,
      inLanguage: locale,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    });
    expect(article).toMatchObject({ headline: served.title, description: served.resume });
    // The prefix belongs to `<SEO>` and the render job, never to the route.
    expect(route.url).toBe('/newsroom/a-faster-newsroom');
    expect(route.body?.newsroomPost.coverImage).toBe(served.coverImage);
    const crumbs = (route.structuredData['@graph'] as Array<Record<string, unknown>>)[1];
    expect(crumbs.itemListElement).toMatchObject([
      { item: `https://oxy.so/${locale}/` },
      { item: `https://oxy.so/${locale}/newsroom/` },
      { item: url },
    ]);
  });

  test('the English document declares no language and keeps the bare canonical', () => {
    const [route] = buildNewsroomRoutes([served]);
    const json = renderStructuredData(route.structuredData);

    expect(json).not.toContain('inLanguage');
    expect(json).toContain('"@id":"https://oxy.so/newsroom/a-faster-newsroom/#article"');
  });

  test('the bootstrap seeds the query for the language it carries', () => {
    const [route] = buildNewsroomRoutes([served], 'es');
    if (!route.body) throw new Error('no body');

    expect(renderNewsroomBootstrapTemplate(route.body.newsroomPost, 'es')).toContain(
      '&quot;locale&quot;:&quot;es&quot;',
    );
  });
});
