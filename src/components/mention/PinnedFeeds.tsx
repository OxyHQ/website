import { useId, useState, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import PageSection from '../layout/PageSection';
import MentionPostCard from './MentionPostCard';
import type { MentionPost } from './data';

// Built-in feeds from Mention's PresetFeeds. Only the examples below are local.
const feeds = [
  { name: 'Following', description: 'The latest posts from people you follow.' },
  { name: 'Trending', description: "What's popular across Mention right now." },
  { name: 'Discover', description: 'Fresh posts and people from across the network.' },
] as const;
type Choice = (typeof feeds)[number]['name'];
type Feed = 'For You' | Choice;

const sketchWalk: MentionPost = {
  name: 'Eli',
  handle: 'elisketches',
  time: '8m',
  text: 'Sketch walk on Sunday. Meet at the old station at ten!',
  likes: 24,
  replies: 3,
};

const posts: Record<Feed, readonly MentionPost[]> = {
  'For You': [
    {
      name: 'Mira',
      handle: 'outside',
      time: '4m',
      text: 'Where do you go when you need a quiet hour in the city?',
      likes: 12,
      replies: 5,
    },
    sketchWalk,
  ],
  Following: [
    {
      name: 'Sol',
      handle: 'solstice',
      time: '2m',
      text: 'We’re playing a short set on the roof tonight. Bring a sweater!',
      likes: 6,
      replies: 2,
    },
    sketchWalk,
  ],
  Trending: [
    {
      name: 'Iris',
      handle: 'nightshift',
      time: '18m',
      text: 'Anyone else watching the meteor shower? I’ve counted six!',
      likes: 280,
      replies: 42,
    },
    {
      name: 'Remy',
      handle: 'afterdark',
      time: '24m',
      text: 'Our street went quiet as a green streak crossed the sky.',
      likes: 156,
      replies: 19,
    },
  ],
  Discover: [
    {
      name: 'Kai',
      handle: 'fieldnotes',
      time: '6m',
      text: 'I’m recording a minute of sound at every stop on my train.',
      likes: 21,
      replies: 4,
    },
    {
      name: 'Noa',
      handle: 'papercuts',
      time: '11m',
      text: 'My first book is here. Eight stories on one folded sheet.',
      likes: 17,
      replies: 3,
    },
  ],
};

export default function PinnedFeeds() {
  const id = useId();
  const reduce = useReducedMotion();
  const [current, select] = useState<Feed>('For You');
  // Append new feeds in pin order. Unpinning keeps a feed's place for later.
  const [saved, setSaved] = useState<ReadonlyMap<Choice, boolean>>(
    () => new Map([['Following', true]]),
  );
  const tabs: Feed[] = ['For You', ...Array.from(saved.keys()).filter((name) => saved.get(name))];

  function toggle(name: Choice) {
    const pinned = saved.get(name);
    setSaved(new Map(saved).set(name, !pinned));
    if (!pinned) select(name);
    else if (current === name) select('For You');
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(tabs[next]);
    event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
  }

  return (
    <PageSection id="feeds" innerClassName="mention-feature mention-pins">
      <div className="mention-feature-copy">
        <h2 className="oxy-title">Pin the feeds you love.</h2>
        <p>Tap + to add a feed to Home. Switch tabs to see its posts.</p>
        <fieldset className="mention-directory">
          <legend className="sr-only">Choose feeds for the Home preview</legend>
          {feeds.map(({ name, description }) => (
            <button
              key={name}
              type="button"
              data-feed={name}
              aria-label={`${saved.get(name) ? 'Unpin' : 'Pin'} ${name}`}
              aria-describedby={`${id}-about-${name}`}
              aria-controls={id}
              data-pinned={!!saved.get(name)}
              onClick={() => toggle(name)}
            >
              <span className="mention-feed-icon" aria-hidden />
              <span>
                <strong>{name}</strong>
                <span id={`${id}-about-${name}`}>{description}</span>
              </span>
              <span className="mention-feed-toggle" aria-hidden />
            </button>
          ))}
        </fieldset>
      </div>
      <div className="mention-home-preview" id={id} data-sample-content>
        <div className="mention-home-tabs" role="tablist" aria-label="Home preview">
          {tabs.map((name, index) => (
            <button
              type="button"
              key={name}
              id={`${id}-tab-${index}`}
              role="tab"
              aria-selected={current === name}
              tabIndex={current === name ? 0 : -1}
              aria-controls={`${id}-posts`}
              onKeyDown={(event) => navigate(event, index)}
              onClick={() => select(name)}
            >
              {name}
              {current === name && (
                <motion.span
                  layoutId={reduce ? undefined : `${id}-underline`}
                  transition={{
                    type: 'tween',
                    duration: reduce ? 0 : 0.32,
                    ease: [0.2, 0.7, 0.25, 1],
                  }}
                />
              )}
            </button>
          ))}
        </div>
        <div
          className="mention-home-posts"
          role="tabpanel"
          id={`${id}-posts`}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: This tabpanel has no focusable children.
          tabIndex={0}
          aria-labelledby={`${id}-tab-${tabs.indexOf(current)}`}
        >
          {posts[current].map((post) => (
            <MentionPostCard key={post.handle} post={post} />
          ))}
        </div>
        <span role="status" className="sr-only">
          {current} feed selected. Your Home tabs are {tabs.join(', ')}.
        </span>
      </div>
    </PageSection>
  );
}
