import { useId, useLayoutEffect, useRef, useState } from 'react';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiFediverseLine } from '@oxy.so/bloom/icons/RiFediverseLine';
import { RiRefreshLine } from '@oxy.so/bloom/icons/RiRefreshLine';
import sky from '../../assets/mention/sky.jpg';
import MentionPostCard from './MentionPostCard';
import type { MentionPost } from './data';
import './BeyondMention.css';

const sample: MentionPost = {
  name: 'Sky Club',
  handle: 'sky@cloud.example',
  avatar: sky,
  time: '2m',
  text: 'A little blue for anyone who spent the day indoors.',
  image: sky,
  imageAlt: 'Sunlight catching the tops of white clouds against a blue sky.',
  likes: 28,
  replies: 4,
  federated: true,
};

function transitionSky(photo: HTMLElement, media: HTMLElement, toFeed: boolean) {
  if (!photo.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const active = photo.getAnimations()[0];
  if (active) {
    active.reverse();
    return;
  }

  // Both layers stay in the grid, so the destination is already laid out.
  // Animate the crop, keeping the same clouds in proportion at every size.
  const full = photo.getBoundingClientRect();
  const frame = media.getBoundingClientRect();
  const inset = [
    frame.top - full.top,
    full.right - frame.right,
    full.bottom - frame.bottom,
    frame.left - full.left,
  ];
  const overview = { inset: '0px', borderRadius: '0px', visibility: 'visible' };
  const post = {
    visibility: 'visible',
    inset: inset.map((n) => `${n}px`).join(' '),
    borderRadius: getComputedStyle(media).borderRadius,
  };
  photo.animate(toFeed ? [overview, post] : [post, overview], {
    duration: 820,
    easing: 'cubic-bezier(.6, 0, .2, 1)',
  });
}

function ProfileLink() {
  return (
    <a href="https://mention.org/@oxy">
      Find Oxy on Mention
      <RiArrowRightUpLine width={18} height={18} fill="currentColor" aria-hidden />
    </a>
  );
}

export default function BeyondMention() {
  const [following, setFollowing] = useState(false);
  const skyImage = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const follow = useRef<HTMLButtonElement>(null);
  const replay = useRef<HTMLButtonElement>(null);
  const activated = useRef(false);
  const id = useId();

  useLayoutEffect(() => {
    if (!activated.current) return;
    const button = following ? replay : follow;
    button.current?.focus({ preventScroll: true });
  }, [following]);

  function toggle() {
    const media = result.current?.querySelector<HTMLElement>('.mention-media');
    if (skyImage.current && media) transitionSky(skyImage.current, media, !following);
    activated.current = true;
    setFollowing(!following);
  }

  return (
    <section
      id="beyond"
      className="mention-beyond"
      data-following={following}
      aria-labelledby={following ? `${id}-feed` : id}
    >
      <div className="container mention-beyond-inner">
        <div ref={skyImage} className="mention-beyond-sky">
          <img src={sky} alt="" loading="lazy" />
        </div>
        <div className="mention-beyond-intro" inert={following} aria-hidden={following}>
          <header>
            <h2 id={id} className="oxy-title">
              They post on Mastodon.
            </h2>
            <p>Search for a friend’s full Mastodon handle and follow them from Mention.</p>
          </header>
          <div data-sample-content>
            <div className="mention-beyond-profile">
              <img src={sample.avatar} width={44} height={44} alt="" loading="lazy" />
              <div>
                <strong>
                  {sample.name}
                  <RiFediverseLine width={16} height={16} fill="currentColor" aria-hidden />
                </strong>
                <span>@{sample.handle}</span>
              </div>
              <button
                ref={follow}
                type="button"
                onClick={toggle}
                aria-describedby={`${id}-hint`}
                aria-label="Follow Sky Club in the demo"
              >
                <span>Follow</span>
              </button>
            </div>
            <p id={`${id}-hint`}>Try the demo. Your account won’t change.</p>
          </div>
          <ProfileLink />
        </div>
        <div className="mention-beyond-feed" inert={!following} aria-hidden={!following}>
          <header>
            <h2 id={`${id}-feed`} className="oxy-title">
              You see it on Mention.
            </h2>
            <p id={`${id}-summary`}>
              New posts from Sky Club can now appear in your Following feed.
            </p>
          </header>
          <div ref={result} className="mention-beyond-result">
            <MentionPostCard post={sample} />
          </div>
          <div className="mention-beyond-actions">
            <button ref={replay} type="button" onClick={toggle} aria-describedby={`${id}-summary`}>
              <RiRefreshLine width={17} height={17} fill="currentColor" aria-hidden />
              Replay
            </button>
            <ProfileLink />
          </div>
        </div>
      </div>
    </section>
  );
}
