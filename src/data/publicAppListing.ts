import { CODEA_EXTENSION_SEO, CODEA_SEO } from './codea';

/**
 * Present the current product on a legacy CMS route. Keep the original slug:
 * old bookmarks, linked releases and the prerendered canonical URL depend on it.
 * Never edit the query cache or the underlying CMS record.
 */
export function publicAppListing<T extends { productId: string }>(product: T): T {
  return withSiteSlash(present(product));
}

/**
 * A product's own site is a bare origin in the catalogue (`https://nilo.so`),
 * and the page that links it should link the URL that site answers with: the
 * slash. The catalogue is CMS data, so the correction is made where it is shown
 * rather than in whichever row still lacks it.
 */
function withSiteSlash<T extends object>(product: T): T {
  const record = { ...product } as Record<string, unknown>;
  let changed = false;
  for (const key of ['href', 'landingUrl']) {
    const value = record[key];
    if (typeof value === 'string' && /^https?:\/\/[^/?#]+$/.test(value)) {
      record[key] = `${value}/`;
      changed = true;
    }
  }
  return changed ? (record as T) : product;
}

function present<T extends { productId: string }>(product: T): T {
  switch (product.productId) {
    case 'codea':
      return {
        ...product,
        name: 'Codea',
        tagline: 'Alia’s coding assistant for VS Code and the terminal',
        description: CODEA_SEO.description,
        landingUrl: CODEA_SEO.canonicalPath,
      };
    case 'codex-extension':
      return {
        ...product,
        name: CODEA_EXTENSION_SEO.title,
        tagline: 'Chat and inline completions with Alia',
        description: CODEA_EXTENSION_SEO.description,
        landingUrl: CODEA_EXTENSION_SEO.canonicalPath,
      };
    case 'inbox':
      return {
        ...product,
        name: 'Inbosh by Oxy',
        tagline: 'Email for the web and Android',
        description:
          'Read and reply to email, schedule a message or come back to it later with a reminder. Sign in with your Oxy account.',
        href: 'https://inbo.sh/',
        landingUrl: '/inbox/',
      };
    case 'allo':
      return {
        ...product,
        tagline: 'Private messages with friends',
        description:
          'Send end-to-end encrypted messages on the web and Android. Sign in with your Oxy account, choose who can start a chat and manage the devices that receive your messages.',
      };
    case 'oxy-ai':
      return {
        ...product,
        tagline: 'Alia, Codea and Oxy Inference',
        description:
          'Ask Alia a question, review code with Codea or explore the Oxy Inference API.',
        landingUrl: '/ai/',
      };
    case 'horizon':
      return {
        ...product,
        tagline: 'Explore Oxy’s vision for a shared future',
        description:
          'See how housing, education, mobility and other parts of everyday life fit together in Horizon’s interactive map.',
        landingUrl: '/horizon/',
      };
    case 'oxyos':
      return { ...product, landingUrl: '/os/' };
    case 'kaana':
      return { ...product, href: 'https://kaana.ai/', landingUrl: 'https://kaana.ai/' };
    case 'alia':
      return { ...product, landingUrl: 'https://alia.onl/' };
    case 'crowdsource':
      return { ...product, landingUrl: '/transparency/charter/' };
    case 'm':
      return { ...product, href: 'https://moovo.now', landingUrl: 'https://moovo.now' };
    case 'pay':
      return { ...product, name: 'Peable', landingUrl: '/peable/' };
    default:
      return product;
  }
}
