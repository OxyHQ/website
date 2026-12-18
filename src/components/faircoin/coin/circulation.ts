// Positions in coin radii, seen from a slightly elevated orthographic camera.
// Sample the same path in either direction, even when a scroll skips frames.
export const coins = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const rise = 0.255;
const paid = 4;
const flight = 0.112;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
export function ease(t: number, start: number, end: number) {
  const x = clamp((t - start) / (end - start));
  return x * x * (3 - 2 * x);
}

// A single small rebound, proportional to the impact velocity.
function settle(t: number) {
  const u = clamp(t / 0.018);
  return 0.045 * 4 * u * (1 - u);
}

export function stageAt(t: number) {
  const open = ease(t, 0.535, 0.735);
  const tilt = 0.43 + 0.16 * ease(t, 0.2, 0.56) + 0.13 * open;
  const size = 1.38 - 0.2 * ease(t, 0.27, 0.54) - 0.18 * open;
  const floor = -1.45 + 0.62 * ease(t, 0.64, 1);
  return { t, open, tilt, size, floor };
}

export function coinAt({ t, open, tilt, size, floor }: ReturnType<typeof stageAt>, index: number) {
  // Mint order for arrivals, last in first out for the payment.
  const order = coins.length - 1 - index;
  const impact = 0.303 + index * 0.0305;
  const remaining = clamp((impact - t) / 0.181);
  const height = 5.15 * remaining * (2 - remaining);
  const release = 0.595 + order * 0.085;
  const pass = order < paid ? clamp((t - release) / flight) : 0;
  const arc = 4 * pass * (1 - pass);
  const shift = ease(pass, 0.03, 0.8);
  const direction = index % 2 === 0 ? -1 : 1;
  const turn = ease(remaining, 0, 0.43);
  const level = rise * (index + (order - index) * pass);
  const lift =
    height +
    settle(t - impact) +
    arc * (1.55 - 0.054 * order) +
    (order < paid ? settle(t - release - flight) : 0);
  const x = -1.16 * open + 2.32 * shift + direction * (0.68 + 0.18 * (index % 3)) * turn;
  const y = floor + size * ((level + 0.126) * Math.cos(tilt) + lift);
  return {
    x,
    y,
    z: y * Math.tan(tilt),
    size,
    pitch: tilt - Math.PI / 2 + turn * (0.86 + 0.16 * Math.sin(index * 4)) + arc * 0.62,
    yaw: direction * (0.46 * turn + 0.36 * arc),
    roll: 0.11 * Math.sin(index * 2) + direction * (turn * 1.55 + pass * Math.PI),
    light: 0.6 + 0.53 * Math.max(ease(lift, 0, 0.8), level / (rise * 8), shift),
  };
}

// The top coin on the receiving stack is the last payment to land.
export const lastPayment = coins.length - paid;
