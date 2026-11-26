/**
 * Axis lines from 0 for a bar chart: a round step (1, 2 or 5 × 10ⁿ) so that
 * about `count` steps cover `max`. The last tick is the chart's top.
 */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Which of `n` days get a date label: every `every` days, counted back from today (the last). */
export function labelledDays(n: number, every = 7): number[] {
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i -= every) out.unshift(i);
  return out;
}

const compact = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** Paise as a short axis label: ₹500, ₹1.5K, ₹2L. */
export function axisMoney(paise: number): string {
  return compact.format(paise / 100);
}

/** "2026-11-08" as "8 Nov". */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}
