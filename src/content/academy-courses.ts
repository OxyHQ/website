/* ──────────────────────────────────────────────
 * Academy course catalog.
 *
 * Split out of `academy-loader.ts` so it can be imported by BOTH the SPA
 * (through the loader) and `scripts/prerender.ts`. The loader itself uses
 * `import.meta.glob`, which only resolves under Vite — a plain Bun script
 * cannot import it. Keeping the catalog in this zero-dependency module is
 * what lets the prerendered `<title>` for `/academy/<course>` use the same
 * course titles the SPA renders, instead of a slug-derived approximation
 * that silently drifts from them.
 *
 * Adding a course still means creating the folder + lesson MDX and
 * registering the metadata here.
 * ──────────────────────────────────────────── */

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';

export interface CourseMeta {
  slug: string;
  title: string;
  summary: string;
  level: CourseLevel;
  /** Human-readable total duration. */
  duration?: string;
  /** Order in the catalog (asc). */
  order: number;
  /** Featured courses surface on the academy landing first. */
  featured: boolean;
  /** Optional cover image (absolute URL or asset path). */
  coverImage?: string;
  /** Public credits for contributions to the lessons. */
  contributors?: { name: string; portrait: string }[];
  /** Free-form tags. */
  tags: string[];
}

// Original lesson contribution (b4c241e9). The portrait is also used on Company.
const nateIsern = { name: 'Nate Isern Álvarez', portrait: '/images/landing/founder-quote.jpg' };

export const ACADEMY_COURSES: CourseMeta[] = [
  {
    slug: 'getting-started',
    title: 'Getting started with Oxy',
    summary: 'Create an account, choose how to sign in and send your first email in Inbosh.',
    level: 'beginner',
    duration: '~15 min',
    coverImage: '/images/social/oxy.jpg?v=2',
    contributors: [nateIsern],
    order: 10,
    featured: true,
    tags: ['intro', 'onboarding', 'inbosh', 'email'],
  },
  {
    slug: 'using-oxy-id',
    title: 'Using your Oxy ID',
    summary:
      'Review your active sessions and make a recovery plan for your email account or Commons identity.',
    level: 'beginner',
    duration: '~25 min',
    coverImage: '/images/social/commons.jpg?v=2',
    contributors: [nateIsern],
    order: 20,
    featured: true,
    tags: ['identity', 'security', 'commons', 'recovery'],
  },
  {
    slug: 'publishing-with-mention',
    title: 'Publishing with Mention',
    summary: 'Write a post in Mention and choose who can see it.',
    level: 'intermediate',
    coverImage: '/images/social/mention.jpg?v=2',
    order: 30,
    featured: false,
    tags: ['mention', 'publishing', 'fediverse'],
  },
];
