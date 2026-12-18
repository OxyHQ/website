import { coinAt, coins, ease, lastPayment, stageAt } from './circulation';
import { slotShape } from './coinDesign';

const angle = (slotShape.angle * Math.PI) / 180;
// Centre of the upper slot after levelling its long axis.
const slotX = slotShape.dy * Math.sin(angle) - slotShape.dx * Math.cos(angle);
const slotY = slotShape.dy * Math.cos(angle) + slotShape.dx * Math.sin(angle);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const exchangeWideQuery = '(min-width: 52rem)';
export type ExchangeLayout = 'compact' | 'still' | { width: number; x: number };

// The stacks and the final loop share the invitation’s second grid track.
// Measure the rendered layout on resize, leaving the full canvas for the dive.
export function exchangeColumn(width: number, inset: number, gap: number) {
  const track = (width - 2 * inset - gap) / 2;
  return { width: track, x: (track + gap) / 2 };
}

export function measureExchangeLayout(element: Element, width: number): ExchangeLayout {
  const invitation = element.closest('.circulation')?.querySelector('.currency-project');
  if (!invitation || !window.matchMedia(exchangeWideQuery).matches) return 'compact';
  const style = getComputedStyle(invitation);
  return exchangeColumn(width, parseFloat(style.paddingRight), parseFloat(style.columnGap));
}

// World units are CSS pixels. Keeping the viewport fixed lets us follow
// the original mesh right through the bevel without scaling a canvas.
export function exchangeAt(
  progress: number,
  width: number,
  height: number,
  layout: ExchangeLayout,
) {
  const stage = stageAt(Math.min(1, progress * 2));
  const t = Math.max(0, 2 * progress - 1);
  const frameWidth =
    typeof layout === 'object' ? layout.width : layout === 'compact' ? width * 0.92 : width;
  const frameHeight = layout === 'compact' ? Math.min(0.46 * height, width * 1.05) : height;
  const unit = Math.min(frameWidth / 5.04, frameHeight / 4.64);
  const originX = typeof layout === 'object' ? layout.x : 0;
  const originY = layout === 'compact' ? (height - frameHeight) / 2 - 54 : 0;
  const lift = ease(t, 0, 0.24);
  const face = ease(t, 0.1, 0.49);
  const level = ease(t, 0.39, 0.83);
  const focus = passageAt(t, width, height, unit);
  const drop = ease(t, 0.035, 0.39) * (height + unit * 3);
  const floor = originY + stage.floor * unit - drop;
  const pieces = coins.map((i) => {
    const p = coinAt(stage, i);
    const x = originX + p.x * unit;
    const y = originY + p.y * unit;
    const z = p.z * unit;
    if (i !== lastPayment || t === 0) {
      return { ...p, x, y: y - drop, z, size: p.size * unit };
    }
    // Lift along the stack normal before turning. This particular coin
    // made a half turn on the way over, so its lower slot now faces up.
    return {
      ...p,
      x: mix(x, 0, focus.centre) + focus.x,
      y: mix(y + lift * unit * 0.95, 0, focus.centre) + focus.y,
      z: z + 2 * unit * lift,
      size: focus.radius,
      pitch: p.pitch * (1 - face),
      yaw: -0.56 * Math.sin(Math.PI * face),
      roll: mix(p.roll, Math.PI + 0.17, face) - (0.17 + angle) * level,
      light: mix(p.light, 1.06, face),
    };
  });
  return { pieces, unit, originX, floor, stage };
}

export function passageAt(t: number, width: number, height: number, unit = 0) {
  const centre = ease(t, 0.11, 0.445);
  const dive = ease(t, 0.4, 1);
  const portrait = 0.405 * Math.min(width, height);
  // Frame even very wide and very tall screens inside the straight part
  // of the slot, with a small safety margin for antialiasing.
  const exit =
    1.09 * Math.max(height / slotShape.height, width / (slotShape.width - 2 * slotShape.corner));
  const radius = mix(unit, portrait, centre) * (exit / portrait) ** dive;
  const aim = ease(t, 0.43, 0.71);
  return { centre, radius, x: -radius * slotX * aim, y: -radius * slotY * aim };
}
