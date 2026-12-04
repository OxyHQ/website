import { type Response, Router } from 'express';
import { z } from 'zod';
import {
  CAREERS_RETRY_AFTER_SECONDS,
  type CareersFeed,
  CareersUnavailableError,
  careersFeed,
} from '../services/careers.js';
import { validate } from '../utils/validate.js';

/**
 * 503, never an empty list: an empty 200 says Oxy is not hiring, which a failed
 * read of Clarity does not know. Not 502, which the edge replaces with its own
 * page.
 */
function sendUnavailable(res: Response, error: unknown): void {
  if (!(error instanceof CareersUnavailableError)) throw error;
  res
    .status(503)
    .set('Retry-After', String(CAREERS_RETRY_AFTER_SECONDS))
    .set('Cache-Control', 'no-store')
    .json({ error: error.message });
}

/**
 * Oxy's open roles, read from Clarity Jobs. Read-only by construction: an
 * opening is written, edited and closed in Mention, never here.
 */
export function createJobsRouter(feed: Pick<CareersFeed, 'list' | 'get'>): Router {
  const router = Router();
  const idParamsSchema = z.object({ id: z.string().trim().min(1).max(128) });

  router.get('/', async (_req, res) => {
    try {
      res.json(await feed.list());
    } catch (error) {
      sendUnavailable(res, error);
    }
  });

  router.get('/:id', async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    try {
      const job = await feed.get(id);
      if (!job) return res.status(404).json({ error: 'Job not found' });
      res.json(job);
    } catch (error) {
      if (error instanceof CareersUnavailableError) {
        console.error('[careers] Clarity job lookup failed:', error.cause);
      }
      sendUnavailable(res, error);
    }
  });

  return router;
}

export default createJobsRouter(careersFeed);
