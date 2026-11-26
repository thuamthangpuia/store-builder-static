'use client';

import { useState } from 'react';
import { axisMoney, dayLabel, labelledDays, niceTicks } from '@/lib/chart';
import { money } from '@/lib/format';

type Day = { day: string; revenue: number; orders: number };

/**
 * Daily sales as bars, with ₹ gridlines and a few dates. Hover a bar (or
 * focus the chart and use the arrow keys) for the day's total and orders;
 * screen readers get the same numbers as a table.
 */
export function SalesChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(0, ...days.map((d) => d.revenue)));
  const top = Math.max(ticks.at(-1)!, 1);
  const labels = labelledDays(days.length);
  const at = (i: number) => `${((i + 0.5) / days.length) * 100}%`;
  // Keep edge labels inside the plot: shift by how far along they are.
  const shift = (i: number) =>
    `translateX(-${(i / Math.max(days.length - 1, 1)) * 100}%)`;
  const shown = active === null ? null : days[active];

  function onKey(e: React.KeyboardEvent) {
    const last = days.length - 1;
    const keys: Record<string, number> = {
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      Home: 0,
      End: last,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    setActive(keys[e.key]!);
  }

  return (
    <div className="sales-chart">
      <div
        className="chart-plot"
        tabIndex={0}
        role="group"
        aria-label="Daily sales chart. Use the arrow keys to read each day."
        onKeyDown={onKey}
        onFocus={() => setActive((a) => a ?? days.length - 1)}
        onBlur={() => setActive(null)}
        onMouseLeave={(e) => {
          if (document.activeElement !== e.currentTarget) setActive(null);
        }}
      >
        {ticks.map((t) => (
          <div
            key={t}
            className="chart-grid"
            style={{ bottom: `${(t / top) * 100}%` }}
            aria-hidden="true"
          >
            <span>{axisMoney(t)}</span>
          </div>
        ))}
        <div className="chart-bars" aria-hidden="true">
          {days.map((d, i) => (
            <div
              key={d.day}
              className={`chart-col${active === i ? ' active' : ''}`}
              onMouseEnter={() => setActive(i)}
            >
              <div
                className="bar"
                style={{ height: `${(d.revenue / top) * 100}%` }}
              />
            </div>
          ))}
        </div>
        {shown && (
          <div
            className="chart-tip"
            style={{ left: at(active!), transform: shift(active!) }}
            aria-live="polite"
          >
            <strong>{dayLabel(shown.day)}</strong>
            <br />
            {money(shown.revenue)} · {shown.orders} order
            {shown.orders === 1 ? '' : 's'}
          </div>
        )}
      </div>
      <div className="chart-dates" aria-hidden="true">
        {labels.map((i) => (
          <span key={i} style={{ left: at(i), transform: shift(i) }}>
            {i === days.length - 1 ? 'Today' : dayLabel(days[i]!.day)}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Daily sales, last {days.length} days</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Sales</th>
            <th>Orders</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{dayLabel(d.day)}</td>
              <td>{money(d.revenue)}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
