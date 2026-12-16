import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { SeoBrand, SeoData } from '../lib/seo';
import { apiFetch } from './client';

/**
 * The CMS SEO entry for one route and brand.
 *
 * A module of its own, not part of `./hooks`: `<SEO>` reads it, and `./hooks`
 * reaches every lazy route through its route preloads. The Newsroom edge
 * renderer bundles `<SEO>` and must not carry the application with it.
 */
export function useSeo(path: string, brand: SeoBrand) {
  return useQuery<SeoData>({
    queryKey: ['seo', brand, path],
    queryFn: () =>
      apiFetch<SeoData>(`/seo?brand=${encodeURIComponent(brand)}&path=${encodeURIComponent(path)}`),
    staleTime: 2 * 60_000,
    placeholderData: keepPreviousData,
  });
}
