/** Mention's own site, whose homepage every oxy.so mention of Mention links to. */
export const MENTION_SITE_URL = 'https://mention.org/';

/** The products that live on their own domain, in the order the footer lists them. */
export const PRODUCT_SITES = [
  { productId: 'mention', name: 'Mention', url: MENTION_SITE_URL },
  { productId: 'gemies', name: 'Gemies', url: 'https://gemies.ai/' },
  { productId: 'peable', name: 'Peable', url: 'https://peable.to/' },
  { productId: 'homiio', name: 'Homiio', url: 'https://homiio.com/' },
  { productId: 'inbox', name: 'Inbosh', url: 'https://inbo.sh/' },
  { productId: 'nilo', name: 'Nilo', url: 'https://nilo.so/' },
  { productId: 'kaana', name: 'Kaana', url: 'https://kaana.ai/' },
  { productId: 'alia', name: 'Alia', url: 'https://alia.onl/' },
  { productId: 'mercaria', name: 'Mercaria', url: 'https://mercaria.co/' },
  { productId: 'syra', name: 'Syra', url: 'https://syra.fm/' },
  { productId: 'faircoin', name: 'FairCoin', url: 'https://fairco.in/' },
  { productId: 'willo', name: 'Willo', url: 'https://willo.sh/' },
] as const;

interface CatalogueProduct {
  productId: string;
  name: string;
  href: string;
  landingUrl?: string | null;
  cta?: string;
}

export interface ProductAction {
  label: string;
  href: string;
}

/**
 * What an app page's buttons open. A product with a site of its own leads with
 * "Open <Name>"; its page on oxy.so, when it has one, stays as the second
 * link. Any other product keeps its single catalogue call to action.
 */
export function appActions(product: CatalogueProduct): {
  primary: ProductAction;
  secondary: ProductAction | null;
} {
  const registered = PRODUCT_SITES.find((site) => site.productId === product.productId);
  const internalHref = product.href.startsWith('/') && product.href !== '/' ? product.href : null;
  const page = product.landingUrl || internalHref;
  const external =
    product.href.startsWith('https://') && new URL(product.href).hostname !== 'oxy.so';
  const siteUrl = registered?.url ?? (external && page ? product.href : null);

  if (!siteUrl) {
    return {
      primary: { label: product.cta || 'Open', href: product.landingUrl || product.href },
      secondary: null,
    };
  }
  return {
    primary: { label: `Open ${registered?.name ?? product.name}`, href: siteUrl },
    secondary: page ? { label: product.cta || 'Learn more', href: page } : null,
  };
}

/** The meta description of an app page: the sentence about it, or its tagline. */
export function appSeoDescription(product: { description?: string; tagline?: string }): string {
  return product.description || product.tagline || '';
}
