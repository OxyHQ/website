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

function renderPalette(
  preset: AppColorName,
  scope: string,
  roles?: readonly string[],
  surface = '',
): string {
  const light = getPresetVars(preset, 'light');
  const dark = getPresetVars(preset, 'dark');
  const aliases = {
    ...Object.fromEntries(Object.keys(light).map((token) => [`--color-${token.slice(2)}`, token])),
    ...semanticAliases,
  };
  const entries = Object.entries(aliases).filter(
    ([alias, canonical]) => canonical in light && (!roles || roles.includes(alias)),
  );
  const requiredTokens = roles ? new Set(entries.map(([, canonical]) => canonical)) : null;
  const declarations = entries.map(([alias, canonical]) => `${alias}:var(${canonical})`).join(';');
  const palette = (vars: Record<string, string>) =>
    Object.entries(vars)
      .filter(([token]) => !requiredTokens || requiredTokens.has(token))
      .map(([token, value]) => `${token}:${value}`)
      .join(';');

  return `${scope}{${palette(light)};${declarations}${surface}}html.dark ${scope}{${palette(dark)}}`;
}

export function renderNewsroomFirstPaintTheme(preset: AppColorName): string {
  const css = renderPalette(
    preset,
    NEWSROOM_SCOPE,
    undefined,
    ';background-color:var(--background);color:var(--foreground)',
  );
  return `<style id="newsroom-first-paint-style">${css}</style>`;
}

// Card markup uses these four roles. Keep the full recipe on the article only.
const CARD_ROLES = [
  '--color-foreground',
  '--color-muted-foreground',
  '--color-primary',
  '--color-surface',
] as const;

export function renderNewsroomCardFirstPaintThemes(presets: readonly AppColorName[]): string {
  if (!presets.length) return '';

  const css = [...new Set(presets)]
    .map((preset) => renderPalette(preset, `[data-newsroom-card-theme="${preset}"]`, CARD_ROLES))
    .join('');
  return `<style id="newsroom-first-paint-style">${css}</style>`;
}

// An external SVG cannot inherit the article scope. Use the same public shape
// inline for this opening frame, with the same fill tokens as the live navbar.
// `svg` is `public/logo-mark.svg`: the build reads it from disk
// (`newsroom-first-paint-logo.ts`) and the edge bundle imports it as text, so
// this module stays free of the file system.
export function newsroomFirstPaintLogo(svg: string): string {
  return svg
    .replace('<svg ', '<svg width="28" height="28" aria-hidden="true" focusable="false" ')
    .replaceAll('oxy-logo-icon-clip', 'newsroom-first-paint-logo-clip')
    .replaceAll('fill="#be69d8"', 'fill="var(--primary)"')
    .replaceAll('fill="#ffffff"', 'fill="var(--logo-letter-color, var(--primary-foreground))"');
}
