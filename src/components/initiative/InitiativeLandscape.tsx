import type { CSSProperties } from 'react';
import type { InitiativeArea } from '../../data/initiative';

// Four layers of one landscape. Only the foreground and sun move, independently
// of the sticky artwork. The adjacent text carries the full project idea.
function Library() {
  return (
    <>
      <path fill="var(--land-mid)" d="M0 275 Q220 180 600 276V500H0Z" />
      {[95, 145, 452, 520].map((x) => (
        <g key={x} transform={`translate(${x} ${300 + (x % 29)})`}>
          <ellipse cx="0" cy="-70" rx="29" ry={57 + (x % 30)} fill="var(--land-ink)" />
          <path d="M0 0V-84M0-48L-16-71M0-61L14-86" strokeWidth="4" stroke="var(--card)" />
        </g>
      ))}
      <path d="M0 328Q330 269 600 338V500H0Z" fill="var(--land-ink)" />
      <path d="M245 500L292 296H310L390 500" fill="var(--land-sky)" />
      <path d="M184 208H416V310H184Z" fill="var(--card)" />
      <path d="M168 208L300 134L432 208Z" fill="var(--land-ink)" />
      <circle cx="300" cy="178" r="14" fill="var(--card)" />
      <path d="M275 310V260A25 25 0 0 1 325 260V310Z" fill="var(--land-ink)" />
      {[212, 242, 358, 388].map((x) => (
        <rect key={x} x={x - 8} y="230" width="16" height="44" rx="8" fill="var(--area-ink)" />
      ))}
    </>
  );
}

function Fields() {
  return (
    <>
      <path d="M0 332Q280 184 600 228V500H0Z" fill="var(--land-ink)" />
      {[-120, -40, 40, 120, 200, 280, 360, 440, 520, 600].map((x) => (
        <path
          key={x}
          d={`M${x} 510Q${x - 80} 322 540 226`}
          fill="none"
          stroke="var(--land-mid)"
          strokeWidth="17"
        />
      ))}
      <path d="M-20 259Q315 310 526 510H-20Z" fill="var(--area-ink)" />
      {[100, 195, 290].map((x) => (
        <g key={x} transform={`translate(${x} ${370 + (x - 100) * 0.32})`} fill="var(--card)">
          <path d="M0 0Q-9-71 0-177" stroke="var(--card)" strokeWidth="4" fill="none" />
          <path d="M-4-38Q-62-46-59-109Q-3-88-4-38M-2-71Q-5-134 47-152Q52-99-2-71M-1-122Q-51-141-45-192Q4-179-1-122" />
        </g>
      ))}
    </>
  );
}

function Water() {
  return (
    <>
      <path d="M0 298Q258 212 600 300V500H0Z" fill="var(--land-mid)" />
      <path d="M0 347Q200 239 600 344V500H0Z" fill="var(--area-ink)" />
      {[100, 170, 240, 310].map((radius) => (
        <ellipse
          key={radius}
          cx="300"
          cy="351"
          rx={radius}
          ry={radius * 0.3}
          fill="none"
          stroke="var(--card)"
          strokeWidth="3"
        />
      ))}
      <path
        d="M300 104C268 169 208 235 208 265A92 92 0 0 0 392 265C392 224 335 172 300 104Z"
        fill="var(--land-ink)"
      />
      <path
        d="M244 270Q250 316 297 321"
        fill="none"
        stroke="var(--card)"
        strokeLinecap="round"
        strokeWidth="13"
      />
    </>
  );
}

function Coast() {
  return (
    <>
      <path d="M0 255H600V500H0Z" fill="var(--area-ink)" />
      <path d="M0 370Q154 296 305 331T610 312V500H0Z" fill="var(--land-ink)" />
      <path d="M0 245Q100 247 120 310T257 395L397 500H0Z" fill="var(--land-sky)" />
      <path
        d="M0 236Q115 249 132 301T264 381L419 500"
        fill="none"
        stroke="var(--card)"
        strokeWidth="6"
      />
      <g fill="var(--card)">
        <path d="M319 231L377 123V231ZM388 155L425 231H388ZM313 242H430L410 266H334Z" />
        {[211, 276, 381, 489].map((x) => (
          <path key={x} d={`M${x} ${282 + (x % 39)}q21 9 46 0q-20 19-46 0Z`} />
        ))}
      </g>
    </>
  );
}

const scenes = { community: Library, agriculture: Fields, water: Water, environment: Coast };

export default function InitiativeLandscape({ area }: { area: InitiativeArea }) {
  const Scene = scenes[area.id];
  const sunX = area.id === 'environment' ? 162 : 423;
  return (
    <svg
      viewBox="0 0 600 500"
      preserveAspectRatio="xMidYMid slice"
      className="initiative-landscape"
      style={{ '--area-ink': area.color } as CSSProperties}
      aria-hidden="true"
    >
      <rect width="600" height="500" fill="var(--land-sky)" />
      <g className="initiative-sun">
        <circle cx={sunX} cy="167" r="74" fill="var(--card)" />
        <circle cx={sunX} cy="167" r="89" stroke="var(--card)" strokeWidth="1.5" fill="none" />
      </g>
      <path
        d="M0 286V151L121 209L228 174L331 216L460 180L600 198V331Z"
        fill="var(--land-mid)"
        opacity=".6"
      />
      <path d="M0 200Q246 290 600 189V314H0Z" fill="var(--land-mid)" />
      <g className="initiative-foreground">
        <Scene />
      </g>
    </svg>
  );
}
