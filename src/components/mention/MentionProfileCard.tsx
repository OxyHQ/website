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
      <span
        aria-hidden="true"
        className="absolute right-3 top-3 rounded-full bg-foreground px-3.5 py-1 text-xs font-semibold text-background"
      >
        Follow
      </span>
      <img
        src={profile.avatar}
        alt={profile.name}
        draggable={false}
        className="size-12 rounded-full object-cover"
      />
      <h4 className="mt-2 text-body-md font-bold text-foreground">{profile.name}</h4>
      <p className="text-body-sm text-muted-foreground">@{profile.handle}</p>
      <p className="mt-1.5 text-body-xs leading-snug text-muted-foreground">{profile.bio}</p>
      <p className="mt-2.5 text-body-xs text-muted-foreground">Example profile</p>
    </article>
  );
}
