import { describe, expect, test } from 'bun:test';
import { renderSEO } from '../src/entry-server';
import { CONSOLIDATED_APP_PATHS, appDetailPath } from '../src/data/consolidatedApps';
import {
  defaultFooterColumns,
  technologiesNavFallbackItems,
  type FooterLink,
} from '../src/data/content';
import { publicAppListing } from '../src/data/publicAppListing';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import ca from '../src/lib/i18n/locales/ca';
import en from '../src/lib/i18n/locales/en';
import es from '../src/lib/i18n/locales/es';
import { mentionEntity } from '../src/lib/structuredData';
import { localizedSeoCopy } from './localized-seo';

const locales = {
  es: { code: 'es', translationReady: true },
  ca: { code: 'ca', translationReady: true },
};

function head(locale: 'en' | 'es' | 'ca', canonicalPath: string) {
  const dictionary = { en, es, ca }[locale];
  const copy = localizedSeoCopy(canonicalPath, dictionary, locale);
  if (!copy) throw new Error(`no localized copy for ${canonicalPath}`);
  return renderSEO(
    { ...copy, canonicalPath },
    null,
    locale === 'en' ? undefined : { locale, locales: Object.values(locales) },
  ).head;
}

describe('Spec 5: Mention on oxy.so points at mention.org', () => {
  test('the page title says what oxy.so adds, in every language, and is og:title', () => {
    const expected = {
      en: 'Mention by Oxy: features and connection to Oxy apps | Oxy',
      es: 'Mention de Oxy: funciones y conexión con las apps de Oxy | Oxy',
      ca: "Mention d'Oxy: funcions i connexió amb les apps d'Oxy | Oxy",
    } as const;
    for (const locale of ['en', 'es', 'ca'] as const) {
      const html = head(locale, '/mention');
      const title = expected[locale];
      expect(html).toContain(`<title>${title.replaceAll("'", '&#x27;')}</title>`);
      expect(html).toContain(`property="og:title" content="${title.replaceAll("'", '&#x27;')}"`);
      expect(html).not.toContain('noindex');
      const url = locale === 'en' ? '/mention/' : `/${locale}/mention/`;
      expect(html).toContain(`rel="canonical" href="https://oxy.so${url}"`);
    }
  });

  test("the SoftwareApplication's main page is mention.org", () => {
    const graph = (mentionEntity('Mention') as { '@graph': Record<string, unknown>[] })['@graph'];
    const app = graph.find((node) => node['@type'] === 'SoftwareApplication');
    expect(app?.mainEntityOfPage).toBe('https://mention.org/');
  });

  test('the app detail page is folded into the product page', () => {
    expect(CONSOLIDATED_APP_PATHS).toEqual({ mention: '/mention/' });
    expect(appDetailPath('mention')).toBe('/mention/');
    expect(appDetailPath('allo')).toBe('/apps/allo/');
  });
});

describe('Spec 6: the /apps/ and /ai/ meta are in the language of the page', () => {
  test('/apps/', () => {
    expect(en.appsPage.seoTitle).toBe('Oxy apps: all apps and services for one Oxy account');
    expect(es.appsPage.seoDescription).toBe(
      'Todas las apps del ecosistema Oxy: red social, mensajería, IA, vivienda, pagos y más, con una sola cuenta que es tuya.',
    );
    expect(ca.appsPage.seoDescription).toBe(
      "Totes les aplicacions de l'ecosistema Oxy: xarxa social, missatgeria, IA, habitatge, pagaments i més, amb un sol compte que és teu.",
    );
    expect(head('en', '/apps')).toContain(
      '<title>Oxy apps: all apps and services for one Oxy account | Oxy</title>',
    );
    for (const locale of ['es', 'ca'] as const) {
      const html = head(locale, '/apps');
      const title = localizedSeoCopy('/apps', { es, ca }[locale], locale)?.title ?? '';
      expect(title).not.toBe(en.appsPage.seoTitle);
      expect(html).toContain(
        `property="og:title" content="${title.replaceAll("'", '&#x27;')} | Oxy"`,
      );
    }
  });

  test('every language has its own /apps/ meta', async () => {
    const seen = new Set<string>();
    for (const locale of SUPPORTED_LOCALES) {
      const { default: dictionary } = await import(`../src/lib/i18n/locales/${locale}.ts`);
      const { seoTitle, seoDescription } = dictionary.appsPage;
      if (locale !== 'en') {
        expect(seoTitle).not.toBe(en.appsPage.seoTitle);
        expect(seoDescription).not.toBe(en.appsPage.seoDescription);
      }
      seen.add(seoTitle);
    }
    expect(seen.size).toBe(SUPPORTED_LOCALES.length);
  });

  test('/ai/ pages carry their translated meta into the locale mirror', () => {
    for (const path of [
      '/ai',
      '/ai/inference',
      '/ai/models',
      '/ai/pricing',
      '/ai/enterprise',
      '/ai/trust',
      '/contact/sales',
    ]) {
      const english = localizedSeoCopy(path, en);
      for (const [locale, dictionary] of [
        ['es', es],
        ['ca', ca],
      ] as const) {
        const copy = localizedSeoCopy(path, dictionary, locale);
        expect(copy?.description).toBeTruthy();
        expect(copy?.description).not.toBe(english?.description);
      }
    }
  });
});

describe('Spec 9: oxy.so links', () => {
  test('Kaana and Nilo are linked with their trailing slash', () => {
    const links = [
      ...technologiesNavFallbackItems.map((item) => item.href),
      ...defaultFooterColumns.flatMap((column) =>
        column.links.map((link: FooterLink) => link.href),
      ),
    ];
    for (const bare of ['https://kaana.ai', 'https://nilo.so']) {
      expect(links).not.toContain(bare);
      expect(links).toContain(`${bare}/`);
    }
    // A catalogue row that still carries the bare origin is corrected where shown.
    const nilo = publicAppListing({ productId: 'nilo', href: 'https://nilo.so', landingUrl: null });
    expect(nilo.href).toBe('https://nilo.so/');
    const kaana = publicAppListing<{ productId: string; href: string; landingUrl?: string }>({
      productId: 'kaana',
      href: 'https://kaana.ai',
    });
    expect(kaana.href).toBe('https://kaana.ai/');
    expect(kaana.landingUrl).toBe('https://kaana.ai/');
    const allo = { productId: 'allo', href: '/apps/allo/' };
    expect(publicAppListing(allo).href).toBe('/apps/allo/');
  });

  test('Willo is linked from the footer with the other products', () => {
    const products = defaultFooterColumns.find(
      (column) => column.titleKey === 'footer.columns.products',
    );
    expect(products?.links).toContainEqual({ label: 'Willo', href: 'https://willo.sh/' });
    expect(products?.links.some((link) => link.href === 'https://mention.org/')).toBe(true);
  });
});
