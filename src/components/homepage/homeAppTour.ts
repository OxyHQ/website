import { featuredApps } from './homeProducts';

// Scroll distances are in svh. Leave a short hold on both sides of each
// action so a swipe never has to compete with the content inside the phone.
export const tourTravel = featuredApps.reduce((sum, app) => sum + app.travel, 0);

// 4 svh on either side of the boundary absorbs small reversals on trackpads.
// Both screens are resting here. Direct links land past this zone.
const tolerance = 4 / tourTravel;

export const chapters = featuredApps.map(({ travel }, index) => {
  const start = featuredApps.slice(0, index).reduce((sum, app) => sum + app.travel, 0);
  return {
    start: start / tourTravel,
    anchor: (start + (index ? 7 : 0)) / tourTravel,
    from: (start + (index ? 14 : 6)) / tourTravel,
    to: (start + travel - 14) / tourTravel,
    end: (start + travel) / tourTravel,
  };
});

export function activeChapter(progress: number, previous?: number) {
  if (previous !== undefined) {
    const { start, end } = chapters[previous];
    if (progress >= start - tolerance && progress <= end + tolerance) return previous;
  }
  const next = chapters.findIndex(({ end }) => progress < end);
  return next === -1 ? chapters.length - 1 : next;
}
