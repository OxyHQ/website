import laia from '../../assets/mention/portraits/laia.webp';
import elisa from '../../assets/mention/portraits/elisa.webp';
import nate from '../../assets/mention/portraits/nate.webp';
import sol from '../../assets/mention/portraits/sol.webp';
import kai from '../../assets/mention/portraits/kai.webp';
import sora from '../../assets/mention/portraits/sora.webp';
import mia from '../../assets/mention/portraits/mia.webp';
import skyClub from '../../assets/mention/portraits/sky-club.webp';
import summit from '../../assets/mention/posts/summit.webp';
import friday from '../../assets/mention/posts/friday.webp';
import hello from '../../assets/mention/posts/hello.webp';
import dusk from '../../assets/mention/posts/dusk.webp';

// Each demo profile travels with its portrait across posts, replies and Clips.
export const profiles = {
  laia: { name: 'Laia Serra', handle: 'laia', avatar: laia },
  elisa: { name: 'Elisa', handle: 'elisketches', avatar: elisa },
  nate: { name: 'Nate Isern', handle: 'nate', avatar: nate },
  sol: { name: 'Sol', handle: 'solstice', avatar: sol },
  kai: { name: 'Kai', handle: 'fieldnotes', avatar: kai },
  sora: { name: 'Sora', handle: 'sora', avatar: sora },
  mia: { name: 'Mia', handle: 'mia@mastodon.example', avatar: mia },
  skyClub: { name: 'Sky Club', avatar: skyClub },
} as const;

// Reserve the final layout before decoding. The Watch transition measures
// its starting position from the bottom of this feed.
function illustration(src: string, alt: string) {
  return { src, alt, width: 720, height: 480 };
}

export interface MentionPost {
  name: string;
  handle: string;
  time: string;
  text: string;
  avatar?: string;
  image?: { src: string; alt: string; width: number; height: number };
  federated?: boolean;
  lang?: string;
  likes?: number;
  replies?: number;
}

export const watchPost = {
  ...profiles.sol,
  time: '1h',
  text: 'Above the valley. A little flight over the lake.',
  likes: 84,
  replies: 12,
  image: {
    src: '/images/landing/hero-panel-poster.webp',
    alt: 'Aerial view over a lake in the valley.',
    width: 1600,
    height: 900,
  },
} satisfies MentionPost;

// Sample content from the original demo, interleaved with illustrative posts.
// The first four are also the floating previews at the start of the scene.
export const MENTION_POSTS: readonly MentionPost[] = [
  {
    ...profiles.laia,
    time: '3m',
    text: 'Just got back from a hike and WOW, the view was worth every step! 🏞️',
    image: illustration(summit, 'Laia looks across a turquoise lake to snowcapped peaks.'),
  },
  {
    ...profiles.elisa,
    time: '14m',
    text: 'Friday nights on film.',
    likes: 16,
    replies: 2,
    image: illustration(friday, 'Two friends laugh over pizza under the lights of a city street.'),
  },
  {
    ...profiles.nate,
    time: '20m',
    text: 'Hi!!! Happy to be using Mention!',
    image: illustration(hello, 'An artist waves and shows a new painting in a sunlit studio.'),
  },
  {
    ...profiles.sol,
    time: '32m',
    text: 'We made it up here just in time for sunset.',
    likes: 3,
    image: illustration(dusk, 'Sol watches the sun set over Paris from a balcony.'),
  },
  {
    ...profiles.nate,
    time: '48m',
    text: 'Los cambios son inevitables, pero también son una oportunidad de crecimiento.',
    lang: 'es',
  },
  watchPost,
];
