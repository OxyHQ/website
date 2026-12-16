import glass from '../../assets/mention/post-nate.jpg';
import color from '../../assets/mention/post-oxy.jpg';
import avatarJoan from '../../assets/mention/avatar-joan.jpg';
import avatarNate from '../../assets/mention/avatar-nate.jpg';
import avatarOxy from '../../assets/mention/avatar-oxy.jpg';
import postOxy from '../../assets/mention/post-oxy2.jpg';

export interface MentionPost {
  name: string;
  handle: string;
  time: string;
  text: string;
  avatar?: string;
  image?: string;
  imageAlt?: string;
  federated?: boolean;
  lang?: string;
  likes?: number;
  replies?: number;
}

// Sample content from the original demo, interleaved with illustrative posts.
// The first four are also the floating previews at the start of the scene.
export const MENTION_POSTS: readonly MentionPost[] = [
  {
    name: 'Joan Carles',
    handle: 'joan',
    avatar: avatarJoan,
    time: '3m',
    text: 'Just got back from a hike and WOW, the view was worth every step! 🏞️',
    image: '/images/landing/hero-panel-poster.webp',
  },
  {
    name: 'Eli',
    handle: 'elisketches',
    avatar: '/images/cities/rome.jpg',
    time: '14m',
    text: 'Friday nights on film.',
    likes: 16,
    replies: 2,
    image: '/images/hero/hero-3.webp',
  },
  {
    name: 'Nate Isern',
    handle: 'nate',
    avatar: avatarNate,
    time: '20m',
    text: 'Hi!!! Happy to be using Mention!',
    image: glass,
  },
  {
    name: 'Sol',
    handle: 'solstice',
    avatar: color,
    time: '32m',
    text: 'We made it up here just in time for sunset.',
    likes: 3,
    image: '/images/cities/paris.jpg',
  },
  {
    name: 'Nate Isern',
    handle: 'nate',
    avatar: avatarNate,
    time: '48m',
    text: 'Los cambios son inevitables, pero también son una oportunidad de crecimiento.',
    lang: 'es',
  },
  {
    name: 'Oxy',
    handle: 'oxy',
    avatar: avatarOxy,
    time: '1h',
    text: 'Posts. Communities. Feeds. Photos. Polls. Streams. Questions. Videos. Chat.',
    image: postOxy,
  },
];
