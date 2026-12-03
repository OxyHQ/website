import { readFileSync } from 'node:fs';
import type { AppColorName } from '@oxy.so/bloom/color-presets';
import { bloomThemeCss, getPresetVars } from '@oxy.so/bloom/design-tokens';

const NEWSROOM_SCOPE = '[data-newsroom-first-paint-theme]';

// Tailwind aliases normally resolve at the document root. Publish Bloom's own
// alias declarations on this scope so both canonical and semantic roles use
// the editorial palette instead of inheriting the visitor's global colours.
const semanticAliases = Object.fromEntries(
  Array.from(
    bloomThemeCss().matchAll(/^\s*(--color-[\w-]+): var\((--[\w-]+)\);$/gm),
    ([, alias, canonical]) => [alias, canonical],
  ),
);

export function renderNewsroomFirstPaintTheme(preset: AppColorName): string {
  const light = getPresetVars(preset, 'light');
  const dark = getPresetVars(preset, 'dark');
  const aliases = {
    ...Object.fromEntries(Object.keys(light).map((token) => [`--color-${token.slice(2)}`, token])),
    ...semanticAliases,
  };
  const declarations = Object.entries(aliases)
    .filter(([, canonical]) => canonical in light)
    .map(([alias, canonical]) => `${alias}:var(${canonical})`)
    .join(';');
  const palette = (vars: Record<string, string>) =>
    Object.entries(vars)
      .map(([token, value]) => `${token}:${value}`)
      .join(';');

  return `<style id="newsroom-first-paint-style">${NEWSROOM_SCOPE}{${palette(light)};${declarations};background-color:var(--background);color:var(--foreground)}html.dark ${NEWSROOM_SCOPE}{${palette(dark)}}</style>`;
}

// An external SVG cannot inherit the article scope. Use the same public shape
// inline for this opening frame, with the same fill tokens as the live navbar.
export const NEWSROOM_FIRST_PAINT_LOGO = readFileSync(
  new URL('../public/logo-mark.svg', import.meta.url),
  'utf8',
)
  .replace('<svg ', '<svg width="28" height="28" aria-hidden="true" focusable="false" ')
  .replaceAll('oxy-logo-icon-clip', 'newsroom-first-paint-logo-clip')
  .replaceAll('fill="#be69d8"', 'fill="var(--primary)"')
  .replaceAll('fill="#ffffff"', 'fill="var(--logo-letter-color, var(--primary-foreground))"');
