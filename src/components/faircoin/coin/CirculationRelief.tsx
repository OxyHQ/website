import { useId, useLayoutEffect, useRef } from 'react';
import type { MotionValue } from 'framer-motion';
import { CoinRelief } from './CoinRelief';
import { coins } from './circulation';
import { measureExchangeLayout, type ExchangeLayout } from './exchange';
import { orbitAt, orbitCoin, orbitPoint, timelineAt, turn } from './orbit';
import { finish } from './coinDesign';

const curve =
  Array.from({ length: 128 }, (_, i) => {
    const p = orbitPoint((i * turn) / 128);
    return `${i ? 'L' : 'M'}${(p.x * 100).toFixed(2)} ${(-p.y * 100).toFixed(2)}`;
  }).join('') + 'Z';

function ribbonTransform(
  { x, y, size, roll }: ReturnType<typeof orbitAt>,
  width: number,
  height: number,
) {
  return `translate(${width / 2 + x} ${height / 2 - y}) rotate(${(-roll * 180) / Math.PI}) scale(${size / 100})`;
}

function SilverLoop({ transform }: { transform: string }) {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id} x2=".35" y2="1">
          <stop stopColor={finish.rim} />
          <stop offset=".24" stopColor="white" />
          <stop offset=".5" stopColor={finish.deep} />
          <stop offset=".78" stopColor="white" />
          <stop offset="1" stopColor={finish.rim} />
        </linearGradient>
      </defs>
      <path d={curve} transform={transform} fill="none" stroke={`url(#${id})`} strokeWidth={20} />
    </>
  );
}

export function StillOrbit() {
  const orbit = { ...orbitAt(1, 1, 504, 400, 'still'), x: 0, y: 0, size: 190 };
  return (
    <svg viewBox="0 0 504 400" className="currency-still-orbit" aria-hidden="true">
      <SilverLoop transform={ribbonTransform(orbit, 504, 400)} />
      {[2, 1, 3, 0].map((i) => {
        const { x, y, size, roll } = orbitCoin(orbit, i);
        return (
          <g
            key={i}
            transform={`translate(${252 + x} ${200 - y}) rotate(${(-roll * 180) / Math.PI})`}
          >
            <svg x={-size} y={-size} width={2 * size} height={2 * size} aria-hidden="true">
              <CoinRelief />
            </svg>
          </g>
        );
      })}
    </svg>
  );
}

// Project the same meshes onto one SVG die, including the passage through
// the slot. The drawn edge recedes as the last coin turns towards us.
function projection(t: number, width: number, height: number, layout: ExchangeLayout) {
  const { orbit, pieces } = timelineAt(t, width, height, layout);
  const ribbon = ribbonTransform(orbit, width, height);
  const discs = pieces
    .sort((a, b) => a.z - b.z)
    .map(({ x, y, pitch, yaw, size, roll }) => {
      const a = size * Math.cos(yaw);
      const b = -size * Math.sin(pitch) * Math.sin(yaw);
      const d = size * Math.cos(pitch);
      return {
        matrix: `matrix(${a} ${b} 0 ${d} ${width / 2 + x} ${height / 2 - y}) rotate(${(-roll * 180) / Math.PI})`,
        edge: 0.24 * size * Math.abs(Math.sin(pitch)),
      };
    });
  return { ribbon, discs };
}

const resting = projection(1 / 3, 504, 464, 'still');
export default function CirculationRelief({
  progress,
  still,
}: {
  progress: MotionValue<number>;
  still: boolean;
}) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const root = svg.current;
    if (!root) return;
    const faces = root.querySelectorAll<SVGGElement>(':scope > g > g');
    const ribbon = root.querySelector(':scope > path');
    const canvas = root.parentElement?.previousElementSibling;
    let layout: ExchangeLayout = 'still';
    let width = 0;
    let height = 0;
    const update = () => {
      if (!width || !height || canvas?.hasAttribute('data-ready')) return;
      const pose = still ? resting : projection(progress.get(), width, height, layout);
      ribbon?.setAttribute('transform', pose.ribbon);
      pose.discs.forEach(({ matrix, edge }, index) => {
        const face = faces[index];
        face.setAttribute('transform', matrix);
        face.nextElementSibling?.setAttribute('y', String(edge));
      });
    };
    const resize = new ResizeObserver(() => {
      width = root.clientWidth;
      height = root.clientHeight;
      if (!still && width) layout = measureExchangeLayout(root, width);
      root.setAttribute('viewBox', still ? '0 0 504 464' : `0 0 ${width} ${height}`);
      update();
    });
    resize.observe(root);
    canvas?.addEventListener('webglcontextlost', update);
    const unsubscribe = progress.on('change', update);
    return () => {
      resize.disconnect();
      unsubscribe();
      canvas?.removeEventListener('webglcontextlost', update);
    };
  }, [progress, still]);
  return (
    <svg ref={svg} className="size-full" viewBox="0 0 504 464" aria-hidden="true">
      <defs>
        <g id={id} transform="translate(-1.0625 -1.0625)">
          <svg aria-hidden="true" width="2.125" height="2.125">
            <CoinRelief />
          </svg>
        </g>
      </defs>
      <SilverLoop transform={resting.ribbon} />
      {coins.map((index) => (
        <g key={index}>
          <g id={`${id}-${index}`} transform={resting.discs[index].matrix}>
            <use href={`#${id}`} />
          </g>
          <use
            href={`#${id}-${index}`}
            y={resting.discs[index].edge}
            style={{ filter: 'brightness(.62)' }}
          />
          <use href={`#${id}-${index}`} />
        </g>
      ))}
    </svg>
  );
}
