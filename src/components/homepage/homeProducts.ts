import { APP_CARD_IMAGES } from '../../data/appCardImages';
import { BRAND_MARKS } from '../../data/brand-assets';

// The catalogue IDs do not always match the public destinations. An app
// without its own device photograph uses its mark, never another app's UI.
export const homeProducts = [
  {
    id: 'mention',
    name: 'Mention',
    href: '/mention/',
    photo: APP_CARD_IMAGES['/mention'],
    theme: 'mention-theme',
  },
  {
    id: 'homiio',
    name: 'Homiio',
    href: '/homiio/',
    photo: APP_CARD_IMAGES['/homiio'],
    theme: 'homiio-theme',
  },
  {
    id: 'faircoin',
    name: 'FairCoin',
    href: '/faircoin/',
    photo: APP_CARD_IMAGES['/apps/faircoin'],
    theme: 'faircoin-theme',
  },
  {
    id: 'inbox',
    name: 'Inbosh',
    href: '/inbox/',
    photo: APP_CARD_IMAGES['/inbox'],
    theme: 'inbox-theme',
  },
  { id: 'allo', name: 'Allo', href: '/apps/allo/', theme: 'allo-theme' },
  {
    id: 'astro',
    name: 'Astro',
    href: '/astro/',
    photo: '/images/landing/astro-desktop.png',
    theme: 'astro-card-theme',
    icon: '/images/astro/icon.png',
  },
  {
    id: 'mercaria',
    name: 'Mercaria',
    href: '/mercaria/',
    photo: APP_CARD_IMAGES['/mercaria'],
    theme: 'mercaria-theme',
  },
  {
    id: 'alia',
    name: 'Alia',
    href: 'https://alia.onl/',
    photo: APP_CARD_IMAGES['/ai'],
    theme: 'alia-card-theme',
  },
  {
    id: 'oxyos',
    name: 'OxyOS',
    href: '/os/',
    photo: APP_CARD_IMAGES['/os'],
    theme: 'oxyos-card-theme',
  },
  {
    id: 'wholesale',
    name: 'Wholesale by Mercaria',
    href: 'https://dashboard.mercaria.co',
    theme: 'mercaria-theme',
    icon: '/images/apps/wholesale.svg',
  },
] as const;

export type HomeProduct = (typeof homeProducts)[number];

export function productIcon(product: HomeProduct) {
  return 'icon' in product ? product.icon : BRAND_MARKS[product.id];
}
