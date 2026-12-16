import type { Plugin } from 'vite';

/**
 * Scalar hardcodes `<main>` in its reference body and in its request client,
 * both of which render inside the docs shell's `<main>`: a page with three main
 * landmarks, and no option to change it. This turns those two into `<div>`s as
 * the modules are built. Its clickable endpoint links have no href or keyboard
 * handler. Turn each into a native button, keeping its operation jump intact.
 *
 * Not a `bun patch`: the API image installs from `package.json` and `bun.lock`
 * alone, so a patch file would have to be copied into it first.
 *
 * A Scalar upgrade that moves a target fails the build here.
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
  {
    module:
      '/@scalar/api-reference/dist/components/OperationsList/OperationsListItem.vue.script.js',
    from: 'createElementVNode("a", {',
    to: 'createElementVNode("button", { type: "button",',
  },
] as const;

export function scalarLandmarks(): Plugin {
  const rewritten = new Set<string>();
  let dev = false;
  function transform(code: string, id: string) {
    const rewrite = REWRITES.find(({ module }) => id.endsWith(module));
    if (!rewrite) return null;
    const parts = code.split(rewrite.from);
    if (parts.length !== 2) {
      throw new Error(`expected one \`${rewrite.from}\` in ${rewrite.module}`);
    }
    rewritten.add(rewrite.module);
    return { code: parts.join(rewrite.to), map: null };
  }

  return {
    name: 'oxy-scalar-landmarks',
    enforce: 'pre',
    // In dev Scalar goes through the dependency optimizer before app transforms.
    config(_, { command }) {
      dev = command === 'serve';
      if (dev) {
        return {
          optimizeDeps: {
            rolldownOptions: { plugins: [{ name: 'oxy-scalar-landmarks-dev', transform }] },
          },
        };
      }
    },
    transform,
    buildEnd(error) {
      if (dev || error) return;
      const missed = REWRITES.filter(({ module }) => !rewritten.has(module));
      if (missed.length > 0) {
        this.error(`never built: ${missed.map(({ module }) => module).join(', ')}`);
      }
    },
  };
}
