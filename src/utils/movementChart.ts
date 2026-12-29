import type { UserProfile } from '@/types';
import { monthShort, shiftDateKey, shortDate, weekdayShort } from './date';
import { dayMovement, type ActivityEntry } from './movement';

export type ChartKind = 'days' | 'weeks' | 'months';

export interface MovementPoint {
  label: string;
  steps: number;
  burned: number;
}

const DAYS = 7;
const WEEKS = 8;
const MONTHS = 6;

const pad = (n: number) => String(n).padStart(2, '0');

/** First day of the month `back` months before `day`. */
function monthStart(day: string, back: number): string {
  const [y, m] = day.split('-').map(Number);
  const index = y * 12 + (m - 1) - back;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}-01`;
}

/** The first day the chart shows. */
export function chartFrom(kind: ChartKind, today: string): string {
  if (kind === 'months') return monthStart(today, MONTHS - 1);
  return shiftDateKey(today, 1 - (kind === 'days' ? DAYS : WEEKS * 7));
}

/** Days as they are; weeks (ending today) and months as the average of the days that have something. */
export function movementChart(kind: ChartKind, steps: Map<string, number>, activities: ActivityEntry[], today: string, profile: UserProfile | null): MovementPoint[] {
  const from = chartFrom(kind, today);
  const parts =
    kind === 'days'
      ? Array.from({ length: DAYS }, (_, i) => shiftDateKey(from, i)).map((d) => ({ label: weekdayShort(d), from: d, to: d }))
      : kind === 'weeks'
        ? Array.from({ length: WEEKS }, (_, i) => shiftDateKey(from, i * 7)).map((d) => ({ label: shortDate(d), from: d, to: shiftDateKey(d, 6) }))
        : Array.from({ length: MONTHS }, (_, i) => monthStart(today, MONTHS - 1 - i)).map((d) => ({ label: monthShort(d), from: d, to: `${d.slice(0, 8)}31` }));

  const byDay = new Map<string, ActivityEntry[]>();
  for (const a of activities) byDay.set(a.date, [...(byDay.get(a.date) ?? []), a]);
  const days = [...new Set([...steps.keys(), ...byDay.keys()])].map((date) => ({ date, ...dayMovement(steps.get(date) ?? 0, byDay.get(date) ?? [], profile) }));

  return parts.map((p) => {
    const inside = days.filter((d) => d.date >= p.from && d.date <= p.to);
    const average = (key: 'steps' | 'burned') => {
      const some = inside.filter((d) => d[key] > 0);
      return some.length ? Math.round(some.reduce((sum, d) => sum + d[key], 0) / some.length) : 0;
    };
    return { label: p.label, steps: average('steps'), burned: average('burned') };
  });
}
