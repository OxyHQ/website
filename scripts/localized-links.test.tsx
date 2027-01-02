import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import ArticleMarkdown from '../src/components/newsroom/article/ArticleMarkdown';
import DiscussOnMention from '../src/components/social/DiscussOnMention';
import ShareWithMention from '../src/components/social/ShareWithMention';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { localeOfPath, localizeHref, localizeMentionHref } from '../src/lib/localizedLinks';
import { buildMentionComposeUrl } from '../src/lib/mentionShare';
import { Link, NavLink } from '../src/lib/navigation';
import { useLocalizedHref } from '../src/lib/useLocalizedHref';

/** The anchors of a page rendered at `location`, in order. */
function hrefsOn(location: string, children: React.ReactNode): string[] {
  const html = renderToStaticMarkup(<StaticRouter location={location}>{children}</StaticRouter>);
  return [...html.matchAll(/href="([^"]*)"/g)].map((match) =>
    (match[1] ?? '').replaceAll('&amp;', '&'),
  );
}

function mentionHrefsOn(location: string, children: React.ReactNode): string[] {
  return hrefsOn(location, children).filter((href) => {
    try {
      return new URL(href).hostname === 'mention.org';
    } catch {
      return false; // a root-relative link is not Mention's
    }
  });
}

function Raw({ href }: { href: string }) {
  const localized = useLocalizedHref();
  return <a href={localized(href)}>x</a>;
}

describe('localizeHref', () => {
  test('points a Spanish or Catalan page at its own language when the target is translated', () => {
    expect(localizeHref('/pricing/', 'es')).toBe('/es/pricing/');
    expect(localizeHref('/apps/', 'ca')).toBe('/ca/apps/');
    expect(localizeHref('/', 'es')).toBe('/es/');
    expect(localizeHref('/newsroom/post/?x=1#top', 'ca')).toBe('/ca/newsroom/post/?x=1#top');
  });

  test('falls back to English only where no translation exists', () => {
    for (const path of ['/peable/', '/developers/docs/bloom/', '/academy/', '/horizon/']) {
      expect(hasLocalizedVariants(path, 'es')).toBe(false);
      expect(localizeHref(path, 'es')).toBe(path);
    }
    // Only the legal documents with a translated source have a mirror.
    expect(localizeHref('/transparency/legal/terms/', 'es')).toBe('/es/transparency/legal/terms/');
    expect(localizeHref('/transparency/manifesto/', 'es')).toBe('/transparency/manifesto/');
    // FairCoin is written in Spanish and Catalan, not in the rest.
    expect(localizeHref('/faircoin/wallet/', 'ca')).toBe('/ca/faircoin/wallet/');
    expect(localizeHref('/faircoin/buy/', 'ca')).toBe('/ca/faircoin/buy/');
    expect(localizeHref('/faircoin/unwrap/', 'ca')).toBe('/faircoin/unwrap/');
  });

  test('prose that names this site in full is localized too', () => {
    expect(localizeHref('https://oxy.so/apps/syra/', 'es')).toBe('https://oxy.so/es/apps/syra/');
    expect(localizeHref('https://oxy.so', 'ca')).toBe('https://oxy.so/ca/');
    expect(localizeHref('https://oxy.so/peable/', 'es')).toBe('https://oxy.so/peable/');
    expect(localizeHref('https://fairco.in/wallet/', 'es')).toBe('https://fairco.in/wallet/');
  });

  test('leaves alone what is not a translated document of this site', () => {
    expect(localizeHref('/pricing/', null)).toBe('/pricing/');
    expect(localizeHref('/es/pricing/', 'ca')).toBe('/es/pricing/');
    expect(localizeHref('#faq', 'es')).toBe('#faq');
    expect(localizeHref('https://example.com/pricing/', 'es')).toBe('https://example.com/pricing/');
    expect(localizeHref('/llms.txt', 'es')).toBe('/llms.txt');
    expect(localizeHref('/images/social/oxy.jpg', 'es')).toBe('/images/social/oxy.jpg');
    // Signed-in surfaces and job pages have no document in any language.
    for (const path of ['/settings/', '/dashboard/', '/u/nate/', '/company/careers/job/']) {
      expect(localizeHref(path, 'es')).toBe(path);
    }
  });

  test("FairCoin apex paths keep FairCoin's own language set", () => {
    expect(localizeHref('/wallet/', 'es', { faircoinApex: true })).toBe('/es/wallet/');
    expect(localizeHref('/bridge/', 'es', { faircoinApex: true })).toBe('/es/bridge/');
    expect(localizeHref('/buy/', 'es', { faircoinApex: true })).toBe('/es/buy/');
    expect(localizeHref('/unwrap/', 'es', { faircoinApex: true })).toBe('/unwrap/');
  });

  test("Mention links go to Mention in the reader's language", () => {
    expect(localizeHref('https://mention.org/', 'es')).toBe('https://mention.org/?hl=es');
    expect(localizeHref('https://mention.org/', 'ca')).toBe('https://mention.org/?hl=ca');
    expect(localizeMentionHref('https://mention.org', 'es')).toBe('https://mention.org/?hl=es');
    expect(localizeHref('https://mention.org/@oxy', 'es')).toBe('https://mention.org/@oxy?hl=es');
    // A language Mention is not written in, and a link that already chose one.
    expect(localizeHref('https://mention.org/', 'fr')).toBe('https://mention.org/');
    expect(localizeHref('https://mention.org/?hl=en', 'es')).toBe('https://mention.org/?hl=en');
    expect(localizeHref('https://mention.org/', null)).toBe('https://mention.org/');
    expect(localizeHref('https://notmention.org/', 'es')).toBe('https://notmention.org/');
  });

  test('the address decides the language, not a stored preference', () => {
    expect(localeOfPath('/es/')).toBe('es');
    expect(localeOfPath('/ca/pricing/')).toBe('ca');
    expect(localeOfPath('/pricing/')).toBeNull();
    expect(localeOfPath('/en/pricing/')).toBeNull();
  });
});

describe('a localized page keeps its links in its language', () => {
  const links = (
    <>
      <Link to="/pricing">Pricing</Link>
      <Link to="/apps/">Apps</Link>
      <NavLink to="/mention">Mention</NavLink>
      <Link to="/peable">Peable</Link>
      <Link to="/">Home</Link>
      <Link to="/transparency/legal/terms">Terms</Link>
      <Raw href="https://mention.org/" />
    </>
  );

  test('Spanish', () => {
    expect(hrefsOn('/es/', links)).toEqual([
      '/es/pricing/',
      '/es/apps/',
      '/es/mention/',
      '/peable/',
      '/es/',
      '/es/transparency/legal/terms/',
      'https://mention.org/?hl=es',
    ]);
  });

  test('Catalan', () => {
    expect(hrefsOn('/ca/pricing/', links)).toEqual([
      '/ca/pricing/',
      '/ca/apps/',
      '/ca/mention/',
      '/peable/',
      '/ca/',
      '/ca/transparency/legal/terms/',
      'https://mention.org/?hl=ca',
    ]);
  });

  test('English', () => {
    expect(hrefsOn('/pricing/', links)).toEqual([
      '/pricing/',
      '/apps/',
      '/mention/',
      '/peable/',
      '/',
      '/transparency/legal/terms/',
      'https://mention.org/',
    ]);
  });

  test('a link to a translated post stays English for a language the post lacks', () => {
    const post = (
      <>
        <Link to="/newsroom/hello" translatedLocales={['es']}>
          a
        </Link>
        <Link to="/newsroom/hello" translatedLocales={['es']}>
          b
        </Link>
      </>
    );
    expect(hrefsOn('/es/newsroom/', post)).toEqual(['/es/newsroom/hello/', '/es/newsroom/hello/']);
    expect(hrefsOn('/ca/newsroom/', post)).toEqual(['/newsroom/hello/', '/newsroom/hello/']);
  });
});

/**
 * Every outbound link to mention.org on a Spanish or Catalan page names Mention
 * in that language (`?hl=es`, `?hl=ca`); English pages keep the plain URL. The
 * built pages, `/es/mention/` and `/ca/mention/` among them, are audited by
 * `scripts/link-audit.ts` (the Mention page imports icon packages only the Vite
 * build can load, so it is not rendered here).
 */
describe('localizeMentionHref', () => {
  test('adds the locale to the origin, to a path and to a profile', () => {
    expect(localizeMentionHref('https://mention.org', 'es')).toBe('https://mention.org/?hl=es');
    expect(localizeMentionHref('https://mention.org/', 'ca')).toBe('https://mention.org/?hl=ca');
    expect(localizeMentionHref('https://mention.org/@oxy', 'ca')).toBe(
      'https://mention.org/@oxy?hl=ca',
    );
    expect(localizeMentionHref('https://mention.org/watch/pendatang', 'es')).toBe(
      'https://mention.org/watch/pendatang?hl=es',
    );
    expect(localizeMentionHref('https://www.mention.org/watch', 'es')).toBe(
      'https://www.mention.org/watch?hl=es',
    );
  });

  test('keeps existing query parameters, byte for byte, and the fragment', () => {
    expect(localizeMentionHref('https://mention.org/compose?text=Hola%20mundo&via=oxy', 'es')).toBe(
      'https://mention.org/compose?text=Hola%20mundo&via=oxy&hl=es',
    );
    expect(localizeMentionHref('https://mention.org/post/1#reply', 'ca')).toBe(
      'https://mention.org/post/1?hl=ca#reply',
    );
    expect(localizeMentionHref('https://mention.org/search?q=a+b#top', 'es')).toBe(
      'https://mention.org/search?q=a+b&hl=es#top',
    );
    expect(localizeMentionHref('https://mention.org/?#x', 'es')).toBe(
      'https://mention.org/?hl=es#x',
    );
  });

  test('is idempotent and leaves a language the link already chose', () => {
    const once = localizeMentionHref('https://mention.org/@oxy', 'es');
    expect(localizeMentionHref(once, 'es')).toBe(once);
    expect(localizeMentionHref('https://mention.org/?hl=en', 'es')).toBe(
      'https://mention.org/?hl=en',
    );
  });

  test('leaves English, other languages and other hosts alone', () => {
    for (const locale of [null, 'fr', 'de'] as const) {
      expect(localizeMentionHref('https://mention.org/@oxy', locale)).toBe(
        'https://mention.org/@oxy',
      );
    }
    for (const href of [
      'https://notmention.org/',
      'https://mention.org.example.com/',
      'https://agora.mention.earth/',
      'https://example.com/?next=https://mention.org/',
      'mailto:hello@mention.org',
      '/mention/',
      '#mention.org',
    ]) {
      expect(localizeMentionHref(href, 'es')).toBe(href);
    }
  });

  test('localizeHref, the authority every link goes through, applies it', () => {
    expect(localizeHref('https://mention.org/compose?text=x#y', 'ca')).toBe(
      'https://mention.org/compose?text=x&hl=ca#y',
    );
  });
});

describe('components that build their own Mention URL', () => {
  const share = { title: 'Hola mundo', url: 'https://oxy.so/academy/x/', hashtags: ['oxy'] };
  const plain = buildMentionComposeUrl({ text: share.title, url: share.url, hashtags: ['oxy'] });

  for (const [name, Component] of [
    ['ShareWithMention', ShareWithMention],
    ['DiscussOnMention', DiscussOnMention],
  ] as const) {
    test(`${name} keeps the compose link in the page's language`, () => {
      expect(mentionHrefsOn('/academy/', <Component {...share} />)).toEqual([plain]);
      expect(mentionHrefsOn('/es/academy/', <Component {...share} />)).toEqual([`${plain}&hl=es`]);
      expect(mentionHrefsOn('/ca/academy/', <Component {...share} />)).toEqual([`${plain}&hl=ca`]);
    });
  }
});

/**
 * A component that puts a Mention URL on an anchor must run it through the
 * localizing helpers. Structured data and prose constants are not anchors and
 * may name mention.org plainly; everything under `src/components` and
 * `src/pages` that imports one of these constants renders an `<a>`.
 */
describe('no component links Mention without the helper', () => {
  const MENTION_URL_SOURCES = /\b(MENTION_URL|MENTION_SITE_URL|buildMentionComposeUrl)\b/;
  const LOCALIZES = /\buseLocalizedHref\b|\blocalizeHref\b|\blocalizeMentionHref\b/;

  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) return sources(abs);
      return /\.tsx$/.test(entry.name) ? [abs] : [];
    });
  }

  test('a .tsx that uses a Mention URL constant also localizes', () => {
    const root = path.resolve(import.meta.dir, '../src');
    const offenders = sources(root)
      .filter((file) => {
        const code = readFileSync(file, 'utf8');
        return MENTION_URL_SOURCES.test(code) && !LOCALIZES.test(code);
      })
      .map((file) => path.relative(root, file));
    expect(offenders).toEqual([]);
  });

  test('a literal Mention URL in an href is never written by hand', () => {
    const root = path.resolve(import.meta.dir, '../src');
    const offenders = sources(root)
      .filter((file) =>
        /href=(?:"|\{\s*['"`])https?:\/\/(?:www\.)?mention\.org/.test(readFileSync(file, 'utf8')),
      )
      .map((file) => path.relative(root, file));
    expect(offenders).toEqual([]);
  });
});

/**
 * A CMS article is one document of its page's language, so every anchor in it
 * (the prose, and the typed blocks nested in it: tabs, notes) takes the same
 * canonical, localized form. The blocks once wrote their hrefs raw, which left
 * `https://oxy.so/ai` (a 308) and an English or Mention-less target on es/ca.
 */
describe('a newsroom article links in the language of its page, blocks included', () => {
  const fence = (name: string, body: unknown) => `\`\`\`${name}\n${JSON.stringify(body)}\n\`\`\``;
  const article = [
    'Prose: [Oxy AI](https://oxy.so/ai) and [Mention](https://mention.org/watch).',
    fence('article-tabs', {
      tabs: [
        {
          id: 'a',
          label: 'A',
          content: 'Tab: [Oxy AI](https://oxy.so/ai), [Mention](https://mention.org/watch)',
        },
        { id: 'b', label: 'B', content: 'Plain' },
      ],
    }),
    fence('article-footnotes', {
      items: [
        { id: 'privacy', text: 'Privacy', url: 'https://oxy.so/transparency/legal/privacy/' },
        { id: 'watch', text: 'Watch', url: 'https://mention.org/watch' },
      ],
    }),
  ].join('\n\n');

  const anchors = (location: string) =>
    hrefsOn(location, <ArticleMarkdown content={article} />).filter(
      (href) => !href.startsWith('#'),
    );

  test('Spanish', () => {
    const hrefs = anchors('/es/newsroom/a-post/');
    expect(hrefs).toContain('https://oxy.so/es/ai/');
    expect(hrefs).toContain('https://oxy.so/es/transparency/legal/privacy/');
    expect(hrefs).toContain('https://mention.org/watch?hl=es');
    expect(hrefs).not.toContain('https://oxy.so/ai');
    expect(hrefs).not.toContain('https://mention.org/watch');
    // The prose link and the tab link are the same target.
    expect(hrefs.filter((href) => href === 'https://oxy.so/es/ai/')).toHaveLength(2);
  });

  test('Catalan', () => {
    const hrefs = anchors('/ca/newsroom/a-post/');
    expect(hrefs).toContain('https://oxy.so/ca/ai/');
    expect(hrefs).toContain('https://mention.org/watch?hl=ca');
    expect(hrefs).not.toContain('https://mention.org/watch');
  });

  test('English keeps canonical, unprefixed links', () => {
    const hrefs = anchors('/newsroom/a-post/');
    expect(hrefs.filter((href) => href === 'https://oxy.so/ai/')).toHaveLength(2);
    expect(hrefs).toContain('https://oxy.so/transparency/legal/privacy/');
    expect(hrefs).not.toContain('https://oxy.so/ai');
  });
});
