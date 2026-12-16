import { readFileSync } from 'node:fs';
import { newsroomFirstPaintLogo } from './newsroom-first-paint-theme';

/** The first-paint logo the build inlines, read from `public/`. */
export const NEWSROOM_FIRST_PAINT_LOGO = newsroomFirstPaintLogo(
  readFileSync(new URL('../public/logo-mark.svg', import.meta.url), 'utf8'),
);
