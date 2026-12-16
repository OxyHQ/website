import { useState } from 'react';
import type { UptimeDay } from '../../api/hooks';
import { STATUS_DOT, STATUS_LABEL } from '../../lib/statusTheme';

const dailyDate = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function dateLabel(day: UptimeDay): string {
  return dailyDate.format(new Date(`${day.date}T00:00:00Z`));
}

function reading(day: UptimeDay) {
  const details =
    day.status === 'no-data'
      ? 'No data'
      : `${STATUS_LABEL[day.status]}${day.uptimePct == null ? '' : ` · ${day.uptimePct}% uptime`}`;
  return `${dateLabel(day)} · ${details}`;
}

/**
 * One tab stop per service. A native range handles keys and touch, with a
 * pointer preview for desktop. A missing day has its own explicit reading.
 */
export default function UptimeBar({ days, name }: { days: UptimeDay[]; name: string }) {
  const [selected, setSelected] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const [focused, setFocused] = useState(false);
  if (days.length === 0) return null;

  const latest = days.length - 1;
  const current = days.findIndex((day) => day.date === (preview ?? selected));
  const index = current < 0 ? latest : current;
  const active = focused || preview !== undefined || selected !== undefined;
  const summary = reading(days[index]);
  const label = `${name} · ${days.length}-day uptime history`;

  return (
    <div>
      <div className="status-history-track">
        {days.map((day, i) => (
          <span
            key={day.date}
            aria-hidden="true"
            data-status={day.status}
            data-current={active && index === i ? '' : undefined}
            className={day.status === 'no-data' ? STATUS_DOT.unknown : STATUS_DOT[day.status]}
          />
        ))}
        <input
          type="range"
          min={0}
          max={latest}
          step={1}
          value={index}
          aria-label={label}
          aria-valuetext={summary}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={() => setPreview(undefined)}
          onPointerMove={(event) => {
            if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
            const box = event.currentTarget.getBoundingClientRect();
            const position = (event.clientX - box.left) / box.width;
            setPreview(
              days[Math.max(0, Math.min(latest, Math.floor(position * days.length)))].date,
            );
          }}
          onPointerLeave={() => setPreview(undefined)}
          onChange={(event) => {
            setSelected(days[event.currentTarget.valueAsNumber].date);
            setPreview(undefined);
          }}
        />
      </div>
      <p className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {active ? (
          summary
        ) : (
          <>
            <span>{dateLabel(days[0])}</span>
            <span>
              {days.every((day) => day.status === 'no-data') ? 'No data' : 'Daily uptime'}
            </span>
            <span>{dateLabel(days[latest])}</span>
          </>
        )}
      </p>
    </div>
  );
}
