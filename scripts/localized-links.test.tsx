import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { hasLocalizedVariants } from '../src/lib/localizedRoute';
import { localeOfPath, localizeHref, localizeMentionHref } from '../src/lib/localizedLinks';
import { Link, NavLink } from '../src/lib/navigation';
import { useLocalizedHref } from '../src/lib/useLocalizedHref';

/** The anchors of a page rendered at `location`, in order. */
function hrefsOn(location: string, children: React.ReactNode): string[] {
  const html = renderToStaticMarkup(<StaticRouter location={location}>{children}</StaticRouter>);
  return [...html.matchAll(/href="([^"]*)"/g)].map((match) =>
    (match[1] ?? '').replaceAll('&amp;', '&'),
  );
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
    expect(localizeHref('/faircoin/buy/', 'ca')).toBe('/faircoin/buy/');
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
    expect(localizeHref('/bridge/', 'es', { faircoinApex: true })).toBe('/bridge/');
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
