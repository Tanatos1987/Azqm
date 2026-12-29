/** Rows of the Excel sheets „По дни“ and „Движение“ (src/utils/export.ts puts the workbook together). */
import type { DaySummary, UserProfile } from '@/types';
import { getActivity, tempoLabel } from '@/data/activities';
import { netCarbsOf } from '@/data/nutrients';
import { tr } from '@/i18n';
import { formatTime } from './date';
import { dayMovement, type ActivityEntry } from './movement';
import type { Cell } from './xlsx';

const r = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

/** One row per day with food or movement; a day without a record of movement has empty cells there, not zeros. */
export function dayRows(days: DaySummary[], waterByDay: Map<string, number>, steps: Map<string, number>, activities: ActivityEntry[], profile: UserProfile | null): Cell[][] {
  const food = new Map(days.map((d) => [d.date, d]));
  const dates = [...new Set([...food.keys(), ...steps.keys(), ...activities.map((a) => a.date)])].sort();
  return [
    [
      tr('Дата', 'Date'),
      tr('Записи', 'Entries'),
      tr('Калории', 'Calories'),
      tr('Протеин (г)', 'Protein (g)'),
      tr('Мазнини (г)', 'Fat (g)'),
      tr('Въглехидрати (г)', 'Carbs (g)'),
      tr('Нетни въгл. (г)', 'Net carbs (g)'),
      tr('Фибри (г)', 'Fiber (g)'),
      tr('Натрий (мг)', 'Sodium (mg)'),
      tr('Вода (мл)', 'Water (ml)'),
      tr('Крачки', 'Steps'),
      tr('Изгорени от движение (ккал)', 'Burned by moving (kcal)'),
    ],
    ...dates.map((date): Cell[] => {
      const d = food.get(date);
      const done = activities.filter((a) => a.date === date);
      const n = d?.n;
      return [
        date,
        d?.entries ?? 0,
        ...(n ? [r(n.kcal, 0), r(n.protein), r(n.fat), r(n.carbs), r(netCarbsOf(n)), r(n.fiber), r(n.sodium, 0)] : Array<Cell>(7).fill(null)),
        waterByDay.get(date) ?? 0,
        steps.get(date) ?? null,
        steps.has(date) || done.length > 0 ? dayMovement(steps.get(date) ?? 0, done, profile).burned : null,
      ];
    }),
  ];
}

export function activityRows(activities: ActivityEntry[]): Cell[][] {
  return [
    [tr('Дата', 'Date'), tr('Час', 'Time'), tr('Дейност', 'Activity'), tr('Темпо', 'Pace'), tr('Минути', 'Minutes'), tr('Калории', 'Calories'), tr('Крачки', 'Steps')],
    ...activities.map((a) => [a.date, formatTime(a.startIso), getActivity(a.activityId)?.label ?? a.activityId, tempoLabel(a.tempo), r(a.minutes, 0), r(a.kcal, 0), a.steps]),
  ];
}
