import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type NextFunction, type Request, type Response } from 'express';
import { config } from '../config.js';
import { db } from '../db/postgres.js';
import { newsroomPosts } from '../db/schema/index.js';
import { SITE_ADMIN_PERMISSION, siteAdminErrors } from '../middleware/siteAdmin.js';
import { oxyService } from '../services/oxyService.js';
import { ValidationError } from '../utils/validate.js';
import { resetDatabase } from '../test/helpers.js';
import newsroomRouter from './newsroom.js';

/* Which posts `GET /api/newsroom` returns to whom: published for everybody by
   default (a signed-in admin browsing the public site included), another status
   or every status only when a site admin asks, and never a draft for anyone else.
   The session is stood in for, and Oxy's permission answer is a fake. */

const ADMIN = 'admin';
const READER = 'reader';

let fakeOxy: http.Server;
let site: http.Server;
let base = '';

beforeAll(async () => {
  fakeOxy = http.createServer((req, res) => {
    const bearer = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
    if (req.url !== `/applications/${config.oxyApplicationId}/roles/me`) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        applicationId: config.oxyApplicationId,
        userId: `person-${bearer}`,
        permissions: bearer === ADMIN ? [SITE_ADMIN_PERMISSION] : [],
      }),
    );
  });
  await new Promise<void>((resolve) =>
    fakeOxy.listen(Number(process.env.TEST_FAKE_OXY_PORT), 'localhost', resolve),
  );

  const app = express();
  // Stands in for `middleware.auth()`: the verified session it leaves on the request.
  app.use((req, _res, next) => {
    const bearer = req.headers.authorization?.replace(/^Bearer /, '');
    if (bearer)
      Object.assign(req, {
        userId: `user-${bearer}`,
        sessionId: `s-${bearer}`,
        accessToken: bearer,
      });
    next();
  });
  app.use('/api/newsroom', newsroomRouter);
  // The same mapping `createApp` installs after its routes.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: 'ValidationError', issues: err.issues });
    }
    return next(err);
  });
  app.use(siteAdminErrors);
  site = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => site.once('listening', resolve));
  base = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});

afterAll(async () => {
  site.closeAllConnections();
  fakeOxy.closeAllConnections();
  await Promise.all([
    new Promise<void>((resolve) => site.close(() => resolve())),
    new Promise<void>((resolve) => fakeOxy.close(() => resolve())),
  ]);
});

beforeEach(async () => {
  await resetDatabase();
  oxyService.invalidateAppPermissions();
  await db.insert(newsroomPosts).values([
    { title: 'Live one', slug: 'live-one', status: 'published' },
    { title: 'Live two', slug: 'live-two', status: 'published' },
    { title: 'Secret draft', slug: 'secret-draft', status: 'draft' },
  ]);
});

async function list(query: string, bearer?: string) {
  const response = await fetch(`${base}/api/newsroom${query}`, {
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  });
  expect(response.status).toBe(200);
  const body = (await response.json()) as { posts: { slug: string }[]; total: number };
  return { body, slugs: body.posts.map((post) => post.slug).sort() };
}

describe('GET /api/newsroom status', () => {
  test('is published-only without a status, even for a signed-in admin', async () => {
    expect((await list('', undefined)).slugs).toEqual(['live-one', 'live-two']);
    expect((await list('', ADMIN)).slugs).toEqual(['live-one', 'live-two']);
  });

  test('an admin can ask for drafts, published posts or every status', async () => {
    expect((await list('?status=draft', ADMIN)).slugs).toEqual(['secret-draft']);
    expect((await list('?status=published', ADMIN)).slugs).toEqual(['live-one', 'live-two']);
    const all = await list('?status=all', ADMIN);
    expect(all.slugs).toEqual(['live-one', 'live-two', 'secret-draft']);
    expect(all.body.total).toBe(3);
  });

  test('a visitor never receives a draft, whatever they ask for', async () => {
    for (const status of ['draft', 'all']) {
      for (const bearer of [undefined, READER]) {
        expect((await list(`?status=${status}`, bearer)).slugs).toEqual(['live-one', 'live-two']);
      }
    }
  });

  test('an unknown status is refused', async () => {
    const response = await fetch(`${base}/api/newsroom?status=archived`, {
      headers: { authorization: `Bearer ${ADMIN}` },
    });
    expect(response.status).toBe(400);
  });
});
