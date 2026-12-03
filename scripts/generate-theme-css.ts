/**
 * Writes `src/styles/theme.generated.css` — the palette the page paints before
 * JavaScript runs.
 *
 * Bloom's `theme.css` ships the alias layer (`--color-background:
 * var(--background)`) and says nothing about what `--background` is;
 * `BloomThemeProvider` writes that at startup. Every page here is prerendered,
 * so between first paint and hydration the browser shows whatever this
 * stylesheet declares. Written by hand, that becomes a second palette that
 * drifts from the one the app actually applies — which is exactly what it had
 * become: `--secondary` was a light grey where the preset resolves to teal, and
 * `--card` was missing entirely, leaving every `bg-fill` transparent until React
 * mounted.
 *
 * So it is derived, from the same Bloom functions the runtime uses:
 *
 *   - Document root (`:root`, `.dark`, and the host-stamped `[data-brand]`
 *     apex): `getPresetVars`, canonical tokens only. The alias layer is already
 *     declared at `:root` by Bloom's `theme.css`, and resolves against these.
 *   - Scoped blocks (a brand page, a forced-dark region): `buildSeedScopeVars`,
 *     which also emits the `--color-x` aliases. A scope needs them because an
 *     alias substitutes where it is DECLARED — overriding `--background` inside
 *     `.tnp-theme` does not move a `--color-background` declared at `:root`.
 *     This is the whole reason the hand-written brand themes wrote every colour
 *     twice, in two namespaces, and why they could disagree.
 *
 * Run by `predev` / `prebuild`; the output is committed so a plain `vite build`
 * is never left without a palette.
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildSeedScopeVars as buildWalletScopeVars } from '@fairwallet/bloom/design-tokens';
import { APP_COLOR_PRESETS as WALLET_PRESETS } from '@fairwallet/bloom/color-presets';

import { APP_COLOR_PRESETS, FREE_COLOR_NAMES } from '@oxy.so/bloom/color-presets';
import { getPresetVars, buildSeedScopeVars } from '@oxy.so/bloom/design-tokens';

import {
  BRAND_SURFACES,
  FAIRCOIN_PRESET,
  HOST_BRANDS,
  SITE_PRESET,
  type BrandSurface,
} from '../src/theme/brands';

const OUTPUT = join(import.meta.dir, '..', 'src', 'styles', 'theme.generated.css');

function block(selector: string, vars: Record<string, string>, extra?: string): string {
  const body = Object.entries(vars)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');
  return `${selector} {\n${body}${extra ? `\n  ${extra}` : ''}\n}`;
}

/**
 * The logo's inner mark is intentionally white on most brand fills. Bloom's
 * button contrast role changes to black earlier than the logo needs, which
 * makes bright-but-not-light recipes look wrong in the header and footer.
 * Derive a separate role from Bloom's resolved primary instead of maintaining
 * a page-by-page colour list.
 */
function logoLetterColor(vars: Record<string, string>): string {
  const match = vars['--primary']?.match(/rgb\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (!match) return 'rgb(255 255 255)';

  const luminance =
    (0.299 * Number(match[1]) + 0.587 * Number(match[2]) + 0.114 * Number(match[3])) / 255;
  return luminance > 0.9 ? 'rgb(0 0 0)' : 'rgb(255 255 255)';
}

function withLogoLetterColor(vars: Record<string, string>): Record<string, string> {
  return { ...vars, '--logo-letter-color': logoLetterColor(vars) };
}

/** A document-root block: the alias layer at `:root` already resolves against it. */
function rootBlock(
  selector: string,
  preset: Parameters<typeof getPresetVars>[0],
  mode: 'light' | 'dark',
): string {
  return block(selector, withLogoLetterColor(getPresetVars(preset, mode)));
}

/** A scoped block: carries the `--color-x` aliases too, or utilities miss it. */
function scopeBlock(
  selector: string,
  seed: string,
  mode: 'light' | 'dark',
  extra?: string,
  accents?: Pick<BrandSurface, 'secondarySeed' | 'tertiarySeed' | 'preset'>,
): string {
  return block(
    selector,
    withLogoLetterColor(
      buildSeedScopeVars({
        seed: accents?.preset ? APP_COLOR_PRESETS[accents.preset].hex : seed,
        mode,
        variant: accents?.preset ? APP_COLOR_PRESETS[accents.preset].variant : undefined,
        secondarySeed:
          accents?.secondarySeed ??
          (accents?.preset ? APP_COLOR_PRESETS[accents.preset].secondaryHex : undefined),
        tertiarySeed:
          accents?.tertiarySeed ??
          (accents?.preset ? APP_COLOR_PRESETS[accents.preset].tertiaryHex : undefined),
      }),
    ),
    extra,
  );
}

/**
 * The same block behind a min-width query, for a surface that only turns dark
 * once it is wide enough — a hero that puts type over its cover picture from
 * `lg` and shows the picture separately below it.
 *
 * It has to be its own class rather than a `lg:` prefix: a Tailwind variant
 * applies to a utility, and a palette is a declaration block, not a utility.
 */
function mediaScopeBlock(query: string, selector: string, seed: string, extra?: string): string {
  const body = scopeBlock(selector, seed, 'dark', extra)
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  return `@media ${query} {\n${body}\n}`;
}

function brandBlocks(surface: BrandSurface): string[] {
  const heading = `/* ${surface.label} — seed ${surface.seed} */`;
  const accents = {
    preset: surface.preset,
    secondarySeed: surface.secondarySeed,
    tertiarySeed: surface.tertiarySeed,
  };
  if (surface.mode !== 'auto') {
    // A fixed surface: one block in its own mode, and no `.dark` counterpart.
    return [
      `${heading}\n${scopeBlock(surface.selector, surface.seed, surface.mode, `color-scheme: ${surface.mode};`, accents)}`,
    ];
  }
  return [
    `${heading}\n${scopeBlock(surface.selector, surface.seed, 'light', undefined, accents)}`,
    scopeBlock(`${surface.selector}:is(.dark, .dark *)`, surface.seed, 'dark', undefined, accents),
  ];
}

const sections: string[] = [
  `/*
 * AUTO-GENERATED by scripts/generate-theme-css.ts — DO NOT EDIT.
 * Source of truth: src/theme/brands.ts + @oxy.so/bloom/design-tokens.
 * Re-run \`bun run generate:theme\` (or any \`bun run dev\` / \`bun run build\`).
 */`,
  `/* The site palette, before BloomThemeProvider applies the same one. */\n${rootBlock(':root', SITE_PRESET, 'light')}`,
  rootBlock('.dark', SITE_PRESET, 'dark'),
];

// The public picker persists one of Bloom's free recipes. Emit those recipes
// into the same committed stylesheet as the default/brand palettes, so the
// tiny inline prepaint script only needs to stamp the saved name on <html>.
// There is no second hand-maintained palette table in index.html.
for (const preset of FREE_COLOR_NAMES) {
  sections.push(
    `/* Public ${preset} preset — selected pre-React via data-color-preset. */\n${rootBlock(
      `:root[data-color-preset='${preset}']`,
      preset,
      'light',
    )}`,
    rootBlock(`:root[data-color-preset='${preset}'].dark`, preset, 'dark'),
  );
}

for (const [brand, preset] of Object.entries(HOST_BRANDS)) {
  sections.push(
    `/* ${brand} apex — index.html stamps data-brand from the hostname pre-paint. */\n${rootBlock(
      `:root[data-brand='${brand}']`,
      preset,
      'light',
    )}`,
    rootBlock(`:root[data-brand='${brand}'].dark`, preset, 'dark'),
  );
}

sections.push(
  `/* A region that stays dark inside a light page (hero art, product shots). */\n${scopeBlock(
    '.force-dark',
    APP_COLOR_PRESETS[SITE_PRESET].hex,
    'dark',
    'color-scheme: dark;',
  )}`,
  `/* A region that stays light inside a dark page (cover art, colour swatches). */\n${scopeBlock(
    '.force-light',
    APP_COLOR_PRESETS[SITE_PRESET].hex,
    'light',
    'color-scheme: light;',
  )}`,
  `/* The same, from the width where a hero can carry type over its cover. */\n${mediaScopeBlock(
    '(min-width: 64rem)',
    '.force-dark-lg',
    APP_COLOR_PRESETS[SITE_PRESET].hex,
    'color-scheme: dark;',
  )}`,
);

for (const surface of BRAND_SURFACES) sections.push(...brandBlocks(surface));

for (const preset of ['blue', 'rose'] as const) {
  const glow = `[data-bloom-opening-glow="${preset}"]`;
  sections.push(
    block(glow, { '--bloom-opening-glow': getPresetVars(preset, 'light')['--primary'] }),
    block(`.dark ${glow}`, { '--bloom-opening-glow': getPresetVars(preset, 'dark')['--primary'] }),
  );
}

// The decorative app replica uses the exact Bloom version pinned by FAIRWallet.
// Build-time only: no second React provider or hand-maintained app palette.
sections.push(
  '/* FAIRWallet app replica — Bloom 1.3.0 faircoin, as shipped by the app. */\n' +
    block(
      '.fairwallet-app-demo',
      buildWalletScopeVars({ seed: WALLET_PRESETS[FAIRCOIN_PRESET].hex, mode: 'dark' }),
      'color-scheme: dark;',
    ),
);

writeFileSync(OUTPUT, `${sections.join('\n\n')}\n`);
console.log(`[generate-theme-css] wrote ${OUTPUT}`);
