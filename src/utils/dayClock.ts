import type { FastRecord, FoodCategory, FoodEntry } from '@/types';
import { dateOf, minuteOfDay, shiftDateKey } from './date';
import { plateOf, type PlatePiece } from './plate';

const DAY_MIN = 1440;
/** the hand moves in steps of 5 minutes */
const STEP = 5;
/** the last place of the hand; it stands for the end of the day */
export const LAST_MINUTE = DAY_MIN - STEP;

/** Place on the 24-hour dial: midnight on top, clockwise, degrees. */
export function angleOf(minute: number): number {
  return (minute / DAY_MIN) * 360;
}

/** The minute under a finger at (x, y) from the centre (y grows downwards). 0…1435. */
export function minuteAt(x: number, y: number): number {
  const turn = Math.atan2(x, -y) / (2 * Math.PI);
  const minute = Math.round(((turn + 1) % 1) * (DAY_MIN / STEP)) * STEP;
  // Just before midnight rounds up to the next day; the hand stays on this one.
  return Math.min(minute, LAST_MINUTE);
}

/** Is a finger at (x, y) from the centre on the ring? The middle and the corners around it leave the page to scroll. */
export function onRing(x: number, y: number, radius: number): boolean {
  const away = Math.hypot(x, y);
  return away > radius - 32 && away < radius + 26;
}

/** Has the hand reached this minute? */
export function passed(minute: number, hand: number): boolean {
  return minute <= hand || hand >= LAST_MINUTE;
}

export function kcalUntil(entries: FoodEntry[], minute: number): number {
  return entries.reduce((sum, e) => (passed(minuteOfDay(e.timeIso), minute) ? sum + e.n.kcal : sum), 0);
}

/** foods logged within this many minutes of the first one are one meal */
const MEAL_MIN = 60;

export interface DialMeal extends PlatePiece {
  minute: number;
}

/** One picture for each time of eating: at its first food, showing the group with the most calories. */
export function mealsOnDial(entries: FoodEntry[], categoryOf: (e: FoodEntry) => FoodCategory): DialMeal[] {
  const groups: { minute: number; entries: FoodEntry[] }[] = [];
  for (const e of [...entries].sort((a, b) => minuteOfDay(a.timeIso) - minuteOfDay(b.timeIso))) {
    const minute = minuteOfDay(e.timeIso);
    const last = groups[groups.length - 1];
    if (last && minute - last.minute < MEAL_MIN) last.entries.push(e);
    else groups.push({ minute, entries: [e] });
  }
  return groups.map((g) => {
    const { pieces, glasses } = plateOf(g.entries, categoryOf);
    return { minute: g.minute, key: (pieces[0] ?? glasses[0]).key, kcal: g.entries.reduce((sum, e) => sum + e.n.kcal, 0), entries: g.entries };
  });
}

/** The fasting part of the day in minutes; a running fast ends now. */
export function fastArcs(fasts: FastRecord[], dateKey: string, now: Date): { from: number; to: number }[] {
  const start = dateOf(dateKey).getTime();
  const end = dateOf(shiftDateKey(dateKey, 1)).getTime();
  const minute = (ms: number) => (ms >= end ? DAY_MIN : ms <= start ? 0 : minuteOfDay(new Date(ms).toISOString()));
  return fasts
    .map((f) => ({ from: minute(new Date(f.startIso).getTime()), to: minute(f.endIso ? new Date(f.endIso).getTime() : now.getTime()) }))
    .filter((a) => a.to > a.from);
}

export type ClockNote = { kind: 'fasting'; minutes: number; goalHours: number } | { kind: 'window'; minutes: number } | null;

/** One sentence under the dial, only for today: how long the fast has run, or how much of the eating window is left. */
export function clockNote({ isToday, active, entries, goalHours, now }: { isToday: boolean; active: FastRecord | null; entries: FoodEntry[]; goalHours: number; now: Date }): ClockNote {
  if (!isToday) return null;
  if (active) return { kind: 'fasting', minutes: Math.max(0, Math.floor((now.getTime() - new Date(active.startIso).getTime()) / 60000)), goalHours: active.goalHours };
  if (entries.length === 0) return null;
  const first = Math.min(...entries.map((e) => new Date(e.timeIso).getTime()));
  const minutes = Math.floor((first + (24 - goalHours) * 3600000 - now.getTime()) / 60000);
  return minutes > 0 ? { kind: 'window', minutes } : null;
}
