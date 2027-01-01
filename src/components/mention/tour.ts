import { transform } from 'framer-motion';

// One unit is 250svh, keeping the original pen and feed timing independent
// of the length of the rest of the tour.
export const TRAVEL = 250;
export const TOUR_LENGTH = 4;
export const chapters = [
  { name: 'watch', start: 0.94, end: 1.35, anchor: 1.23 },
  { name: 'gemies', start: 1.35, end: 1.78, anchor: 1.69 },
  { name: 'translate', start: 1.78, end: 2.2, anchor: 2.11 },
  { name: 'collab', start: 2.2, end: 2.66, anchor: 2.58 },
  { name: 'beyond', start: 2.66, end: 3.1, anchor: 3 },
  { name: 'clips', start: 3.1, end: 3.53, anchor: 3.25 },
] as const;

export function smoothStep(start: number, end: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

// A scroll gesture chooses an action. Each action has a complete, readable
// resting frame, including a preview before opening Watch and the second clip.
const stops = [
  [0.905, 0.98],
  [1.01, chapters[0].anchor],
  ...chapters.slice(1).map(({ start, anchor }) => [start, anchor]),
  [3.31, 3.44],
];

export function tourDestination(input: number, last: number) {
  if (input < 0.89 || input >= 3.44) return input;
  for (let i = stops.length - 1; i >= 0; i--) {
    const [trigger, rest] = stops[i];
    // Don't restart the action on a small trackpad reversal at the threshold.
    if (input >= trigger || (last === rest && input >= trigger - 0.012)) return rest;
  }
  return input;
}

// Positions on the artwork timeline and time in ms. One reversible playhead
// controls the phone, its contents, the captions and the surrounding light.
// Extra time on the original post and on the invitation makes the edits legible.
const cues = [
  [0.9, 0],
  [0.98, 360],
  [1, 420],
  [1.13, 900],
  [1.23, 990],
  [1.33, 1040],
  [1.45, 1470],
  [1.51, 1700],
  [1.67, 2380],
  [1.69, 2420],
  [1.745, 2480],
  [1.865, 2840],
  [1.93, 3180],
  [2.06, 3540],
  [2.11, 3600],
  [2.16, 3650],
  [2.245, 3990],
  [2.36, 4430],
  [2.39, 4590],
  [2.445, 4780],
  [2.545, 5150],
  [2.58, 5240],
  [2.66, 5310],
  [2.755, 5660],
  [2.85, 6070],
  [3, 6480],
  [3.06, 6530],
  [3.2, 7020],
  [3.25, 7130],
  [3.285, 7180],
  [3.44, 7680],
];
const positions = cues.map(([position]) => position);
const times = cues.map(([, ms]) => ms);
export const toTime = transform(positions, times, { clamp: false });
const toPosition = transform(times, positions, { clamp: false });

// Fast swipes can pass several cues in one frame. Chase the latest intent
// without a queue, spring overshoot, or a burst of catch-up on tab restore.
export function advanceTour(current: number, target: number, input: number, delta: number) {
  const direction = Math.sign(target - current);
  const now = toTime(current);
  const remaining = Math.abs(toTime(target) - now);
  const behind = Math.max(0, (input - current) * direction - 0.1);
  const speed = 1 + Math.min(4, behind * 9) + Math.max(0, remaining - 1650) / 300;
  const step = Math.min(40, delta) * speed;
  return step >= remaining ? target : toPosition(now + step * direction);
}
