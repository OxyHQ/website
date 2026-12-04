import { RiVerifiedBadgeFill } from '@oxy.so/bloom/icons/RiVerifiedBadgeFill';
import type { MentionProfile } from './data';

interface MentionProfileCardProps {
  profile: MentionProfile;
  className?: string;
}

/** Floating profile preview used in the "your unique link" section. */
export default function MentionProfileCard({ profile, className = '' }: MentionProfileCardProps) {
  return (
    <article
      data-sample-content
      className={`relative w-[270px] rounded-2xl bg-surface p-4 text-left shadow-xl ring-1 ring-border ${className}`}
    >
      <button
        type="button"
        className="absolute right-3 top-3 rounded-full bg-foreground px-3.5 py-1 text-xs font-semibold text-background"
      >
        Follow
      </button>
      <img
        src={profile.avatar}
        alt={profile.name}
        draggable={false}
        className="size-12 rounded-full object-cover"
      />
      <div className="mt-2 flex items-center gap-1">
        <h4 className="text-body-md font-bold text-foreground">{profile.name}</h4>
        <span aria-hidden="true" className="inline-flex text-sky-500">
          <RiVerifiedBadgeFill width={16} height={16} fill="currentColor" />
        </span>
      </div>
      <p className="text-body-sm text-muted-foreground">@{profile.handle}</p>
      <p className="mt-1.5 text-body-xs leading-snug text-muted-foreground">{profile.bio}</p>
      <div className="mt-2.5 flex gap-4 text-body-xs text-muted-foreground">
        <span>
          <span className="font-bold text-foreground">{profile.following}</span> Following
        </span>
        <span>
          <span className="font-bold text-foreground">{profile.followers}</span> Followers
        </span>
      </div>
    </article>
  );
}
