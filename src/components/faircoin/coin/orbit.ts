import { ease } from './circulation';
import { exchangeAt, passageAt, type ExchangeLayout } from './exchange';

export const turn = 2 * Math.PI;

// A continuous path in three dimensions. The two sides of the crossing
// are separated in depth, even when they line up exactly on the screen.
export function orbitPoint(u: number) {
  return { x: Math.sin(u), y: 0.44 * Math.sin(2 * u), z: 0.48 * Math.cos(u) };
}

export function orbitAt(
  through: number,
  reading: number,
  width: number,
  height: number,
  layout: ExchangeLayout,
) {
  const focus = passageAt(through, width, height);
  const emerge = ease(through, 0.45, 0.62);
  // Clear the text column before the invitation reaches the loop’s lower turn.
  const wide = typeof layout === 'object';
  const align = ease(reading, 0, wide ? 0.48 : 0.74);
  const start =
    Math.min(0.71 * (focus.radius - Math.hypot(focus.x, focus.y)), 0.41 * width, 0.48 * height) *
    emerge;
  const end = wide
    ? Math.min(layout.width / 2.4, 0.41 * height)
    : Math.min(0.374 * width, 0.19 * height);
  const size = start + (end - start) * align;
  const x = wide ? layout.x * align : 0;
  const y = wide ? 0 : 0.253 * height * align;
  const z = -2 * height;
  const roll = 0.4 + 0.68 * (1 - ease(through, 0.49, 1)) - 0.22 * Math.sin(Math.PI * align);
  const phase = 0.32 + 2.05 * (through - 1) + 1.4 * (reading - 1);
  return { size, x, y, z, roll, phase };
}

export function orbitCoin(orbit: ReturnType<typeof orbitAt>, index: number) {
  const { x, y, z, size, roll, phase } = orbit;
  const u = phase + (index * turn) / 4;
  const point = orbitPoint(u);
  const near = Math.cos(u);
  return {
    x: x + size * (Math.cos(roll) * point.x - Math.sin(roll) * point.y),
    y: y + size * (Math.sin(roll) * point.x + Math.cos(roll) * point.y),
    // Clear the outside edge on the steep turns while staying behind the front crossing.
    z: z + size * (point.z + 0.45),
    size: size * (0.216 + 0.079 * near),
    pitch: -0.24 + 0.38 * Math.sin(2 * u),
    yaw: 0.73 * Math.sin(u + 0.24),
    roll: -0.12 + 0.42 * Math.sin(u * 2 + phase),
    light: 0.95 + 0.2 * near,
  };
}

// Each chapter has its own scroll track. Reuse four of the original
// nine coins only once both stacks have dropped below the viewport.
export function timelineAt(
  progress: number,
  width: number,
  height: number,
  layout: ExchangeLayout,
) {
  const t = progress * 3;
  const frame = exchangeAt(Math.min(1, t / 2), width, height, layout);
  const orbit = orbitAt(Math.min(1, Math.max(0, t - 1)), Math.max(0, t - 2), width, height, layout);
  if (orbit.size > 0) {
    for (let i = 0; i < 4; i++) frame.pieces[i] = orbitCoin(orbit, i);
  }
  return { ...frame, orbit };
}
