import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../utils/validate.js';
import { listNewsroomSitemapEntries, NEWSROOM_SITEMAP_MAX_PAGE } from '../services/newsroom.js';

/**
 * `GET /api/newsroom-sitemap` — every published Newsroom post's slug, dates and
 * translations, for the edge to write `sitemap-newsroom.xml` from.
 *
 * Its own path and not `/api/newsroom/sitemap`, which the `/:slug` route would
 * have to share with a post of that name. Public and anonymous by design:
 * nothing on it reads a session, so a draft cannot reach it, and a shared cache
 * may keep it. The cache is short because an unpublished post has to leave the
 * sitemap soon, not at the next deploy.
 */
const router = Router();

const querySchema = z
  .object({
    after: z
      .string()
      .regex(/^[0-9a-f]{24}$/)
      .optional(),
    limit: z.string().optional(),
  })
  .passthrough();

router.get('/', async (req, res) => {
  const { after, limit } = validate(querySchema, req.query);
  const limitNum = Math.min(
    NEWSROOM_SITEMAP_MAX_PAGE,
    Math.max(1, parseInt(String(limit), 10) || NEWSROOM_SITEMAP_MAX_PAGE),
  );
  const { entries, next } = await listNewsroomSitemapEntries(after, limitNum);
  res.set('Cache-Control', 'public, max-age=0, s-maxage=60');
  res.json({ entries, next });
});

export default router;
