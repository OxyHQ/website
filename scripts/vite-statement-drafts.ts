import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { parseFrontmatter } from './mdx-frontmatter';

/* ──────────────────────────────────────────────
 * vite-statement-drafts
 *
 * A statement that is not `status: published` must not ship. Keeping it out of
 * the routes is not enough: `src/content/statements-loader.ts` globs every MDX
 * file in `src/content/statements/`, and each one would be compiled and emitted
 * as a lazy chunk. Its text would sit in `dist/assets/`, and its slug would be
 * in the chunk's file name and in the modulepreload links of public pages.
 *
 * In a production build this rewrites the loader's glob into the explicit list
 * of published files, so a draft never enters the module graph at all. The dev
 * server keeps the full glob, so an author can preview a draft before it is
 * approved.
 * ──────────────────────────────────────────── */

/** The loader's glob, exactly as written there. It appears once per `import.meta.glob`. */
export const STATEMENT_GLOB = "'./statements/*.mdx'";
const LOADER = /[\\/]src[\\/]content[\\/]statements-loader\.ts$/;

export function publishedStatementFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.mdx'))
    .filter(
      (name) => parseFrontmatter(readFileSync(path.join(dir, name), 'utf8')).status === 'published',
    )
    .sort()
    .map((name) => `./statements/${name}`);
}

export default function statementDrafts(): Plugin {
  return {
    name: 'statement-drafts',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!LOADER.test(id)) return null;
      if (!code.includes(STATEMENT_GLOB)) {
        // Fail rather than ship drafts because the loader was edited.
        throw new Error(`[statement-drafts] ${STATEMENT_GLOB} not found in ${id}`);
      }
      const published = publishedStatementFiles(path.join(path.dirname(id), 'statements'));
      return { code: code.replaceAll(STATEMENT_GLOB, JSON.stringify(published)), map: null };
    },
  };
}
