/** Task links for /developers/. The shared docs sidebar owns the full package index. */
export const developerKits = [
  {
    id: 'core',
    name: 'TypeScript',
    packages: '@oxy.so/core',
    summary: 'Use the Oxy client in a browser, on a server or in an edge worker.',
    guide: 'Set up the TypeScript client',
    href: '/developers/docs/core/',
  },
  {
    id: 'services',
    name: 'Expo and React Native',
    packages: '@oxy.so/services @oxy.so/core',
    summary: 'Check the native dependencies for your Expo SDK, then wrap your app in OxyProvider.',
    guide: 'Set up the app SDK',
    href: '/developers/docs/services/',
  },
  {
    id: 'bloom',
    name: 'Bloom UI',
    packages: '@oxy.so/bloom',
    summary:
      'Configure your Expo or Vite project and mount BloomProvider before adding components.',
    guide: 'Set up Bloom',
    href: '/developers/docs/bloom/getting-started/',
  },
];

export const signInGuides = [
  {
    title: 'Register your app',
    description: 'Set redirect URLs and choose permissions in Oxy Console.',
    href: '/developers/docs/console/apps/',
  },
  {
    title: 'Add Oxy sign-in',
    description: 'Connect the OAuth flow to your app’s callback.',
    href: '/developers/docs/auth/',
  },
  {
    title: 'Call the REST API',
    description: 'Find an endpoint and check which credentials it accepts.',
    href: '/developers/docs/api/',
  },
];

export const developerResources = [
  { title: 'Academy', href: '/academy/' },
  { title: 'Changelog', href: '/changelog/' },
  { title: 'System status', href: '/status/' },
  { title: 'Help center', href: '/help/' },
  { title: 'GitHub', href: 'https://github.com/OxyHQ' },
];
