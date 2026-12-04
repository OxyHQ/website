import type { Plugin } from 'vite';

/**
 * Scalar hardcodes `<main>` in its reference body and in its request client,
 * both of which render inside the docs shell's `<main>`: a page with three main
 * landmarks, and no option to change it. This turns those two into `<div>`s as
 * the modules are built.
 *
 * Not a `bun patch`: the API image installs from `package.json` and `bun.lock`
 * alone, so a patch file would have to be copied into it first.
 *
 * A Scalar upgrade that moves either line fails the build here.
 */
const REWRITES = [
  {
    module: '/@scalar/api-reference/dist/components/ApiReference.vue.script.js',
    from: 'createElementVNode("main", {',
    // A named region, so the label Scalar gives it stays valid on a `<div>`.
    to: 'createElementVNode("div", { role: "region",',
  },
  {
    module: '/@scalar/api-client/dist/v2/features/modal/Modal.vue.script.js',
    from: 'createElementBlock("main", _hoisted_1',
    to: 'createElementBlock("div", _hoisted_1',
  },
] as const;

export function scalarLandmarks(): Plugin {
  const rewritten = new Set<string>();
  return {
    name: 'oxy-scalar-landmarks',
    // The dev server pre-bundles dependencies and never transforms them.
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const rewrite = REWRITES.find(({ module }) => id.endsWith(module));
      if (!rewrite) return null;
      const parts = code.split(rewrite.from);
      if (parts.length !== 2) {
        this.error(`expected one \`${rewrite.from}\` in ${rewrite.module}`);
      }
      rewritten.add(rewrite.module);
      return { code: parts.join(rewrite.to), map: null };
    },
    buildEnd(error) {
      if (error) return;
      const missed = REWRITES.filter(({ module }) => !rewritten.has(module));
      if (missed.length > 0) {
        this.error(`never built: ${missed.map(({ module }) => module).join(', ')}`);
      }
    },
  };
}
