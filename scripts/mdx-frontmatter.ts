/**
 * Front matter for build-time scripts that read MDX files straight from disk
 * (the prerender, the statements route builder, the Vite draft filter). The
 * browser never uses this: `remark-mdx-frontmatter` exposes the real YAML as
 * `frontmatter` on the compiled module.
 */

/** The document without its frontmatter block, which is metadata, not prose. */
export function stripFrontmatter(source: string): string {
  const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(source);
  return match ? source.slice(match[0].length).trim() : source.trim();
}

/**
 * Minimal YAML-ish frontmatter parser. Handles `key: value` and `key: "value"`
 * lines between the leading and trailing `---` markers. Sufficient for our
 * MDX files — anything more elaborate (lists, nested objects) is left as
 * a raw string; SEO only cares about a few flat string fields.
 */
export function parseFrontmatter(source: string): Record<string, unknown> {
  if (!source.startsWith('---')) return {};
  const end = source.indexOf('\n---', 3);
  if (end < 0) return {};
  const block = source.slice(3, end).trim();
  const out: Record<string, unknown> = {};
  for (const line of block.split('\n')) {
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}
