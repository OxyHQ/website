import { BRAND_MARKS } from '../../data/brand-assets';

export const featuredApps = [
  {
    id: 'mention',
    travel: 101,
    icon: BRAND_MARKS.mention,
    name: 'Mention',
    href: '/mention/',
    statusTheme: '',
  },
  {
    id: 'homiio',
    travel: 75,
    icon: BRAND_MARKS.homiio,
    name: 'Homiio',
    href: '/homiio/',
    statusTheme: 'homiio-theme',
  },
  {
    id: 'inbox',
    travel: 66,
    icon: BRAND_MARKS.inbox,
    name: 'Inbosh',
    href: '/inbox/',
    statusTheme: 'force-dark',
  },
  {
    id: 'faircoin',
    travel: 62,
    icon: BRAND_MARKS.faircoin,
    name: 'FairCoin',
    href: '/faircoin/',
    statusTheme: 'fairwallet-app-demo',
  },
] as const;

export const moreApps = [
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
    id: 'gemies',
    icon: BRAND_MARKS.gemies,
    name: 'Gemies',
    href: 'https://gemies.ai/',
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
