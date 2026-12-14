import { useLocation, useParams } from 'react-router-dom';
import { Link } from '../lib/navigation';
import { useQuery } from '@tanstack/react-query';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { useOxy } from '@oxy.so/services/ui/client';
import { getNormalizedUserHandle, type User } from '@oxy.so/core';
import { Avatar } from '@oxy.so/bloom/avatar';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import { useUserProfile } from '../api/hooks';
import { normalizeUsername, profilePath } from '../lib/username';

type TabType = 'followers' | 'following';

const TABS: Array<{ value: TabType; label: string }> = [
  { value: 'followers', label: 'Followers' },
  { value: 'following', label: 'Following' },
];

function UserRow({ user }: { user: User }) {
  const displayName =
    user.name.displayName?.trim() || getNormalizedUserHandle(user) || user.username;
  return (
    <Link
      to={profilePath(user.username)}
      className="block border-b border-border px-1 py-4 transition-colors hover:bg-surface/50"
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <Avatar
            source={user.avatar ?? undefined}
            size={48}
            variant="thumb"
            placeholderColor={user.color ?? undefined}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body-md font-bold text-foreground">{displayName}</p>
          <p className="truncate text-body-md text-muted-foreground">@{user.username}</p>
          {user.bio && <p className="mt-1 text-body-md text-foreground line-clamp-2">{user.bio}</p>}
        </div>
      </div>
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="border-b border-border px-1 py-4">
          <div className="flex gap-3">
            <Skeleton.Circle size={48} />
            <div className="flex-1 space-y-2">
              <Skeleton.Box width={128} height={16} borderRadius={4} />
              <Skeleton.Box width={96} height={16} borderRadius={4} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function UserFollowersPage() {
  const { username: rawUsername = '' } = useParams<{ username: string }>();
  const username = normalizeUsername(rawUsername);
  const { pathname } = useLocation();
  // The route is the single source of truth for the tab: `/u/:username/following`
  // vs `/u/:username/followers`. Deriving it here (instead of mirroring it into
  // local state) keeps the canonical URL and the highlighted tab in lockstep,
  // and re-derives correctly when navigating between the two routes.
  const activeTab: TabType = pathname.endsWith('/following') ? 'following' : 'followers';
  const { oxyServices } = useOxy();
  const { data: profile } = useUserProfile(username);
  const userId = profile?.user._id;
  const canViewFollowList = Boolean(userId && profile?.stats);

  const { data, isLoading } = useQuery({
    queryKey: ['user-follow-list', userId, activeTab],
    queryFn: async () => {
      if (!userId || !canViewFollowList) return { users: [] as User[], total: 0 };
      if (activeTab === 'followers') {
        const res = await oxyServices.follows.followers(userId, { limit: 50 });
        return { users: res.followers, total: res.total };
      }
      const res = await oxyServices.follows.following(userId, { limit: 50 });
      return { users: res.following, total: res.total };
    },
    enabled: canViewFollowList,
    staleTime: 60_000,
  });

  const displayName = profile
    ? profile.user.name.displayName?.trim() || getNormalizedUserHandle(profile.user) || username
    : username;
  const isActivityPrivate = Boolean(profile && !profile.stats);

  const tabLabel = activeTab === 'followers' ? 'Followers' : 'Following';
  const users = data?.users ?? [];

  return (
    <div className="flex min-h-screen max-w-screen flex-col overflow-x-clip bg-background">
      <SEO
        title={`${tabLabel} · ${displayName} (@${username})`}
        description={`${tabLabel} of ${displayName} on Oxy`}
        canonicalPath={profilePath(username, activeTab)}
      />
      <Navbar />

      <main className="flex flex-1 flex-col">
        <div className="container">
          <div className="mx-auto w-full max-w-[720px] px-[var(--layout-gutter)] py-12">
            {/* Owner header */}
            <Link to={profilePath(username)} className="mb-5 flex items-center gap-3">
              {profile && (
                <div className="shrink-0">
                  <Avatar
                    source={profile.user.avatar}
                    size={40}
                    variant="thumb"
                    placeholderColor={profile.user.color}
                  />
                </div>
              )}
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold text-foreground">{displayName}</h1>
                <p className="truncate text-body-sm text-muted-foreground">@{username}</p>
              </div>
            </Link>

            {/* Tabs */}
            <div className="flex border-b border-border">
              {TABS.map((tab) => (
                <Link
                  key={tab.value}
                  to={profilePath(username, tab.value)}
                  className="relative flex-1 py-3.5 text-center text-sm font-medium transition-colors hover:bg-surface/50"
                >
                  <span
                    className={
                      activeTab === tab.value ? 'text-foreground' : 'text-muted-foreground'
                    }
                  >
                    {tab.label}
                  </span>
                  {activeTab === tab.value && (
                    <div className="absolute bottom-0 left-1/2 h-[3px] w-14 -translate-x-1/2 rounded-full bg-primary" />
                  )}
                </Link>
              ))}
            </div>

            {/* List */}
            {isActivityPrivate ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                @{username} does not share activity publicly.
              </p>
            ) : isLoading ? (
              <ListSkeleton />
            ) : users.length > 0 ? (
              <div>
                {users.map((u) => (
                  <UserRow key={u.id ?? u.username} user={u} />
                ))}
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">No {activeTab} yet</p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
