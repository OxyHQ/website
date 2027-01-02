import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { getKnowledgePage, getKnowledgeVersion } from '../services/supportKnowledge.js';
import { validate } from '../utils/validate.js';

/**
 * `GET /api/support/knowledge` and `GET /api/support/knowledge/version`: the
 * public feed Gemies' support assistant indexes (`docs/SUPPORT-KNOWLEDGE.md`).
 * Read-only, published content only, no session and no browser origin: it is
 * called server to server, so it sets no CORS headers of its own.
 */
const router = Router();

/** What a shared cache may keep: the feed is the live tables, so only briefly. */
const FEED_CACHE = 'public, max-age=30, s-maxage=30';

// The global limiter exempts reads; a feed that builds documents from the
// tables gets its own, far above what one indexer needs (one request per
// hundred documents per locale, and a version check).
router.use(
  rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }),
);

const listQuerySchema = z
  .object({
    locale: z.string().optional(),
    page: z.string().optional(),
    limit: z.string().optional(),
  })
  .passthrough();

router.get('/version', async (_req, res) => {
  const version = await getKnowledgeVersion();
  res.set('Cache-Control', FEED_CACHE).json({ version });
});

router.get('/', async (req, res) => {
  const query = validate(listQuerySchema, req.query);
  const page = await getKnowledgePage(query);
  res.set('Cache-Control', FEED_CACHE).set('Content-Language', page.locale).json(page);
});

export default router;
