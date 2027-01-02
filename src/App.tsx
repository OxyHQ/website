import { MotionConfig } from 'framer-motion';
import { useState, useCallback, useEffect, lazy, Suspense } from 'react';
import { SiteFirstPaintHandoff } from './components/layout/SiteFirstPaintHandoff';
import { BrowserRouter, Routes, Route, Outlet, parsePath, useLocation } from 'react-router-dom';
import { Navigate } from './lib/navigation';
import { CONSOLIDATED_APP_PATHS } from './data/consolidatedApps';
import { RETIRED_PRODUCT_LEGAL_PATHS, TRANSPARENCY_REDIRECTS } from './lib/transparency';
import TransparencyPage from './pages/TransparencyPage';
import { QueryClientProvider } from '@tanstack/react-query';
import { OxyProvider, useAccountColor, useOxy } from '@oxy.so/services/ui/client';
import { BloomProvider } from '@oxy.so/bloom/provider';
import type { ThemeMode as BloomThemeMode } from '@oxy.so/bloom/theme';
import { ImageResolverProvider } from '@oxy.so/bloom/image-resolver';
import { BloomScope } from '@oxy.so/bloom/appearance';
import { resolveInitialLocale } from './lib/i18n/locale-preference';
import { OXY_API } from './lib/oxyApi';
import {
  getSavedMode,
  getSavedPreset,
  saveModePreference,
  saveColorPresetPreference,
  type ThemeMode,
  type AppColorName,
} from './theme';
import { LocaleProvider, DEFAULT_LOCALE, SUPPORTED_LOCALES } from './lib/i18n';
import { AskGemiesProvider } from './lib/ask-gemies';
import { setOxyServices, releaseOxyServices } from './api/client';
import { setPlatformStatsOxyServices } from './api/platformStatsStore';
import { isFairCoinHost } from './lib/host';
import { marketingCanvasClass, siteLayout } from './lib/marketingCanvas';
import ErrorBoundary from './components/ErrorBoundary';
import SupportMessenger from './components/integrations/SupportMessenger';
import NewsroomRouteFallback from './components/newsroom/NewsroomRouteFallback';
import { queryClient } from './api/queryClient';
import {
  loadNewsroomPage,
  loadNewsroomPostPage,
  loadNewsroomPostPreviewPage,
} from './lib/route-preload';

import HomePage from './pages/HomePage';
// Keep the FairCoin routes lazy so only visitors to the connected
// wallet flows download Wagmi, viem and the wallet SDKs.
const FairCoinParticipatePage = lazy(() => import('./pages/FairCoinParticipate'));
const FairCoinPilotPage = lazy(() => import('./pages/FairCoinPilot'));
const FairCoinLanding = lazy(() => import('./pages/FairCoinLanding'));
const FairCoinBridgePage = lazy(() => import('./pages/FairCoinBridge'));
const FairCoinBuyPage = lazy(() => import('./pages/FairCoinBuy'));
const FairCoinUnwrapPage = lazy(() => import('./pages/FairCoinUnwrap'));
const FairCoinBridgeDepositPage = lazy(() => import('./pages/FairCoinBridgeDeposit'));
const FairCoinWalletPage = lazy(() => import('./pages/FairCoinWallet'));

const AdminPage = lazy(() => import('./pages/AdminPage'));
const PartnersPage = lazy(() => import('./pages/PartnersPage'));
const CareersPage = lazy(() => import('./pages/CareersPage'));
const OnePage = lazy(() => import('./pages/OnePage'));
const StorePage = lazy(() => import('./pages/StorePage'));
const StoreProductPage = lazy(() => import('./pages/StoreProductPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const NewsroomPage = lazy(loadNewsroomPage);
const NewsroomPostPage = lazy(loadNewsroomPostPage);
const NewsroomPostPreviewPage = lazy(loadNewsroomPostPreviewPage);
const AcademyPage = lazy(() => import('./pages/AcademyPage'));
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'));
const LessonPage = lazy(() => import('./pages/LessonPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const OxyOSPage = lazy(() => import('./pages/OxyOSPage'));
const OxyOSDownloadsPage = lazy(() => import('./pages/OxyOSDownloadsPage'));
const TNPPage = lazy(() => import('./pages/TNPPage'));
const TNPInstallPage = lazy(() => import('./pages/TNPInstallPage'));
const HomiioPage = lazy(() => import('./pages/HomiioPage'));
const MentionPage = lazy(() => import('./pages/MentionPage'));
const PeablePage = lazy(() => import('./pages/PeablePage'));
const PeablePaymentsPage = lazy(() => import('./pages/PeablePaymentsPage'));
const CommonsPage = lazy(() => import('./pages/CommonsPage'));
const AppsPage = lazy(() => import('./pages/AppsPage'));
const AppDetailPage = lazy(() => import('./pages/AppDetailPage'));
const FaqsPage = lazy(() => import('./pages/FaqsPage'));
const CareerDetailPage = lazy(() => import('./pages/CareerDetailPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const BrandPage = lazy(() => import('./pages/BrandPage'));
const PressPage = lazy(() => import('./pages/PressPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const InitiativePage = lazy(() => import('./pages/InitiativePage'));
const AIPricingPage = lazy(() => import('./pages/AIPricingPage'));
const AIInferencePage = lazy(() => import('./pages/AIInferencePage'));
const AIModelsPage = lazy(() => import('./pages/AIModelsPage'));
const AIModelDetailPage = lazy(() => import('./pages/AIModelDetailPage'));
const AIEnterprisePage = lazy(() => import('./pages/AIEnterprisePage'));
const AITrustPage = lazy(() => import('./pages/AITrustPage'));
const EnterprisePage = lazy(() => import('./pages/EnterprisePage'));
const ContactSalesPage = lazy(() => import('./pages/ContactSalesPage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const HelpArticlePage = lazy(() => import('./pages/HelpArticlePage'));
const ChangelogPage = lazy(() => import('./pages/ChangelogPage'));
const DocsPage = lazy(() => import('./pages/DocsPage'));
const DocsIntroPage = lazy(() => import('./pages/DocsIntroPage'));
const BloomPage = lazy(() => import('./pages/BloomPage'));
const BloomDemoIsolationPage = lazy(() => import('./pages/BloomDemoIsolationPage'));
const BloomColorSystemPage = lazy(() => import('./components/docs/BloomColorSystemPage'));
const BloomComponentPage = lazy(() => import('./components/docs/BloomComponentPage'));
const BloomComponentsHub = lazy(() =>
  import('./components/docs-platform/BloomComponentsHub').then((m) => ({
    default: m.BloomComponentsHub,
  })),
);
const DevelopersPage = lazy(() => import('./pages/DevelopersPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const StatementsPage = lazy(() => import('./pages/StatementsPage'));
const StatementPage = lazy(() => import('./pages/StatementPage'));
const ReportContentPage = lazy(() => import('./pages/ReportContentPage'));
const CounterNoticePage = lazy(() => import('./pages/CounterNoticePage'));
const AccountDeletionPage = lazy(() => import('./pages/AccountDeletionPage'));
const ChildSafetyPage = lazy(() => import('./pages/ChildSafetyPage'));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage'));
const UserFollowersPage = lazy(() => import('./pages/UserFollowersPage'));
const FeatureBoardPage = lazy(() => import('./pages/FeatureBoardPage'));
const FeatureRequestPage = lazy(() => import('./pages/FeatureRequestPage'));
const AstroPage = lazy(() => import('./pages/AstroPage'));
const MercariaPage = lazy(() => import('./pages/MercariaPage'));
const AIPage = lazy(() => import('./pages/AIPage'));
const CompanyPage = lazy(() => import('./pages/CompanyPage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const CompanyArticlePage = lazy(() => import('./pages/CompanyArticlePage'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
const StatusHistoryPage = lazy(() => import('./pages/StatusHistoryPage'));
const ReferralsPage = lazy(() => import('./pages/ReferralsPage'));
const ReferralsDashboardPage = lazy(() => import('./pages/ReferralsDashboardPage'));
const SustainPage = lazy(() => import('./pages/SustainPage'));
const OldHomePage = lazy(() => import('./pages/OldHomePage'));
const HorizonPage = lazy(() => import('./pages/HorizonPage'));

// Registered Oxy OAuth client ids for the public website. A client id travels
// inside the bundle, so it is public by construction and lives here, not in the
// environment. `vite dev` uses the development application; every build uses
// the production one.
const OXY_PRODUCTION_CLIENT_ID = 'oxy_dk_f9a8aea3575c7890ef89c906e8f117a2795976b43a37c85f';
const OXY_DEVELOPMENT_CLIENT_ID = 'oxy_dk_e572a3df046f98c2c29098f1349a7927183751e08ca2b757';
const OXY_CLIENT_ID = import.meta.env.DEV ? OXY_DEVELOPMENT_CLIENT_ID : OXY_PRODUCTION_CLIENT_ID;

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  // Derived-state pattern: react to location changes during render without
  // reaching for useEffect. Track the last (pathname, hash) tuple and pick
  // one of two behaviours when it changes:
  //
  //   1. hash present → defer to rAF so the target element has had a chance
  //      to render, then `scrollIntoView` on it. Falls back to scrollTo(0,0)
  //      if the element is missing.
  //   2. no hash      → scroll to top synchronously (original behaviour).
  //
  // rAF is needed for case 1 because react-router updates `location`
  // synchronously during render — the new page hasn't mounted yet at this
  // point, so `getElementById` would return null.
  const [lastKey, setLastKey] = useState(`${pathname}${hash}`);
  const currentKey = `${pathname}${hash}`;
  if (lastKey !== currentKey) {
    setLastKey(currentKey);
    if (typeof window !== 'undefined') {
      if (hash) {
        const targetId = hash.slice(1);
        requestAnimationFrame(() => {
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ block: 'start' });
          } else {
            window.scrollTo(0, 0);
          }
        });
      } else {
        window.scrollTo(0, 0);
      }
    }
  }
  return null;
}

// The FairCoin apex keeps its own brand, so no account colour is applied there.
const canWearAccountColor = () => !isFairCoinHost();

function AppSetup({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { oxyServices } = useOxy();

  // The account colour is the one every Oxy app wears. Mounted once, below both
  // the Oxy and Bloom providers; a signed-out visitor keeps the default.
  useAccountColor({ canUse: canWearAccountColor });

  // Wire the website's own-backend fetch client to the SDK session so every
  // /api call carries the current bearer token without manual token plumbing.
  setOxyServices(oxyServices);
  useEffect(() => {
    setOxyServices(oxyServices);
    return () => releaseOxyServices(oxyServices);
  }, [oxyServices]);
  setPlatformStatsOxyServices(oxyServices);

  // Resolve Bloom image file IDs to download URLs. The optional `variant`
  // selects the rendition (e.g. 'thumb') and is forwarded from Avatar's
  // variant prop — the single chokepoint for cloud.oxy.so URL construction.
  const resolveImage = useCallback(
    (fileId: string, variant?: string): string | undefined => {
      if (!fileId) return undefined;
      if (fileId.startsWith('http')) return fileId;
      return oxyServices.assets.publicUrl(fileId, variant);
    },
    [oxyServices],
  );

  return (
    <ImageResolverProvider value={resolveImage}>
      <div className="site-window" data-layout={siteLayout(pathname)}>
        {children}
      </div>
    </ImageResolverProvider>
  );
}

function LocaleLayout() {
  return (
    <LocaleProvider>
      <AskGemiesProvider>
        <SupportMessenger>
          <Outlet />
        </SupportMessenger>
      </AskGemiesProvider>
    </LocaleProvider>
  );
}

/**
 * The locale prefixes that get their own mirror of the public route tree.
 *
 * The default locale is deliberately absent: it is canonical at the bare path
 * (`/pricing`, never `/en/pricing`). `SEO.tsx`'s `buildLocalizedUrl` (canonical
 * + hreflang + x-default), `locale-context.tsx`'s `setLocale`, the prerender and
 * the sitemap all implement the same rule, keyed on the static `DEFAULT_LOCALE`
 * rather than the CMS-configured default — the URL shape must not shift when
 * someone flips a CMS toggle, or every already-indexed URL silently changes
 * meaning.
 */
const LOCALE_PREFIXES = SUPPORTED_LOCALES.filter((code) => code !== DEFAULT_LOCALE);

/**
 * Collapse `/en/pricing` onto the canonical `/pricing`.
 *
 * Kept as a real route rather than folded into the locale branches, because
 * those only exist for non-default locales now — see {@link LOCALE_PREFIXES}.
 */
function CollapseDefaultLocalePrefix() {
  const location = useLocation();
  const rest = location.pathname.slice(DEFAULT_LOCALE.length + 1) || '/';
  return <Navigate to={rest + location.search + location.hash} replace />;
}

function TransparencyRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  const destination = parsePath(to);
  return <Navigate to={{ ...destination, search, hash: destination.hash ?? hash }} replace />;
}

function PublicRoutes() {
  // The SPA serves two brands. On fairco.in only the FairCoin surface is
  // mounted; every Oxy route falls through to NotFoundPage. On oxy.so the
  // FairCoin landing + bridge are mounted under /faircoin alongside the full
  // Oxy site. Same SPA, hostname picks which routes exist.
  if (isFairCoinHost()) {
    return (
      <>
        <Route index element={<FairCoinLanding />} />
        <Route path="buy" element={<FairCoinBuyPage />} />
        <Route path="unwrap" element={<FairCoinUnwrapPage />} />
        <Route path="redeem" element={<FairCoinUnwrapPage />} />
        <Route path="bridge" element={<FairCoinBridgePage />} />
        <Route path="bridge/deposit" element={<FairCoinBridgeDepositPage />} />
        <Route path="wallet" element={<FairCoinWalletPage />} />
        <Route path="participate" element={<FairCoinParticipatePage />} />
        <Route path="pilot" element={<FairCoinPilotPage />} />
      </>
    );
  }
  return (
    <>
      <Route index element={<HomePage />} />
      <Route path="old" element={<OldHomePage />} />
      <Route path="faircoin" element={<FairCoinLanding />} />
      <Route path="faircoin/buy" element={<FairCoinBuyPage />} />
      <Route path="faircoin/unwrap" element={<FairCoinUnwrapPage />} />
      <Route path="faircoin/redeem" element={<FairCoinUnwrapPage />} />
      <Route path="faircoin/bridge" element={<FairCoinBridgePage />} />
      <Route path="faircoin/bridge/deposit" element={<FairCoinBridgeDepositPage />} />
      <Route path="faircoin/wallet" element={<FairCoinWalletPage />} />
      <Route path="faircoin/participate" element={<FairCoinParticipatePage />} />
      <Route path="faircoin/pilot" element={<FairCoinPilotPage />} />
      <Route path="partners" element={<PartnersPage />} />
      <Route path="referrals" element={<ReferralsPage />} />
      <Route path="referrals/dashboard" element={<ReferralsDashboardPage />} />
      {/* /technologies was the ecosystem directory; /apps is. Both old URLs
          are linked from outside, so they redirect rather than 404. */}
      <Route path="technologies" element={<Navigate to="/apps" replace />} />
      <Route path="products" element={<Navigate to="/apps" replace />} />
      <Route path="status" element={<StatusPage />} />
      <Route path="status/history/:page" element={<StatusHistoryPage />} />
      <Route path="company" element={<CompanyPage />} />
      <Route path="company/team" element={<TeamPage />} />
      <Route
        path="transparency/manifesto"
        element={
          <CompanyArticlePage
            slug="manifesto"
            canonicalPath="/transparency/manifesto"
            cta={{
              title: 'Read the founding charter.',
              label: 'Open the charter',
              href: '/transparency/charter',
            }}
          />
        }
      />
      <Route
        path="transparency/influence"
        element={
          <CompanyArticlePage
            slug="influence"
            canonicalPath="/transparency/influence"
            cta={{
              title: 'Read the founding commitments.',
              label: 'Open the charter',
              href: '/transparency/charter/',
            }}
          />
        }
      />
      <Route
        path="transparency/charter"
        element={
          <CompanyArticlePage
            slug="charter"
            canonicalPath="/transparency/charter"
            cta={{ title: 'Help build it.', label: 'See open roles', href: '/company/careers' }}
          />
        }
      />
      <Route
        path="transparency/approach"
        element={
          <CompanyArticlePage
            slug="transparency"
            canonicalPath="/transparency/approach"
            cta={{
              title: 'See where the money goes.',
              label: 'How our business works',
              href: '/transparency/business',
            }}
          />
        }
      />
      <Route
        path="transparency/business"
        element={
          <CompanyArticlePage
            slug="business"
            canonicalPath="/transparency/business"
            cta={{
              title: 'See the full picture.',
              label: 'Open the Transparency Center',
              href: '/transparency/',
            }}
          />
        }
      />
      <Route path="company/careers" element={<CareersPage />} />
      <Route path="company/careers/:id" element={<CareerDetailPage />} />
      <Route path="one" element={<OnePage />} />
      <Route path="pricing" element={<PricingPage />} />
      <Route path="store" element={<StorePage />} />
      <Route path="store/p/:id" element={<StoreProductPage />} />
      <Route
        path="newsroom"
        element={
          <Suspense fallback={<NewsroomRouteFallback />}>
            <NewsroomPage />
          </Suspense>
        }
      />
      <Route
        path="newsroom/:slug"
        element={
          <Suspense fallback={<NewsroomRouteFallback />}>
            <NewsroomPostPage />
          </Suspense>
        }
      />
      {/* Admin-only preview of a post in any status (`src/lib/newsroomPreview.ts`). */}
      <Route
        path="newsroom/preview/:slug"
        element={
          <Suspense fallback={<NewsroomRouteFallback />}>
            <NewsroomPostPreviewPage />
          </Suspense>
        }
      />
      <Route path="academy" element={<AcademyPage />} />
      <Route path="academy/:slug" element={<CourseDetailPage />} />
      <Route path="academy/:slug/:lesson" element={<LessonPage />} />
      <Route path="help" element={<HelpPage />} />
      <Route path="help/*" element={<HelpArticlePage />} />
      <Route path="changelog" element={<ChangelogPage />} />
      <Route path="developers" element={<DevelopersPage />} />
      <Route path="developers/docs" element={<DocsIntroPage />} />
      <Route path="developers/docs/bloom/_demo" element={<BloomDemoIsolationPage />} />
      <Route path="developers/docs/bloom/_demo/:name" element={<BloomDemoIsolationPage />} />
      <Route path="developers/docs/api" element={<DocsPage />} />
      <Route path="developers/docs/api/:version" element={<DocsPage />} />
      {/*
        Interactive Bloom playground.

        Mounted before the generic docs catch-alls so its `playground`
        slug resolves to the interactive page instead of routing through
        DocsPage (which would return a 404 since there's no MDX file
        with that slug in the typedoc output).
      */}
      <Route
        path="developers/docs/bloom/playground"
        element={<Navigate to="/developers/docs/bloom/components/" replace />}
      />
      <Route
        path="developers/docs/bloom/:version/playground"
        element={<Navigate to="/developers/docs/bloom/components/" replace />}
      />
      <Route path="developers/docs/bloom/color-system" element={<BloomColorSystemPage />} />
      <Route
        path="developers/docs/bloom/:version/color-system"
        element={<Navigate to="/developers/docs/bloom/color-system" replace />}
      />
      {/*
        The Bloom component index, and one page per export subpath — both
        generated from the installed package's own types.

        The page is a splat because three subpaths carry a slash
        (`tabs/expo-router`), and both sit under the static `components`
        segment because react-router ranks by specificity: a `bloom/:subpath`
        or `bloom/*` route would outrank `:package/:version` below and swallow
        `/developers/docs/bloom/0.72.1`. The exact index route wins over the
        splat for the same reason, whatever order they are written in.
      */}
      <Route path="developers/docs/bloom/components" element={<BloomComponentsHub />} />
      <Route path="developers/docs/bloom/components/*" element={<BloomComponentPage />} />
      {/*
        Docs routing.

        Versioned packages (SDKs, libraries, REST APIs) use the explicit
        `:version` segment. Non-versioned end-user apps (Accounts, Inbox,
        Console, Mention, Allo, ...) skip the version segment entirely —
        the deepest catch-all `:package/*` below handles their slugs.

        `DocsPage` resolves the route by reading the package's
        `docs.config.json`: if `versioned: true`, the URL must include a
        version (otherwise it redirects to `latestVersion`); if missing,
        the catch-all matches and renders directly without redirect.
      */}
      <Route path="developers/docs/:package" element={<DocsPage />} />
      <Route path="developers/docs/:package/:version" element={<DocsPage />} />
      <Route path="developers/docs/:package/:version/*" element={<DocsPage />} />
      <Route path="developers/docs/:package/*" element={<DocsPage />} />
      <Route path="company/news" element={<BlogPage />} />
      <Route path="brand" element={<BrandPage />} />
      <Route path="press" element={<PressPage />} />
      <Route path="inbox" element={<InboxPage />} />
      <Route path="ai" element={<AIPage />} />
      <Route path="ai/inference" element={<AIInferencePage />} />
      <Route path="ai/models" element={<AIModelsPage />} />
      {/*
        A catalogue id is `publisher/model`, and the model half can carry a
        second slash, an `@` or a version string. Two segments plus the encoding
        in `src/lib/ai/modelId.ts` keeps one id in one route param — a splat
        would swallow `/ai/models` itself.
      */}
      <Route path="ai/models/:publisher/:model" element={<AIModelDetailPage />} />
      <Route path="ai/pricing" element={<AIPricingPage />} />
      <Route path="ai/enterprise" element={<AIEnterprisePage />} />
      <Route path="ai/trust" element={<AITrustPage />} />
      <Route path="enterprise" element={<EnterprisePage />} />
      <Route path="contact/sales" element={<ContactSalesPage />} />
      {/* `/contact` on its own is what people type; sales is the one desk it has. */}
      <Route path="contact" element={<Navigate to="/contact/sales" replace />} />
      <Route path="dashboard" element={<DashboardPage />} />
      <Route
        path="initiative"
        element={
          <ErrorBoundary>
            <InitiativePage />
          </ErrorBoundary>
        }
      />
      <Route path="os" element={<OxyOSPage />} />
      <Route path="os/downloads" element={<OxyOSDownloadsPage />} />
      <Route path="tnp" element={<TNPPage />} />
      <Route path="tnp/install" element={<TNPInstallPage />} />
      <Route path="homiio" element={<HomiioPage />} />
      <Route path="mention" element={<MentionPage />} />
      <Route path="peable" element={<PeablePage />} />
      <Route path="peable/payments" element={<PeablePaymentsPage />} />
      <Route path="payments" element={<PeablePaymentsPage />} />
      {/* Peable previously lived at /pay, which remains linked externally,
          so the legacy URL redirects rather than returning a 404. */}
      <Route path="pay" element={<Navigate to="/peable" replace />} />
      <Route path="commons" element={<CommonsPage />} />
      <Route path="bloom" element={<BloomPage />} />
      <Route path="apps" element={<AppsPage />} />
      {/* An app whose detail page became its product page. The edge redirects
          the URL; this is the same hop for a navigation inside the app. */}
      {Object.entries(CONSOLIDATED_APP_PATHS).map(([id, to]) => (
        <Route key={id} path={`apps/${id}`} element={<Navigate to={to} replace />} />
      ))}
      <Route path="apps/:name" element={<AppDetailPage />} />
      <Route path="faqs" element={<FaqsPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route path="transparency" element={<TransparencyPage />} />
      <Route path="transparency/account-deletion" element={<AccountDeletionPage />} />
      <Route path="transparency/child-safety" element={<ChildSafetyPage />} />
      <Route path="transparency/legal" element={<TransparencyPage legal />} />
      {/* Content-gated: each page is a 404 until a statement is published
          (`src/content/statements/`, `docs/statements.md`). */}
      <Route path="transparency/statements" element={<StatementsPage />} />
      <Route path="transparency/statements/:slug" element={<StatementPage />} />
      {TRANSPARENCY_REDIRECTS.map(([from, to]) => (
        <Route key={from} path={from.slice(1)} element={<TransparencyRedirect to={to} />} />
      ))}
      {/* Public, no-auth URL required by the Play Console Data safety form. */}
      {/* A form, not a CMS document; declared before `:section` for readability
          (react-router ranks the static segment first either way). */}
      <Route path="transparency/legal/report-content" element={<ReportContentPage />} />
      <Route path="transparency/legal/counter-notice" element={<CounterNoticePage />} />
      <Route path="transparency/legal/:section" element={<LegalPage />} />
      <Route path="u/:username" element={<UserProfilePage />} />
      <Route path="u/:username/followers" element={<UserFollowersPage />} />
      <Route path="u/:username/following" element={<UserFollowersPage />} />
      <Route path="astro" element={<AstroPage />} />
      <Route path="mercaria" element={<MercariaPage />} />
      <Route path="features" element={<FeatureBoardPage />} />
      <Route path="features/:owner/:repo/:number" element={<FeatureRequestPage />} />
      <Route path="sustain" element={<SustainPage />} />
      <Route path="horizon" element={<HorizonPage />} />
    </>
  );
}

interface AppContentProps {
  /** Set by the build's render, which needs Bloom's component CSS in the HTML. */
  ssrStyles?: 'inline';
}

function AppProviders({ ssrStyles }: AppContentProps) {
  const location = useLocation();
  const [mode, setThemeMode] = useState<ThemeMode>(getSavedMode);
  // `getSavedPreset()` is host-aware — on the FairCoin apex it always returns
  // `'faircoin'`, ignoring the localStorage value. So Bloom's faircoin preset
  // is what gets written to `:root` for the entire document. On oxy.so the
  // saved preset wins for the whole site, including `/faircoin/*` — those
  // routes intentionally render as Oxy subpages with Oxy chrome and Oxy
  // theme, only the page body shows FairCoin content. The full FairCoin
  // brand (green Bloom theme + dedicated nav/footer) only takes over on
  // fairco.in itself.
  const [preset, setThemePreset] = useState<AppColorName>(getSavedPreset);
  const handleModeChange = useCallback((next: BloomThemeMode) => {
    if (next !== 'light' && next !== 'dark') return;
    saveModePreference(next);
    setThemeMode(next);
  }, []);
  const handlePresetChange = useCallback((next: AppColorName) => {
    saveColorPresetPreference(next);
    setThemePreset(next);
  }, []);

  // The isolated demo route is the one route that can request a mode different
  // from the saved site preference. Keep that override on the ONE app-wide
  // provider: its layout effect owns the document class/tokens, and changing
  // routes automatically restores the persisted mode held in state. The demo
  // page itself must never mount a second provider or mutate <html> during
  // render.
  const isDemoIsolationRoute = location.pathname.includes('/developers/docs/bloom/_demo/');
  const requestedMode =
    new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
  const renderedMode = isDemoIsolationRoute ? requestedMode : mode;

  // Account overlays inherit the same theme as the page.
  return (
    <QueryClientProvider client={queryClient}>
      <BloomProvider
        ssrStyles={ssrStyles}
        locale={resolveInitialLocale(location.pathname)}
        mode={renderedMode}
        colorPreset={preset}
        onModeChange={handleModeChange}
        onColorPresetChange={handlePresetChange}
      >
        {/* The one control size for the whole site. A component does not pick
            its own; change it here and every Bloom control moves together. */}
        <BloomScope size="md">
          <OxyProvider baseURL={OXY_API} clientId={OXY_CLIENT_ID}>
            <AppSetup>
              <ScrollToTop />
              <Suspense
                fallback={
                  <div
                    data-route-loading
                    className={`min-h-screen ${marketingCanvasClass(location.pathname, isFairCoinHost())}`}
                  />
                }
              >
                <SiteFirstPaintHandoff />
                <Routes>
                  {/* Guarded: /admin/* is a top-level route with no shared
                          layout, so an unhandled render error here would blank the
                          whole document instead of a section of a page. */}
                  <Route
                    path="/admin/*"
                    element={
                      <ErrorBoundary>
                        <AdminPage />
                      </ErrorBoundary>
                    }
                  />
                  <Route path="/" element={<LocaleLayout />}>
                    {PublicRoutes()}
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                  {/*
                        The same route table mounted again under each locale, so
                        `/es/pricing` resolves without maintaining a parallel list.

                        One STATIC branch per locale, not a single `:locale` param.
                        A dynamic segment outranks a splat in React Router, so
                        `/:locale/settings` beat `/admin/*` and `/admin/settings`
                        matched the locale branch with `locale = "admin"` — which
                        is not a locale, so it rendered "Page not found". It hit
                        exactly the admin sub-routes whose name is also a public
                        route (settings, pricing, products, newsroom, help), and
                        `/admin` redirects to `settings` on entry, so the whole
                        admin area was unreachable. Static segments cannot collide
                        with `/admin/*` this way, and they make the locale valid by
                        construction — an unknown prefix like `/xx/pricing` now
                        falls through to the catch-all above.
                      */}
                  {LOCALE_PREFIXES.map((code) => (
                    <Route key={code} path={code} element={<LocaleLayout />}>
                      {PublicRoutes()}
                      <Route path="*" element={<NotFoundPage />} />
                    </Route>
                  ))}
                  <Route path={DEFAULT_LOCALE} element={<LocaleLayout />}>
                    {RETIRED_PRODUCT_LEGAL_PATHS.map((path) => (
                      <Route key={path} path={path.slice(1)} element={<NotFoundPage />} />
                    ))}
                  </Route>
                  <Route path={`${DEFAULT_LOCALE}/*`} element={<CollapseDefaultLocalePrefix />} />
                </Routes>
              </Suspense>
            </AppSetup>
          </OxyProvider>
        </BloomScope>
      </BloomProvider>
    </QueryClientProvider>
  );
}

/**
 * Everything below the router. The build renders this same tree under a
 * `StaticRouter` (`src/entry-pages.tsx`), so a page's HTML and the page a
 * reader mounts cannot describe different things.
 */
export function AppContent(props: AppContentProps) {
  return (
    <MotionConfig reducedMotion="user">
      <AppProviders {...props} />
    </MotionConfig>
  );
}

export default function App() {
  // BrowserRouter sits outside the providers so the single Bloom authority can
  // resolve route-scoped rendering modes before it paints its descendants.
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
