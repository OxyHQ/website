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

/* The draft preview is `GET /api/newsroom/:slug?preview=true`: a post in any
   status for a site admin, and for everyone else the 404 of a post that does not
   exist. These tests pin who gets what, and that nothing about a draft can sit
   in a shared cache: every answer that is or could be about a draft says
   `private, no-store` and varies on the credentials. A stand-in session and a
   fake Oxy answer the permission question, as in `newsroomList.test.ts`. */

const ADMIN = 'admin';
const READER = 'reader';
const SECRET = 'A sentence that must never reach a visitor.';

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
    { title: 'Live', slug: 'live', status: 'published', content: 'Public body.' },
    { title: 'Secret draft', slug: 'secret-draft', status: 'draft', content: SECRET },
    // The column predates a database enum: an unknown state must stay private too.
    { title: 'Odd state', slug: 'odd-state', status: 'scheduled', content: SECRET },
  ]);
});

function detail(slug: string, query: string, bearer?: string, extra: Record<string, string> = {}) {
  return fetch(`${base}/api/newsroom/${slug}${query}`, {
    headers: { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...extra },
  });
}

/** Everything a shared cache could key or store on must say "not me". */
function expectNeverShared(response: globalThis.Response) {
  const cacheControl = response.headers.get('cache-control') ?? '';
  expect(cacheControl).toContain('no-store');
  expect(cacheControl).toContain('private');
  expect(cacheControl).not.toContain('public');
  expect(cacheControl).not.toContain('s-maxage');
  const vary = (response.headers.get('vary') ?? '').toLowerCase();
  expect(vary).toContain('authorization');
  expect(vary).toContain('cookie');
}

describe('GET /api/newsroom/:slug?preview=true', () => {
  test('gives a site admin the draft, privately', async () => {
    const response = await detail('secret-draft', '?preview=true', ADMIN);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { slug: string; status: string; content: string };
    expect(body).toMatchObject({ slug: 'secret-draft', status: 'draft', content: SECRET });
    expectNeverShared(response);
  });

  test('gives a site admin a post in any other state too', async () => {
    const odd = await detail('odd-state', '?preview=true', ADMIN);
    expect(odd.status).toBe(200);
    const live = await detail('live', '?preview=true', ADMIN);
    expect(live.status).toBe(200);
    expectNeverShared(live);
  });

  test('is a 404 for a signed-out visitor, with no hint the draft exists', async () => {
    const missing = await detail('no-such-post', '?preview=true');
    const draft = await detail('secret-draft', '?preview=true');
    expect(draft.status).toBe(404);
    const draftBody = await draft.text();
    expect(draftBody).not.toContain(SECRET);
    expect(draftBody).not.toContain('Secret draft');
    // Indistinguishable from a post that does not exist.
    expect(draftBody).toBe(await missing.text());
    expectNeverShared(draft);
  });

  test('is a 404 for a signed-in visitor who is not an admin', async () => {
    const response = await detail('secret-draft', '?preview=true', READER);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain(SECRET);
    expectNeverShared(response);
  });

  test('ignores a look-alike flag: only preview=true opens a draft', async () => {
    for (const query of ['?preview=1', '?preview=yes', '?preview=false', '?Preview=true', '']) {
      const response = await detail('secret-draft', query, ADMIN);
      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain(SECRET);
    }
  });

  test('does not open a draft for a bearer the site does not recognise', async () => {
    const response = await detail('secret-draft', '?preview=true', 'somebody-else', {
      cookie: 'session=forged',
    });
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain(SECRET);
  });
});

describe('the public reads of a draft', () => {
  test('a draft is a 404 without preview, for everyone, an admin included', async () => {
    for (const bearer of [undefined, READER, ADMIN]) {
      const response = await detail('secret-draft', '', bearer);
      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain(SECRET);
    }
  });

  test('an anonymous read of a published post is still publicly cacheable', async () => {
    const response = await detail('live', '');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('public');
  });

  test('a draft never appears in a list a visitor can read, with or without ?preview', async () => {
    for (const query of ['', '?preview=true', '?status=draft', '?status=all', '?view=full']) {
      for (const bearer of [undefined, READER]) {
        const response = await fetch(`${base}/api/newsroom${query}`, {
          headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
        });
        const text = await response.text();
        expect(text).not.toContain('secret-draft');
        expect(text).not.toContain(SECRET);
        expect(text).not.toContain('odd-state');
      }
    }
  });
});
