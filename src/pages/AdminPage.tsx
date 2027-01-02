import { lazy } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Navigate } from '../lib/navigation';
import { useAuth } from '@oxy.so/services/ui/client';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import AdminLayout from '../components/admin/AdminLayout';
import SEO from '../components/SEO';
import Button from '../components/ui/Button';
import { useAdminAccess } from '../hooks/useAdminAccess';
import SiteSettingsAdmin from '../components/admin/sections/SiteSettingsAdmin';
import SeoAdmin from '../components/admin/sections/SeoAdmin';
import HeroAdmin from '../components/admin/sections/HeroAdmin';
import PagesAdmin from '../components/admin/sections/PagesAdmin';
import ProductsAdmin from '../components/admin/sections/ProductsAdmin';
import IncidentsAdmin from '../components/admin/sections/IncidentsAdmin';
import CategoriesAdmin from '../components/admin/sections/CategoriesAdmin';
import NewsroomAdmin from '../components/admin/sections/NewsroomAdmin';
import CoursesAdmin from '../components/admin/sections/CoursesAdmin';
import ResourcesAdmin from '../components/admin/sections/ResourcesAdmin';
import HelpAdmin from '../components/admin/sections/HelpAdmin';
import PricingAdmin from '../components/admin/sections/PricingAdmin';
import TestimonialsAdmin from '../components/admin/sections/TestimonialsAdmin';
import ChangelogAdmin from '../components/admin/sections/ChangelogAdmin';
import TeamAdmin from '../components/admin/sections/TeamAdmin';
import LocalesAdmin from '../components/admin/sections/LocalesAdmin';
import BackupAdmin from '../components/admin/sections/BackupAdmin';
import CommentsAdmin from '../components/admin/sections/CommentsAdmin';
import FeaturesAdmin from '../components/admin/sections/FeaturesAdmin';
import ReposAdmin from '../components/admin/sections/ReposAdmin';
import BadgesAdmin from '../components/admin/sections/BadgesAdmin';
import ReferralsAdmin from '../components/admin/sections/ReferralsAdmin';
import MediaAdmin from '../components/admin/sections/MediaAdmin';

// Its own chunk: its staff need not administer the site, and nobody else opens it.
const SupportAdmin = lazy(() => import('../components/admin/support/SupportAdmin'));

/** Shared chrome for the three non-admin outcomes below. */
function AdminGateScreen({
  overline,
  title,
  children,
}: {
  overline: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <SEO title={title} description="Oxy website administration." canonicalPath="/admin" noIndex />
      <div className="w-full max-w-md text-center">
        <p className="text-overline text-muted-foreground">/ {overline}</p>
        <h1 className="mt-3 text-heading-responsive-sm">{title}</h1>
        {children}
      </div>
    </div>
  );
}

/**
 * The support inbox is decided by Gemies, so it is taken out before this site's
 * own gate: a person may hold either key without the other.
 */
export default function AdminPage() {
  const { pathname } = useLocation();
  return /^\/admin\/support(?:\/|$)/.test(pathname) ? <SupportAdmin /> : <SiteAdminPage />;
}

function SiteAdminPage() {
  const { signIn } = useAuth();
  const { isAdmin, isAuthenticated, userId, username, permission, isPending, isError, refetch } =
    useAdminAccess();

  // Authorization is the server's answer, never a guess made here — see
  // `useAdminAccess`. Each outcome below is a distinct, recoverable state:
  // earlier versions of this gate collapsed "still resolving" and "not allowed"
  // into a single terminal 404, which is how signed-in admins got locked out
  // whenever the SDK's auth cold boot resolved after the first render.

  if (isPending) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <Skeleton.Box width={160} height={20} borderRadius={4} />
        <Skeleton.Box width={220} height={12} borderRadius={4} />
        <span className="sr-only">Checking admin access…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <AdminGateScreen overline="Status: unavailable" title="Couldn't verify access">
        <p className="mt-3 text-pretty text-muted-foreground">
          Access could not be checked right now. Your session is fine — try again in a moment.
        </p>
        <div className="mt-6 flex justify-center">
          <Button variant="primary" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      </AdminGateScreen>
    );
  }

  if (!isAuthenticated) {
    return (
      <AdminGateScreen overline="Status: signed out" title="Sign in to continue">
        <p className="mt-3 text-pretty text-muted-foreground">
          Administration requires an Oxy account with admin access.
        </p>
        <div className="mt-6 flex justify-center">
          <Button variant="primary" onClick={() => signIn()}>
            Sign in
          </Button>
        </div>
      </AdminGateScreen>
    );
  }

  if (!isAdmin) {
    return (
      <AdminGateScreen overline="Status: 403" title="You don't have access">
        <p className="mt-3 text-pretty text-muted-foreground">
          You're signed in{username ? ` as @${username}` : ''}, but this account isn't an
          administrator.
        </p>
        {/* Admin is the Oxy Website's operator key, held by the owners and
            admins of the organization that owns the site (oxy ADR 0056).
            Nothing is granted per person: the organization role is the switch. */}
        {permission && (
          <p className="mt-3 text-pretty text-muted-foreground">
            Site administration (<code className="font-mono text-xs">{permission}</code>) is held by
            the owners and admins of the Oxy organization. Ask an owner to give this account one of
            those roles.
          </p>
        )}
        {userId && (
          <p className="mt-4 break-all rounded-md bg-surface px-3 py-2 font-mono text-xs text-muted-foreground">
            User ID: {userId}
          </p>
        )}
        <div className="mt-6 flex justify-center">
          <Button variant="outline" href="/">
            Go to homepage
          </Button>
        </div>
      </AdminGateScreen>
    );
  }

  return (
    <Routes>
      {/* One shell for every section, so moving between sections keeps the
          sidebar, its scroll and its collapsed state instead of remounting them. */}
      <Route element={<AdminLayout />}>
        <Route index element={<Navigate to="settings" replace />} />
        <Route path="settings" element={<SiteSettingsAdmin />} />
        <Route path="seo" element={<SeoAdmin />} />
        <Route path="hero" element={<HeroAdmin />} />
        <Route path="pages" element={<PagesAdmin />} />
        <Route path="products" element={<ProductsAdmin />} />
        <Route path="incidents" element={<IncidentsAdmin />} />
        <Route path="categories" element={<CategoriesAdmin />} />
        <Route path="newsroom" element={<NewsroomAdmin />} />
        <Route path="courses" element={<CoursesAdmin />} />
        <Route path="resources" element={<ResourcesAdmin />} />
        <Route path="help" element={<HelpAdmin />} />
        <Route path="pricing" element={<PricingAdmin />} />
        <Route path="testimonials" element={<TestimonialsAdmin />} />
        <Route path="changelog" element={<ChangelogAdmin />} />
        <Route path="team" element={<TeamAdmin />} />
        <Route path="locales" element={<LocalesAdmin />} />
        <Route path="backup" element={<BackupAdmin />} />
        <Route path="comments" element={<CommentsAdmin />} />
        <Route path="features" element={<FeaturesAdmin />} />
        <Route path="repos" element={<ReposAdmin />} />
        <Route path="badges" element={<BadgesAdmin />} />
        <Route path="referrals" element={<ReferralsAdmin />} />
        <Route path="media" element={<MediaAdmin />} />
        <Route path="*" element={<Navigate to="settings" replace />} />
      </Route>
    </Routes>
  );
}
