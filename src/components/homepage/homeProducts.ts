import { APP_CARD_IMAGES } from '../../data/appCardImages';
import { BRAND_MARKS } from '../../data/brand-assets';

export const homeProducts = [
  {
    id: 'mention',
    icon: BRAND_MARKS.mention,
    name: 'Mention',
    href: '/mention/',
    photo: APP_CARD_IMAGES['/mention'],
  },
  {
    id: 'homiio',
    icon: BRAND_MARKS.homiio,
    name: 'Homiio',
    href: '/homiio/',
    photo: APP_CARD_IMAGES['/homiio'],
  },
  {
    id: 'faircoin',
    icon: BRAND_MARKS.faircoin,
    name: 'FairCoin',
    href: '/faircoin/',
  },
  {
    id: 'inbox',
    icon: BRAND_MARKS.inbox,
    name: 'Inbosh',
    href: '/inbox/',
  },
  { id: 'allo', icon: BRAND_MARKS.allo, name: 'Allo', href: '/apps/allo/' },
  {
    id: 'astro',
    name: 'Astro',
    href: '/astro/',
    icon: '/images/astro/icon.png',
  },
  {
    id: 'mercaria',
    icon: BRAND_MARKS.mercaria,
    name: 'Mercaria',
    href: '/mercaria/',
  },
  {
    id: 'alia',
    icon: BRAND_MARKS.alia,
    name: 'Alia',
    href: 'https://alia.onl/',
  },
  {
    id: 'oxyos',
    icon: BRAND_MARKS.oxyos,
    name: 'OxyOS',
    href: '/os/',
  },
  {
    id: 'wholesale',
    name: 'Wholesale by Mercaria',
    href: 'https://dashboard.mercaria.co',
    icon: '/images/apps/wholesale.svg',
  },
] as const;
