import type { ReactNode } from 'react';
import { RiFediverseLine } from '@oxy.so/bloom/icons/RiFediverseLine';
import { RiMoreFill } from '@oxy.so/bloom/icons/RiMoreFill';
import { RiShare2Line } from '@oxy.so/bloom/icons/RiShare2Line';
import { useCurrentLocale } from '../../lib/i18n';
import type { MentionPost } from './data';
import './MentionPostCard.css';

export default function MentionPostCard({
  post,
  coauthor,
  children,
}: {
  post: MentionPost;
  coauthor?: { name: string; avatar: string };
  children?: ReactNode;
}) {
  const locale = useCurrentLocale();
  return (
    <article className="mention-post" data-sample-content>
      <span className="mention-author">
        {post.avatar ? <img src={post.avatar} alt="" draggable={false} /> : post.name[0]}
        {coauthor && <img src={coauthor.avatar} alt="" draggable={false} />}
      </span>
      <header>
        <strong>{coauthor ? `${post.name} and ${coauthor.name}` : post.name}</strong>
        {post.federated && (
          <RiFediverseLine width={16} height={16} fill="currentColor" aria-hidden />
        )}
        {!coauthor && <span>{`@${post.handle}`}</span>}
        <span>{`· ${post.time}`}</span>
        <RiMoreFill fill="currentColor" />
      </header>
      <p lang={post.lang}>{children ?? post.text}</p>
      {post.image && (
        <img
          src={post.image.src}
          alt={post.image.alt}
          width={post.image.width}
          height={post.image.height}
          draggable={false}
          className="mention-media"
        />
      )}
      <div className="mention-post-actions" aria-hidden>
        <i className="mention-like" />
        {post.likes && <span>{post.likes}</span>}
        <i className="mention-reply" />
        {post.replies && <span>{post.replies}</span>}
        <i className="mention-repost" />
        <i className="mention-send" />
        <RiShare2Line fill="currentColor" />
        <i className="mention-save" />
        {post.lang && post.lang !== locale && <i className="mention-translate" />}
      </div>
    </article>
  );
}
