import { useCallback, useSyncExternalStore } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { apiFetch, errorStatus } from './client';
import { useCurrentLocale } from '../lib/i18n';
import { HELP_ARTICLE_SLUG, helpArticleQueryKey, type HelpCmsArticle } from '../lib/helpCms';
import {
  subscribeFairCoinStats,
  getFairCoinStatsSnapshot,
  getFairCoinStatsServerSnapshot,
  type FairCoinStats,
} from './faircoinStore';
import {
  subscribePlatformStats,
  getPlatformStatsSnapshot,
  getPlatformStatsServerSnapshot,
  type PlatformStats,
} from './platformStatsStore';
import {
  subscribePlatformActivity,
  getPlatformActivitySnapshot,
  getPlatformActivityServerSnapshot,
  type PlatformActivityEvent,
} from './platformActivityStore';

import type { Testimonial } from '../data/content';
import type { BillingPlan, PricingPlan } from '../data/pricing';
import { OXY_API } from '../lib/oxyApi';
import { isRetiredAssistantProduct } from '../lib/retired-routes';
import type { NewsroomPost, NewsroomPostSummary } from '../data/newsroom';
import type { CareerJob } from '../lib/careers';
import {
  fetchNewsroomPost,
  type NewsroomListParams,
  newsroomPostQueryKey,
  newsroomPreviewQueryKey,
  fetchNewsroomPostPreview,
  newsroomPostsQueryKey,
  newsroomRequestSignal,
  prefetchNewsroomPost,
  shouldRetryNewsroomRequest,
} from './newsroomQuery';
import { preloadNewsroomPostRoute } from '../lib/route-preload';
import { resolveResponsiveImage } from '../lib/responsiveImage';

/**
 * Resolve a populated Media field to a URL string.
 * Handles: null → '', string → string, { url } object → url, { thumbnails } → best thumbnail.
 */
function resolveMediaUrl(field: unknown, preferThumbnail?: 'sm' | 'md' | 'lg'): string {
  if (!field) return '';
  if (typeof field === 'string') return field;
  if (typeof field === 'object' && field !== null) {
    const media = field as { url?: string; thumbnails?: { sm?: string; md?: string; lg?: string } };
    const thumbnail = preferThumbnail ? media.thumbnails?.[preferThumbnail] : undefined;
    if (thumbnail) return thumbnail;
    return media.url || '';
  }
  return '';
}

/** Resolve all media fields on a newsroom post to URL strings */
function normalizePostMedia<T extends NewsroomPostSummary>(post: T): T {
  const cover = resolveResponsiveImage(post.coverImage);
  return {
    ...post,
    coverImage: cover.src,
    coverImageSrcSet: cover.srcSet ?? post.coverImageSrcSet,
    ...('products' in post ? { products: post.products ?? [] } : {}),
    ...('ogImage' in post ? { ogImage: resolveMediaUrl(post.ogImage) } : {}),
  } as T;
}

/** Resolve media field on a changelog entry */
function normalizeEntryMedia<T extends { media?: unknown }>(entry: T): T {
  return { ...entry, media: resolveMediaUrl(entry.media, 'lg') } as T;
}

// ── Pages ──
export interface PageSection {
  type: string;
  heading?: string;
  subheading?: string;
  content?: string;
  /**
   * Free-form item list persisted as Mixed on the server. `key`/`value` remain
   * as typed string fields for backward compatibility with sections that use
   * the simple key/value form (e.g. Newsroom UI strings). Newer sections can
   * store richer objects by writing additional fields — consumers read those
   * extra fields via the index signature and narrow them with type guards.
   */
  items?: Array<{ key: string; value: string; [extra: string]: unknown }>;
  order: number;
}

export interface PageData {
  _id: string;
  slug: string;
  title: string;
  description: string;
  sections: PageSection[];
  promptPhrases: string[];
}

export function usePage(slug: string) {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['page', slug, locale],
    queryFn: () => apiFetch<PageData>(`/pages/${slug}`, { locale }),
    retry: false,
  });
}

export function useUpdatePage(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<PageData>) =>
      apiFetch(`/pages/${slug}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['page', slug] }),
  });
}

// ── Hero ──

/** Populated Media ref from the server, or a plain URL string, or null. */
export type HeroMediaRef =
  | string
  | null
  | {
      _id?: string;
      url?: string;
      thumbnails?: { sm?: string; md?: string; lg?: string };
    };

export interface HeroContent {
  _id?: string;
  title: string;
  backgroundVideoWebm: HeroMediaRef;
  backgroundVideoMp4: HeroMediaRef;
  backgroundPoster: HeroMediaRef;
}

export function useHero() {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['hero', locale],
    queryFn: () => apiFetch<HeroContent>('/hero', { locale }),
    staleTime: 60_000,
    retry: 1,
    placeholderData: keepPreviousData,
  });
}

// ── Categories ──
export type CategoryScope = 'apps' | 'nav' | 'generic';

export interface CategoryRecord {
  _id?: string;
  slug: string;
  label: string;
  description?: string;
  scope: CategoryScope;
  order: number;
}

export function useCategories(scope?: CategoryScope) {
  const locale = useCurrentLocale();
  const qs = scope ? `?scope=${scope}` : '';
  return useQuery<CategoryRecord[]>({
    queryKey: ['categories', scope ?? 'all', locale],
    queryFn: () => apiFetch<CategoryRecord[]>(`/categories${qs}`, { locale }),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

// ── Products ──
export type ProductLifecycle = 'live' | 'in-development';

export interface ProductLogoRef {
  _id?: string;
  url?: string;
  thumbnails?: { sm?: string; md?: string; lg?: string };
}

export interface ProductCategoryRef {
  _id?: string;
  slug?: string;
  label?: string;
  order?: number;
}

export interface ProductRecord {
  _id?: string;
  productId: string;
  name: string;
  tagline: string;
  description: string;
  href: string;
  landingUrl?: string;
  healthUrl?: string;
  external: boolean;
  cta: string;
  brand: string;
  brandForeground?: string;
  mark: string;
  logo?: string | ProductLogoRef | null;
  category?: string | ProductCategoryRef | null;
  section: string;
  lifecycle: ProductLifecycle;
  showOnProducts: boolean;
  showOnStatus: boolean;
  showInNav: boolean;
  navOpensApp: boolean;
  order: number;
  /**
   * From the Oxy app store (`oxy.store`), joined on by the server. `name` and
   * `tagline` above already carry the store's copy when `appListed` is true.
   */
  appListed?: boolean;
  /** The store's icon URL for the app, or null: render a neutral placeholder. */
  appIconUrl?: string | null;
}

export function resolveProductCategoryId(product: Pick<ProductRecord, 'category'>): string {
  const cat = product.category;
  if (!cat) return '';
  if (typeof cat === 'string') return cat;
  return cat._id ?? '';
}

export interface UseProductsOptions {
  surface?: 'products' | 'status' | 'nav';
  lifecycle?: ProductLifecycle;
  section?: string;
  enabled?: boolean;
  /** `cms`: the rows as stored, without the app store's name and icon. Admin editing only. */
  source?: 'cms';
}

export function useProducts(options: UseProductsOptions = {}) {
  const locale = useCurrentLocale();
  const qs = new URLSearchParams();
  if (options.surface) qs.set('surface', options.surface);
  if (options.lifecycle) qs.set('lifecycle', options.lifecycle);
  if (options.section) qs.set('section', options.section);
  if (options.source) qs.set('source', options.source);
  const query = qs.toString();
  return useQuery<ProductRecord[]>({
    queryKey: [
      'products',
      options.surface ?? 'all',
      options.lifecycle ?? 'any',
      options.section ?? 'any',
      options.source ?? 'joined',
      locale,
    ],
    queryFn: async () => {
      const products = await apiFetch<ProductRecord[]>(`/products${query ? `?${query}` : ''}`, {
        locale,
      });
      // A listing never shows a retired assistant, even before the API hides its row.
      return options.surface
        ? products.filter((product) => !isRetiredAssistantProduct(product.productId))
        : products;
    },
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** One product by its `productId`, for the app detail page. */
export function useProduct(productId: string) {
  const locale = useCurrentLocale();
  return useQuery<ProductRecord>({
    queryKey: ['product', productId, locale],
    queryFn: () =>
      apiFetch<ProductRecord>(`/products/${encodeURIComponent(productId)}`, { locale }),
    enabled: productId.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** The app's icon from the Oxy app store, or '' when the store has none. */
export function resolveProductLogoUrl(product: Pick<ProductRecord, 'appIconUrl'>): string {
  return product.appIconUrl || '';
}

/**
 * The store icon for one app, by its `productId`. '' while loading or when the
 * store has no icon for it; callers draw their own neutral placeholder then.
 */
export function useAppIconUrl(productId: string): string {
  const { data } = useProducts({ enabled: productId.length > 0 });
  const product = data?.find((p) => p.productId === productId);
  return product ? resolveProductLogoUrl(product) : '';
}

// ── Service status ──
export type ServiceStatusValue = 'operational' | 'degraded' | 'down' | 'unknown';

export interface ServiceStatusEntry {
  id: string;
  name: string;
  description: string;
  section: string;
  url: string;
  landingUrl: string | null;
  brand: string;
  brandForeground?: string;
  mark: string;
  logoUrl: string | null;
  status: ServiceStatusValue;
  latencyMs: number | null;
  httpStatus: number | null;
  lastChecked: string;
}

export interface ServiceStatusPayload {
  generatedAt: string;
  overall: ServiceStatusValue;
  services: ServiceStatusEntry[];
}

export function useServiceStatus() {
  const locale = useCurrentLocale();
  return useQuery<ServiceStatusPayload>({
    queryKey: ['status', locale],
    queryFn: () => apiFetch<ServiceStatusPayload>('/status', { locale }),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}

// ── Status history: daily uptime + incidents ──
export type UptimeDayStatus = 'operational' | 'degraded' | 'down' | 'no-data';

export interface UptimeDay {
  date: string;
  status: UptimeDayStatus;
  uptimePct: number | null;
}

export interface ServiceUptime {
  productId: string;
  name: string;
  days: UptimeDay[];
}

export interface ServiceUptimePayload {
  days: number;
  services: ServiceUptime[];
}

export function useServiceUptime(days = 90) {
  return useQuery<ServiceUptimePayload>({
    queryKey: ['status-uptime', days],
    queryFn: () => apiFetch<ServiceUptimePayload>(`/status/uptime?days=${days}`),
    staleTime: 5 * 60_000,
  });
}

export type IncidentSeverity = 'minor' | 'major' | 'critical';
export type IncidentUpdateStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved';

export interface IncidentUpdateRecord {
  _id: string;
  status: IncidentUpdateStatus;
  body: string;
  createdAt: string;
}

export interface IncidentHistoryEntry {
  _id: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentUpdateStatus;
  products: string[];
  startedAt: string;
  resolvedAt: string | null;
  affectedServices: { _id: string; productId: string; name: string }[];
  updates: IncidentUpdateRecord[];
}

export interface IncidentHistoryPayload {
  page: number;
  pages: number;
  year: number;
  month: number;
  label: string;
  incidents: IncidentHistoryEntry[];
}

export function useIncidentHistory(page = 1) {
  return useQuery<IncidentHistoryPayload>({
    queryKey: ['status-incidents', page],
    queryFn: () => apiFetch<IncidentHistoryPayload>(`/status/incidents?page=${page}`),
    staleTime: 5 * 60_000,
  });
}

export function useIncidentsAdmin(page = 1) {
  return useIncidentHistory(page);
}

export function useUpdateHero() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      data: Partial<{
        title: string;
        backgroundVideoWebm: string | null;
        backgroundVideoMp4: string | null;
        backgroundPoster: string | null;
      }>,
    ) => apiFetch<HeroContent>('/hero', { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hero'] }),
  });
}

// ── Newsroom ──
export function useNewsroomPosts<TPost extends NewsroomPostSummary = NewsroomPostSummary>(
  params?: NewsroomListParams,
  options?: { enabled?: boolean },
) {
  const locale = useCurrentLocale();
  const searchParams = new URLSearchParams();
  if (params?.category) searchParams.set('category', params.category);
  if (params?.tag) searchParams.set('tag', params.tag);
  if (params?.featured) searchParams.set('featured', 'true');
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.author) searchParams.set('author', params.author);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.status) searchParams.set('status', params.status);
  const qs = searchParams.toString();

  return useQuery({
    queryKey: newsroomPostsQueryKey(params, locale),
    queryFn: ({ signal }) =>
      apiFetch<{ posts: TPost[]; total: number; page: number; pages: number }>(
        `/newsroom${qs ? `?${qs}` : ''}`,
        { locale, signal: newsroomRequestSignal(signal) },
      ),
    select: (data) => ({ ...data, posts: data.posts.map(normalizePostMedia) }),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    retry: shouldRetryNewsroomRequest,
  });
}

export function useNewsroomPost(slug: string) {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: newsroomPostQueryKey(slug, locale),
    queryFn: async ({ signal }) => {
      if (import.meta.env.DEV && slug === 'article-components-showcase-preview') {
        const { articleComponentsShowcasePost } = await import(
          '../content/newsroom-previews/article-components-showcase'
        );
        return articleComponentsShowcasePost;
      }
      return fetchNewsroomPost(slug, locale, signal);
    },
    select: normalizePostMedia,
    enabled: !!slug,
    staleTime: 5 * 60_000,
    retry: shouldRetryNewsroomRequest,
  });
}

/**
 * A post in any status, for the admin-only preview page.
 *
 * `enabled` is the caller's proof that the server has confirmed the visitor is a
 * site admin (`useAdminAccess`); nothing is requested before it, so a visitor
 * who is not one never sends the request at all. The entry is dropped the moment
 * nothing observes it (`gcTime: 0`) and is never served as fresh (`staleTime:
 * 0`), so an unpublished post cannot linger in memory for whoever uses this tab
 * next, and the editor always previews what is saved now.
 */
export function useNewsroomPostPreview(slug: string, enabled: boolean) {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: newsroomPreviewQueryKey(slug, locale),
    queryFn: ({ signal }) => fetchNewsroomPostPreview(slug, locale, signal),
    select: normalizePostMedia,
    enabled: enabled && !!slug,
    staleTime: 0,
    gcTime: 0,
    retry: shouldRetryNewsroomRequest,
  });
}

/** Preload both the route code and full post when a card shows click intent. */
export function usePrefetchNewsroomPost(slug: string) {
  const locale = useCurrentLocale();
  const client = useQueryClient();

  return useCallback(async () => {
    await Promise.allSettled([
      preloadNewsroomPostRoute(),
      prefetchNewsroomPost(client, slug, locale),
    ]);
  }, [client, locale, slug]);
}

export function useCreateNewsroomPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: NewsroomPost) =>
      apiFetch<NewsroomPost>('/newsroom', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['newsroom'] }),
  });
}

// ── Academy: Courses ──
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type CourseStatus = 'draft' | 'published';

export interface CourseCoverRef {
  _id?: string;
  url?: string;
  thumbnails?: { sm?: string; md?: string; lg?: string };
}

export interface CourseCategoryRef {
  _id?: string;
  slug?: string;
  label?: string;
  description?: string;
  order?: number;
}

export interface CourseLesson {
  title: string;
  slug: string;
  content: string;
  order: number;
  videoUrl?: string;
  durationMinutes?: number;
}

export interface CourseRecord {
  _id?: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  coverImage?: string | CourseCoverRef | null;
  category?: string | CourseCategoryRef | null;
  level: CourseLevel;
  durationMinutes?: number;
  lessons: CourseLesson[];
  tags: string[];
  featured: boolean;
  status: CourseStatus;
  publishedAt: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

interface CoursesListResponse {
  courses: CourseRecord[];
  total: number;
  page: number;
  pages: number;
}

function normalizeCourse(course: CourseRecord): CourseRecord {
  return {
    ...course,
    coverImage: resolveMediaUrl(course.coverImage, 'lg'),
  };
}

export interface UseCoursesOptions {
  category?: string;
  tag?: string;
  featured?: boolean;
  status?: CourseStatus;
  level?: CourseLevel;
  limit?: number;
  page?: number;
}

export function useCourses(options: UseCoursesOptions = {}) {
  const locale = useCurrentLocale();
  const qs = new URLSearchParams();
  if (options.category) qs.set('category', options.category);
  if (options.tag) qs.set('tag', options.tag);
  if (options.featured) qs.set('featured', 'true');
  if (options.status) qs.set('status', options.status);
  if (options.level) qs.set('level', options.level);
  if (options.limit) qs.set('limit', String(options.limit));
  if (options.page) qs.set('page', String(options.page));
  const query = qs.toString();
  return useQuery({
    queryKey: ['courses', options, locale],
    queryFn: () => apiFetch<CoursesListResponse>(`/courses${query ? `?${query}` : ''}`, { locale }),
    select: (data) => ({ ...data, courses: data.courses.map(normalizeCourse) }),
    placeholderData: keepPreviousData,
  });
}

export function resolveCourseCategoryId(course: Pick<CourseRecord, 'category'>): string {
  const cat = course.category;
  if (!cat) return '';
  if (typeof cat === 'string') return cat;
  return cat._id ?? '';
}

// ── Academy: Resources ──
export type ResourceType = 'guide' | 'paper' | 'video' | 'tool' | 'template' | 'link';
export type ResourceStatus = 'draft' | 'published';

export interface ResourceRecord {
  _id?: string;
  slug: string;
  title: string;
  summary: string;
  type: ResourceType;
  coverImage?: string | CourseCoverRef | null;
  category?: string | CourseCategoryRef | null;
  href: string;
  external: boolean;
  tags: string[];
  featured: boolean;
  status: ResourceStatus;
  publishedAt: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

interface ResourcesListResponse {
  resources: ResourceRecord[];
  total: number;
  page: number;
  pages: number;
}

function normalizeResource(resource: ResourceRecord): ResourceRecord {
  return {
    ...resource,
    coverImage: resolveMediaUrl(resource.coverImage, 'lg'),
  };
}

export interface UseResourcesOptions {
  category?: string;
  tag?: string;
  type?: ResourceType;
  featured?: boolean;
  status?: ResourceStatus;
  limit?: number;
  page?: number;
}

export function useResources(options: UseResourcesOptions = {}) {
  const locale = useCurrentLocale();
  const qs = new URLSearchParams();
  if (options.category) qs.set('category', options.category);
  if (options.tag) qs.set('tag', options.tag);
  if (options.type) qs.set('type', options.type);
  if (options.featured) qs.set('featured', 'true');
  if (options.status) qs.set('status', options.status);
  if (options.limit) qs.set('limit', String(options.limit));
  if (options.page) qs.set('page', String(options.page));
  const query = qs.toString();
  return useQuery({
    queryKey: ['resources', options, locale],
    queryFn: () =>
      apiFetch<ResourcesListResponse>(`/resources${query ? `?${query}` : ''}`, { locale }),
    select: (data) => ({ ...data, resources: data.resources.map(normalizeResource) }),
    placeholderData: keepPreviousData,
  });
}

export function resolveResourceCategoryId(resource: Pick<ResourceRecord, 'category'>): string {
  const cat = resource.category;
  if (!cat) return '';
  if (typeof cat === 'string') return cat;
  return cat._id ?? '';
}

// ── Help Center: Articles ──
export type HelpArticleStatus = 'draft' | 'published';

export interface HelpArticleRecord {
  _id?: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category?: string | CourseCategoryRef | null;
  icon?: string;
  coverImage?: string | CourseCoverRef | null;
  tags: string[];
  featured: boolean;
  status: HelpArticleStatus;
  publishedAt: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
  /** The locales the article really is translated into (a title and a body). */
  translatedLocales?: string[];
}

interface HelpArticlesListResponse {
  articles: HelpArticleRecord[];
  total: number;
  page: number;
  pages: number;
}

function normalizeHelpArticle(article: HelpArticleRecord): HelpArticleRecord {
  return {
    ...article,
    coverImage: resolveMediaUrl(article.coverImage, 'lg'),
  };
}

export interface UseHelpArticlesOptions {
  category?: string;
  tag?: string;
  featured?: boolean;
  status?: HelpArticleStatus;
  limit?: number;
  page?: number;
}

export function useHelpArticles(options: UseHelpArticlesOptions = {}) {
  const locale = useCurrentLocale();
  const qs = new URLSearchParams();
  if (options.category) qs.set('category', options.category);
  if (options.tag) qs.set('tag', options.tag);
  if (options.featured) qs.set('featured', 'true');
  if (options.status) qs.set('status', options.status);
  if (options.limit) qs.set('limit', String(options.limit));
  if (options.page) qs.set('page', String(options.page));
  const query = qs.toString();
  return useQuery({
    queryKey: ['help-articles', options, locale],
    queryFn: () =>
      apiFetch<HelpArticlesListResponse>(`/help${query ? `?${query}` : ''}`, { locale }),
    select: (data) => ({ ...data, articles: data.articles.map(normalizeHelpArticle) }),
    placeholderData: keepPreviousData,
  });
}

/**
 * One published help article from the CMS, in the visitor's language. A draft
 * or an unknown slug is a 404 (`errorStatus`), never an empty article.
 */
export function useHelpCmsArticle(slug: string) {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: helpArticleQueryKey(slug, locale),
    queryFn: ({ signal }) =>
      apiFetch<HelpCmsArticle>(`/help/${encodeURIComponent(slug)}`, { locale, signal }),
    enabled: !!slug && HELP_ARTICLE_SLUG.test(slug),
    staleTime: 60_000,
    retry: (count, error) => errorStatus(error) !== 404 && count < 2,
  });
}

/** The published CMS articles as cards (no bodies), for the help centre's lists and search. */
export function useHelpCmsCards() {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['help-cards', locale],
    queryFn: ({ signal }) =>
      apiFetch<HelpArticlesListResponse>('/help?brief=true&limit=100', { locale, signal }),
    select: (data) => data.articles as HelpCmsArticle[],
    staleTime: 5 * 60_000,
  });
}

export function resolveHelpArticleCategoryId(article: Pick<HelpArticleRecord, 'category'>): string {
  const cat = article.category;
  if (!cat) return '';
  if (typeof cat === 'string') return cat;
  return cat._id ?? '';
}

// ── Pricing ──
export function usePricing() {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['pricing', locale],
    queryFn: () => apiFetch<PricingPlan[]>('/pricing', { locale }),
    staleTime: 2 * 60_000,
    placeholderData: keepPreviousData,
  });
}

/**
 * The subscription plans Oxy actually sells, from the platform's billing API.
 * Public: the account console lists the same endpoint before sign-in.
 */
export function useBillingPlans() {
  return useQuery({
    queryKey: ['billingPlans'],
    queryFn: async () => {
      const res = await fetch(`${OXY_API}/billing/plans`);
      if (!res.ok) throw new Error(`billing/plans ${res.status}`);
      const body = (await res.json()) as { plans?: BillingPlan[] };
      return body.plans ?? [];
    },
    staleTime: 10 * 60_000,
  });
}

// ── Testimonials ──
export function useTestimonials() {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['testimonials', locale],
    queryFn: () => apiFetch<Testimonial[]>('/testimonials', { locale }),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

// ── Changelog ──
export interface ChangelogEntry {
  _id?: string;
  title: string;
  content: string;
  tags: string[];
  date: string;
  items?: string[];
  media?: string;
  tagName?: string;
  repoOwner?: string;
  repoName?: string;
  repoDisplayName?: string;
  htmlUrl?: string;
}

interface ChangelogResponse {
  entries: ChangelogEntry[];
  total: number;
  page: number;
  pages: number;
  repos: Array<{ owner: string; repo: string; displayName: string }>;
}

export function useChangelog(params?: { repo?: string; page?: number; limit?: number }) {
  const locale = useCurrentLocale();
  const searchParams = new URLSearchParams();
  if (params?.repo) searchParams.set('repo', params.repo);
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  const qs = searchParams.toString();

  return useQuery({
    queryKey: ['changelog', params, locale],
    queryFn: () => apiFetch<ChangelogResponse>(`/changelog${qs ? `?${qs}` : ''}`, { locale }),
    select: (data) => ({ ...data, entries: data.entries.map(normalizeEntryMedia) }),
  });
}

// ── Jobs ──
/** Oxy's open roles, read from Clarity Jobs. Not localized: a listing is in the language it was written in. */
export function useJobs() {
  return useQuery({
    queryKey: ['jobs'],
    queryFn: () => apiFetch<CareerJob[]>('/jobs'),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

// ── Locales ──
export interface Locale {
  _id: string;
  code: string;
  name: string;
  nativeName: string;
  isDefault: boolean;
  enabled: boolean;
}

export function useLocales() {
  return useQuery({
    queryKey: ['locales-all'],
    queryFn: () => apiFetch<Locale[]>('/locales/all'),
    retry: 1,
    staleTime: 300_000,
  });
}

// ── Team ──
export function useTeamMembers() {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['team', locale],
    queryFn: () =>
      apiFetch<
        {
          _id: string;
          name: string;
          slug: string;
          role: string;
          department: string;
          bio: string;
          avatar: string;
          socials?: { linkedin?: string; twitter?: string; github?: string; website?: string };
        }[]
      >('/team', { locale }),
    select: (data) => data.map((m) => ({ ...m, avatar: resolveMediaUrl(m.avatar, 'md') })),
    staleTime: 5 * 60_000,
  });
}

// ── Media ──
export interface MediaItem {
  _id: string;
  url: string;
  thumbnails: { sm: string; md: string; lg: string };
  filename: string;
  /** The legacy storage key; null for a file stored only in Oxy Files. */
  key: string | null;
  /** The Oxy file holding the bytes (ADR 0043); null while the item is on the legacy storage. */
  oxyFileId?: string | null;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  alt: string;
  tags: string[];
  folder: string;
  /** The account that uploaded the item. */
  uploadedBy?: string;
  /** Set when Oxy reported the file can no longer be shown; the site then hides the item everywhere. */
  unavailableAt?: string | null;
  /** The Oxy event that hid it: `file.blocked`, `file.trashed`, `file.deleted`… */
  unavailableReason?: string | null;
  createdAt: string;
}

export function useMedia(params?: {
  search?: string;
  type?: string;
  tag?: string;
  folder?: string;
  page?: number;
  limit?: number;
}) {
  const searchParams = new URLSearchParams();
  if (params?.search) searchParams.set('search', params.search);
  if (params?.type) searchParams.set('type', params.type);
  if (params?.tag) searchParams.set('tag', params.tag);
  if (params?.folder) searchParams.set('folder', params.folder);
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  const qs = searchParams.toString();
  return useQuery<{ items: MediaItem[]; total: number; page: number; pages: number }>({
    queryKey: ['media', qs],
    queryFn: () => apiFetch(`/media?${qs}`),
    staleTime: 60_000,
    retry: false,
  });
}

export function useMediaItem(id: string) {
  return useQuery<MediaItem>({
    queryKey: ['media', id],
    queryFn: () => apiFetch(`/media/${id}`),
    enabled: !!id,
    retry: false,
  });
}

export function useJob(id: string) {
  return useQuery({
    queryKey: ['job', id],
    queryFn: () => apiFetch<CareerJob>(`/jobs/${encodeURIComponent(id)}`),
    enabled: !!id,
    // A role that is not open answers 404 every time; only an outage is worth a retry.
    retry: (failures, error) => errorStatus(error) !== 404 && failures < 2,
  });
}

// ── Site Settings ──
export interface SiteSettings {
  _id?: string;
  siteTitle: string;
  siteDescription: string;
  ogImage: string;
  banner: { text: string; href: string; visible: boolean };
}

export function useSiteSettings() {
  const locale = useCurrentLocale();
  return useQuery({
    queryKey: ['settings', locale],
    queryFn: () => apiFetch<SiteSettings>('/settings', { locale }),
    select: (data) => ({ ...data, ogImage: resolveMediaUrl(data.ogImage) }),
    staleTime: 2 * 60_000,
    placeholderData: keepPreviousData,
  });
}

// ── SEO ──
// The SEO table is CMS-managed and host-aware (oxy.so / fairco.in). Types live
// in ../lib/seo (the shared resolver used by the client, prerender, and edge),
// so the admin editor and the runtime resolver stay in lockstep.
import type { SeoBrand, SeoMeta, SeoData } from '../lib/seo';
export type { SeoBrand, SeoMeta, SeoData };

export { useSeo } from './useSeo';

export function useAdminSeo() {
  return useQuery<SeoData>({
    queryKey: ['seo', 'admin'],
    queryFn: () => apiFetch<SeoData>('/seo/all'),
    staleTime: 2 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useUpsertSeo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entry: { brand: SeoBrand; path: string } & Partial<SeoMeta>) =>
      apiFetch('/seo', { method: 'PUT', body: JSON.stringify(entry) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seo'] }),
  });
}

export function useDeleteSeo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ brand, path }: { brand: SeoBrand; path: string }) =>
      apiFetch<{ ok: boolean }>(
        `/seo?brand=${encodeURIComponent(brand)}&path=${encodeURIComponent(path)}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seo'] }),
  });
}

// ── Platform Stats (Dashboard) ──
// Types are owned by ./platformStatsStore and re-exported here so existing
// callers can keep importing from this module alongside the hook.
export type { PlatformStats, PlatformActivityEvent };

export function usePlatformStats() {
  return useSyncExternalStore(
    subscribePlatformStats,
    getPlatformStatsSnapshot,
    getPlatformStatsServerSnapshot,
  );
}

export function usePlatformActivity() {
  return useSyncExternalStore(
    subscribePlatformActivity,
    getPlatformActivitySnapshot,
    getPlatformActivityServerSnapshot,
  );
}

// ── Infrastructure Status ──
export interface InfraStatusNode {
  region: string;
  label?: string;
  coordinates?: [number, number];
  services?: string[];
  status: 'online' | 'degraded' | 'offline' | 'unknown';
  instances?: number;
}

export function useInfraStatus() {
  return useQuery<{ nodes: InfraStatusNode[] }>({
    queryKey: ['infra-status'],
    queryFn: () => apiFetch('/infra-status'),
    refetchInterval: 60_000,
    staleTime: 55_000,
  });
}

// ── Comments ──
export interface CommentData {
  _id: string;
  targetType: string;
  targetId: string;
  parentId: string | null;
  userId: string;
  username: string;
  body: string;
  status: string;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useComments(targetType: string, targetId: string) {
  return useQuery({
    queryKey: ['comments', targetType, targetId],
    queryFn: () =>
      apiFetch<CommentData[]>(
        `/comments?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`,
      ),
    staleTime: 30_000,
    enabled: !!targetId,
  });
}

export function useCreateComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      targetType: string;
      targetId: string;
      body: string;
      parentId?: string;
    }) => apiFetch<CommentData>('/comments', { method: 'POST', body: JSON.stringify(params) }),
    onSuccess: (_data, params) => {
      queryClient.invalidateQueries({ queryKey: ['comments', params.targetType, params.targetId] });
    },
  });
}

export function useEditComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; body: string; targetType: string; targetId: string }) =>
      apiFetch<CommentData>(`/comments/${params.id}`, {
        method: 'PUT',
        body: JSON.stringify({ body: params.body }),
      }),
    onSuccess: (_data, params) => {
      queryClient.invalidateQueries({ queryKey: ['comments', params.targetType, params.targetId] });
    },
  });
}

export function useDeleteComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; targetType: string; targetId: string }) =>
      apiFetch<{ success: boolean }>(`/comments/${params.id}`, { method: 'DELETE' }),
    onSuccess: (_data, params) => {
      queryClient.invalidateQueries({ queryKey: ['comments', params.targetType, params.targetId] });
    },
  });
}

export function useModerateComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; status: string; targetType: string; targetId: string }) =>
      apiFetch<CommentData>(`/comments/${params.id}/moderate`, {
        method: 'PUT',
        body: JSON.stringify({ status: params.status }),
      }),
    onSuccess: (_data, params) => {
      queryClient.invalidateQueries({ queryKey: ['comments', params.targetType, params.targetId] });
    },
  });
}

// ── Likes ──
interface LikeData {
  count: number;
  liked: boolean;
}

export function useLikes(targetType: string, targetId: string) {
  return useQuery({
    queryKey: ['likes', targetType, targetId],
    queryFn: () =>
      apiFetch<LikeData>(
        `/likes?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`,
      ),
    staleTime: 30_000,
    enabled: !!targetId,
  });
}

// ── User Profiles ──
export interface UserProfileData {
  user: {
    _id: string;
    username: string;
    /**
     * `displayName` is OPTIONAL in the SDK (`@oxy.so/core`), and
     * `server/routes/profiles.ts` passes the SDK shape straight through, so a
     * federated actor can arrive without one. Render the normalized handle as
     * the fallback (`getNormalizedUserHandle`) instead of recomposing a name.
     */
    name: { displayName?: string; first?: string; last?: string };
    avatar?: string;
    color?: string;
    createdAt?: string;
  };
  bio: string;
  showActivity: boolean;
  badges: Array<{ badgeId: string; awardedAt: string }>;
  stats: {
    comments: number;
    likes: number;
    votes: number;
    articles: number;
    followers: number;
    following: number;
  } | null;
}

export function useUserById(userId: string) {
  return useQuery({
    queryKey: ['user-by-id', userId],
    queryFn: () =>
      apiFetch<{
        _id: string;
        username: string;
        name: { displayName?: string; first?: string; last?: string };
        avatar?: string;
        color?: string;
      }>(`/profiles/id/${userId}`),
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
}

export function useUserProfile(username: string) {
  return useQuery({
    queryKey: ['profile', username],
    queryFn: () => apiFetch<UserProfileData>(`/profiles/${username}`),
    enabled: !!username,
    staleTime: 5 * 60_000,
  });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { bio?: string; showActivity?: boolean }) =>
      apiFetch('/profiles/me', { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

interface ActivityResponse {
  items: Array<{ type: string; data: unknown; createdAt: string }>;
  total: number;
}

export function useUserActivity(username: string, params?: { page?: number; type?: string }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.type) qs.set('type', params.type);
  const query = qs.toString();
  return useQuery({
    queryKey: ['profile-activity', username, params],
    queryFn: () =>
      apiFetch<ActivityResponse>(`/profiles/${username}/activity${query ? `?${query}` : ''}`),
    enabled: !!username,
    staleTime: 5 * 60_000,
  });
}

export function useToggleLike() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { targetType: string; targetId: string }) =>
      apiFetch<LikeData>('/likes/toggle', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    onMutate: async (params) => {
      const key = ['likes', params.targetType, params.targetId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<LikeData>(key);
      if (previous) {
        queryClient.setQueryData<LikeData>(key, {
          count: previous.liked ? previous.count - 1 : previous.count + 1,
          liked: !previous.liked,
        });
      }
      return { previous, key };
    },
    onError: (_err, _params, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.key, context.previous);
      }
    },
    onSettled: (_data, _err, params) => {
      queryClient.invalidateQueries({ queryKey: ['likes', params.targetType, params.targetId] });
    },
  });
}

// ── Feature Requests (GitHub-backed) ──

/** The app a feature request belongs to: one tracked repo, in either org. */
export interface FeatureAppData {
  key: string;
  owner: string;
  repo: string;
  displayName: string;
}

export interface FeatureRequestData {
  id: number;
  number: number;
  title: string;
  description: string;
  htmlUrl: string;
  state: string;
  status: string;
  /** Priority tier key set from the vote count, or null below the first tier. */
  priority: string | null;
  labels: Array<{ name: string; color: string }>;
  author: string;
  authorAvatar: string;
  githubReactions: number;
  localVotes: number;
  totalVotes: number;
  commentCount: number;
  owner: string;
  repoName: string;
  app: FeatureAppData;
  userVoted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureListResponse {
  items: FeatureRequestData[];
  total: number;
  page: number;
  pages: number;
  /**
   * Per-status totals over the whole filtered board, counted before paging, so
   * the roadmap's group counts stay right when its rows are capped.
   */
  statusCounts: Record<string, number>;
}

export interface FeatureAppOption extends FeatureAppData {
  acceptsProposals: boolean;
}

export interface FeatureAppsResponse {
  apps: FeatureAppOption[];
  priorities: Array<{ key: string; label: string }>;
  /** Proposal length limits, served by the same validation that enforces them. */
  limits: { titleMin: number; titleMax: number; bodyMin: number; bodyMax: number };
}

/** The apps on the board: the filter's options and the proposal form's targets. */
export function useFeatureApps() {
  return useQuery({
    queryKey: ['feature-apps'],
    queryFn: () => apiFetch<FeatureAppsResponse>('/features/apps'),
    staleTime: 5 * 60_000,
  });
}

export interface FeatureListParams {
  status?: string;
  app?: string;
  sort?: string;
  page?: number;
  /** Free text, matched server-side over the issue set already in memory. */
  q?: string;
  /** `all` includes closed proposals, which is what the roadmap needs. */
  state?: 'open' | 'closed' | 'all';
  limit?: number;
}

export function useFeatureRequests(params?: FeatureListParams, options?: { enabled?: boolean }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.app) qs.set('app', params.app);
  if (params?.sort) qs.set('sort', params.sort);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.q) qs.set('q', params.q);
  if (params?.state) qs.set('state', params.state);
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return useQuery({
    queryKey: ['features', params],
    queryFn: () => apiFetch<FeatureListResponse>(`/features${query ? `?${query}` : ''}`),
    enabled: options?.enabled ?? true,
    staleTime: 60_000,
  });
}

export interface FeatureSimilarResponse {
  matches: FeatureRequestData[];
  /**
   * False when nothing was looked up: too few usable words, or the lookup
   * failed. It is the difference between "nothing matched" and "I did not
   * manage to check", and the form says which.
   */
  searched: boolean;
}

/**
 * Proposals that look like the title being typed.
 *
 * Runs against the same in-memory set as the board, so it costs no GitHub
 * request per keystroke, and it deliberately includes closed proposals: the
 * duplicate worth surfacing is usually one already shipped or already declined.
 */
export function useSimilarFeatures(title: string, options?: { enabled?: boolean }) {
  const trimmed = title.trim();
  return useQuery({
    queryKey: ['feature-similar', trimmed],
    queryFn: () =>
      apiFetch<FeatureSimilarResponse>(`/features/similar?title=${encodeURIComponent(trimmed)}`),
    enabled: (options?.enabled ?? true) && trimmed.length >= 3,
    staleTime: 60_000,
    retry: false,
  });
}

/** One feature request. `null` params keep the query idle. */
export function useFeatureRequest(owner: string, repo: string, number: string) {
  return useQuery({
    queryKey: ['feature', owner, repo, number],
    queryFn: () => apiFetch<FeatureRequestData>(`/features/${owner}/${repo}/${number}`),
    enabled: Boolean(owner && repo && number),
    staleTime: 60_000,
    // A feature request that is not on the board is a 404 and stays one; there
    // is nothing for a retry to discover.
    retry: false,
  });
}

export interface FeatureCommentData {
  id: number;
  body: string;
  htmlUrl: string;
  author: string;
  authorAvatar: string;
  authorUrl: string;
  fromMaintainer: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureCommentsResponse {
  comments: FeatureCommentData[];
  /** The thread runs past the one page we mirror. */
  hasMore: boolean;
  threadUrl: string;
}

export function useFeatureComments(
  owner: string,
  repo: string,
  number: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['feature-comments', owner, repo, number],
    queryFn: () =>
      apiFetch<FeatureCommentsResponse>(`/features/${owner}/${repo}/${number}/comments`),
    enabled: (options?.enabled ?? true) && Boolean(owner && repo && number),
    staleTime: 60_000,
    retry: false,
  });
}

/** Flip one request's vote state, for the optimistic update below. */
function toggleVoteLocally(item: FeatureRequestData): FeatureRequestData {
  const delta = item.userVoted ? -1 : 1;
  return {
    ...item,
    userVoted: !item.userVoted,
    localVotes: item.localVotes + delta,
    totalVotes: item.totalVotes + delta,
  };
}

/**
 * Toggle this user's vote, applied optimistically.
 *
 * Both surfaces that can vote go through here, so the card and the detail page
 * cannot drift: the same request, the same immediate feedback, the same
 * rollback when the server disagrees. The list is updated in place rather than
 * re-sorted, since a row jumping under the cursor at the moment it is clicked
 * is a worse answer than the order settling on the next fetch.
 */
export function useToggleFeatureVote(owner: string, repo: string, number: number) {
  const queryClient = useQueryClient();
  const detailKey = ['feature', owner, repo, String(number)];
  const listFilter = { queryKey: ['features'] };

  return useMutation({
    mutationFn: () =>
      apiFetch<{ localVotes: number; userVoted: boolean }>(
        `/features/${owner}/${repo}/${number}/vote`,
        { method: 'POST' },
      ),
    onMutate: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: detailKey }),
        queryClient.cancelQueries(listFilter),
      ]);

      const previousDetail = queryClient.getQueryData<FeatureRequestData>(detailKey);
      const previousLists = queryClient.getQueriesData<FeatureListResponse>(listFilter);

      if (previousDetail) {
        queryClient.setQueryData<FeatureRequestData>(detailKey, toggleVoteLocally(previousDetail));
      }
      queryClient.setQueriesData<FeatureListResponse>(listFilter, (list) =>
        list
          ? {
              ...list,
              items: list.items.map((item) =>
                item.owner === owner && item.repoName === repo && item.number === number
                  ? toggleVoteLocally(item)
                  : item,
              ),
            }
          : list,
      );

      return { previousDetail, previousLists };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(detailKey, context.previousDetail);
      }
      for (const [key, value] of context?.previousLists ?? []) {
        queryClient.setQueryData(key, value);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries(listFilter);
      queryClient.invalidateQueries({ queryKey: detailKey });
    },
  });
}

export interface FeatureProposalResult {
  issueNumber: number;
  issueUrl: string;
  app: { key: string; displayName: string };
}

/**
 * Submit a proposal, which opens a real GitHub issue in the selected app's repo.
 *
 * The list is invalidated on success, though GitHub's search index takes a
 * moment to pick a brand new issue up, so the confirmation links straight to
 * the issue rather than promising it is already on the board.
 */
export function useProposeFeature() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { app: string; title: string; body: string }) =>
      apiFetch<FeatureProposalResult>('/features/proposals', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['features'] });
    },
  });
}

// ── FairCoin live stats ──
export type { FairCoinStats };

export function useFairCoinStats(): FairCoinStats | null {
  return useSyncExternalStore(
    subscribeFairCoinStats,
    getFairCoinStatsSnapshot,
    getFairCoinStatsServerSnapshot,
  );
}

// ── Referrals ──
export type ReferralType = 'paid' | 'ambassador' | 'user';
export type ReferralStatus = 'active' | 'paused' | 'revoked';

/** Admin-facing referral record. The `/api/referrals/:code` public endpoint returns
 *  a narrower subset (see PublicReferral) — never expose email/commission/notes/counts. */
export interface ReferralRecord {
  _id?: string;
  code: string;
  name: string;
  email?: string;
  type: ReferralType;
  status: ReferralStatus;
  oxyUserId?: string;
  commissionPercent?: number;
  customLandingUrl?: string;
  notes?: string;
  clicks: number;
  signups: number;
  createdAt?: string;
  updatedAt?: string;
}

/** Public-safe view returned by GET /api/referrals/:code. */
export interface PublicReferral {
  code: string;
  name: string;
  type: ReferralType;
  status: ReferralStatus;
  customLandingUrl: string | null;
}

/**
 * Dashboard-safe view returned by GET /api/referrals/:code/dashboard.
 * Adds counters and commission so a referrer who knows their code can
 * see their stats. Email and admin notes are still hidden.
 */
export interface ReferralDashboard extends PublicReferral {
  clicks: number;
  signups: number;
  commissionPercent: number | null;
  oxyUserId: string | null;
}

export function useReferrals(type?: ReferralType) {
  const qs = type ? `?type=${type}` : '';
  return useQuery<ReferralRecord[]>({
    queryKey: ['referrals', type ?? 'all'],
    queryFn: () => apiFetch<ReferralRecord[]>(`/referrals${qs}`),
    staleTime: 60_000,
  });
}

export function useReferral(code: string) {
  return useQuery<PublicReferral>({
    queryKey: ['referral', code],
    queryFn: () => apiFetch<PublicReferral>(`/referrals/${encodeURIComponent(code)}`),
    enabled: !!code,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useReferralDashboard(code: string) {
  return useQuery<ReferralDashboard>({
    queryKey: ['referral', code, 'dashboard'],
    queryFn: () => apiFetch<ReferralDashboard>(`/referrals/${encodeURIComponent(code)}/dashboard`),
    enabled: !!code,
    retry: false,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useCreateReferral() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<ReferralRecord>) =>
      apiFetch<ReferralRecord>('/referrals', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['referrals'] }),
  });
}

export function useUpdateReferral() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, patch }: { code: string; patch: Partial<ReferralRecord> }) =>
      apiFetch<ReferralRecord>(`/referrals/${encodeURIComponent(code)}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['referrals'] }),
  });
}

export function useDeleteReferral() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<{ ok: boolean }>(`/referrals/${encodeURIComponent(code)}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['referrals'] }),
  });
}

// ── Homiio listings ──
/**
 * Live rental listings from Homiio's own API, proxied by this site's backend
 * (`server/routes/homiio.ts`) because `api.homiio.com` sends no CORS headers.
 */
export interface HomiioListing {
  id: string;
  title: string;
  city: string;
  monthlyAmount: number;
  currency: string;
  bedrooms: number | null;
  squareFootage: number | null;
  imageUrl: string;
  href: string;
}

export function useHomiioListings() {
  return useQuery({
    queryKey: ['homiio-listings'],
    queryFn: () => apiFetch<{ listings: HomiioListing[] }>('/homiio/listings'),
    select: (data) => data.listings,
    staleTime: 5 * 60_000,
  });
}

// ── 404 memory game ──
/**
 * A signed-in visitor's history on the 404 board (`server/routes/games.ts`).
 * The score, the round a run ended on and the account level all come from the
 * server, which is the only side that can add up runs it has actually stored.
 */
export interface MemoryGameStats {
  runs: number;
  bestScore: number;
  bestLevel: number;
  totalPoints: number;
  accountLevel: number;
  pointsToNextLevel: number;
}

export interface MemoryGameRun {
  score: number;
  level: number;
  moves: number;
  pairsFound: number;
  clearedAll: boolean;
  durationMs: number;
}

export function useMemoryGameStats(enabled: boolean) {
  return useQuery({
    queryKey: ['memory-game-stats'],
    queryFn: () => apiFetch<MemoryGameStats>('/games/memory/stats'),
    enabled,
    staleTime: 60_000,
  });
}

export function useSaveMemoryGameRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (run: MemoryGameRun) =>
      apiFetch<{ stats: MemoryGameStats }>('/games/memory/runs', {
        method: 'POST',
        body: JSON.stringify(run),
      }),
    onSuccess: (data) => qc.setQueryData(['memory-game-stats'], data.stats),
  });
}
