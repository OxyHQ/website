export interface ResponsiveImageSource {
  src?: string;
  srcSet?: string;
}

interface MediaValue {
  url?: unknown;
  width?: unknown;
  thumbnails?: {
    sm?: unknown;
    md?: unknown;
    lg?: unknown;
  };
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Resolve a populated Media value into the smallest useful image candidates.
 *
 * Newsroom cards avoid the multi-megabyte original when a suitable 800px or
 * 400px rendition exists. A width-based srcset is emitted when the thumbnail
 * ladder reaches 800px; otherwise the best single fallback is used.
 */
export function resolveResponsiveImage(field: unknown): ResponsiveImageSource {
  if (typeof field === 'string') return field ? { src: field } : {};
  if (!field || typeof field !== 'object') return {};

  const media = field as MediaValue;
  const original = nonEmptyString(media.url);
  const sm = nonEmptyString(media.thumbnails?.sm);
  const md = nonEmptyString(media.thumbnails?.md);
  const lg = nonEmptyString(media.thumbnails?.lg);
  // A lone 200px rendition is too small for the rail on high-density screens.
  // Keep the original in that one case; 400px and 800px variants are suitable
  // card sources and take priority whenever they exist.
  const src = lg ?? md ?? original ?? sm;

  if (!lg) return { src };

  const originalWidth =
    typeof media.width === 'number' && Number.isInteger(media.width) && media.width > 0
      ? media.width
      : Infinity;
  const candidates = new Map<number, string>();
  for (const [url, legacyWidth] of [
    [sm, 200],
    [md, 400],
    [lg, 800],
  ] as const) {
    if (!url) continue;

    // Oxy Files uses wider WebP variants and does not upscale small originals.
    // Older media has fixed-size thumbnails with no variant parameter.
    const variant = /[?&]variant=w(320|640|1280)(?:[&#]|$)/.exec(url);
    const width = variant ? Math.min(Number(variant[1]), originalWidth) : legacyWidth;
    if (!candidates.has(width)) candidates.set(width, url);
  }

  return {
    src,
    srcSet:
      candidates.size > 1
        ? [...candidates].map(([width, url]) => `${url} ${width}w`).join(', ')
        : undefined,
  };
}
