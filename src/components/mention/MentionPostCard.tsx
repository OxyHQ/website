import { RiFediverseLine } from '@oxy.so/bloom/icons/RiFediverseLine';
import { RiMoreFill } from '@oxy.so/bloom/icons/RiMoreFill';
import { RiShare2Line } from '@oxy.so/bloom/icons/RiShare2Line';
import type { MentionPost } from './data';
import './MentionPostCard.css';

// Mention's timeline row is reused unchanged for the opening composition.
export default function MentionPostCard({ post }: { post: MentionPost }) {
  return (
    <article className="mention-post" data-sample-content>
      <span className="mention-author">
        {post.avatar ? <img src={post.avatar} alt="" draggable={false} /> : post.name[0]}
      </span>
      <header>
        <strong>{post.name}</strong>
        {post.federated && (
          <RiFediverseLine width={16} height={16} fill="currentColor" aria-hidden />
        )}
        <span>@{post.handle}</span>
        <span>· {post.time}</span>
        <RiMoreFill fill="currentColor" />
      </header>
      <p lang={post.lang}>{post.text}</p>
      {post.image && (
        <img
          src={post.image}
          alt={post.imageAlt ?? ''}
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
        {post.lang && post.lang !== 'en' && <i className="mention-translate" />}
      </div>
    </article>
  );
}
