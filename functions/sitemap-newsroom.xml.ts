/// <reference types="@cloudflare/workers-types" />
import { brandForHost } from '../src/lib/seo';
import { newsroomSitemapResponse } from './newsroom-sitemap';

/** Website backend origin. A constant: the Pages project carries no runtime variables. */
const API_BASE = 'https://website-api.oxy.so';

/**
 * `/sitemap-newsroom.xml`, the Newsroom child of `/sitemap.xml`, written from
 * the CMS per request. See `functions/newsroom-sitemap.ts`.
 *
 * fairco.in has no Newsroom and its `/sitemap.xml` is its own file, so there it
 * is a 404 like any other path.
 */
export const onRequest: PagesFunction = async (context) => {
  const { request } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  if (brandForHost(new URL(request.url).hostname) === 'faircoin') {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return newsroomSitemapResponse(request, API_BASE, (work) => context.waitUntil(work));
};
