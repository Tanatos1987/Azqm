import { expect, test } from '@jest/globals';
import type { DaySummary, UserProfile } from '@/types';
import { emptyNutrients } from '@/data/nutrients';
import { monthShort } from './date';
import { activityRows, dayRows } from './exportRows';
import type { ActivityEntry } from './movement';
import { movementChart } from './movementChart';

const profile: UserProfile = { sex: 'female', age: 35, heightCm: 168, weightKg: 71, targetWeightKg: null, activity: 'light', goal: 'maintain' };
const act = (date: string, kcal = 198.8, steps = 0): ActivityEntry => ({ id: 1, date, startIso: new Date(`${date}T18:10:00`).toISOString(), activityId: 'bike', tempo: 'easy', minutes: 35, kcal, steps });

test('seven days, today last, empty days stay empty', () => {
  const c = movementChart('days', new Map([['2026-12-29', 8420], ['2026-12-23', 1000], ['2026-12-22', 9999]]), [act('2026-12-29')], '2026-12-29', profile);
  expect(c.map((p) => p.label)).toEqual(['Ср', 'Чт', 'Пт', 'Сб', 'Нд', 'Пн', 'Вт']);
  expect(c.map((p) => p.steps)).toEqual([1000, 0, 0, 0, 0, 0, 8420]);
  expect(c[6].burned).toBe(428);
});

test('weeks and months are the average of the days that have data', () => {
  const steps = new Map([['2026-12-29', 9000], ['2026-12-28', 6000], ['2026-11-05', 4000]]);
  const weeks = movementChart('weeks', steps, [], '2026-12-29', profile);
  expect(weeks).toHaveLength(8);
  expect(weeks[7]).toMatchObject({ label: '23.12', steps: 7500 });
  expect(weeks[6].steps).toBe(0);
  expect(weeks[0]).toMatchObject({ label: '4.11', steps: 4000 });
  const months = movementChart('months', steps, [], '2026-12-29', profile);
  expect(months.map((m) => m.label)).toEqual(['юли', 'авг', 'сеп', 'окт', 'ное', 'дек']);
  expect(months.map((m) => m.steps)).toEqual([0, 0, 0, 0, 4000, 7500]);
});

test('months over New Year, seen from the 31st', () => {
  const months = movementChart('months', new Map([['2026-12-31', 5000]]), [], '2027-03-31', profile);
  expect(months.map((m) => m.label)).toEqual(['окт', 'ное', 'дек', 'яну', 'фев', 'мар']);
  expect(months[2].steps).toBe(5000);
});

test('every month has its own short name in every language', () => {
  for (const lang of ['bg', 'en', 'de', 'es', 'fr', 'it', 'ru', 'tr'] as const) {
    const names = Array.from({ length: 12 }, (_, i) => monthShort(`2026-${String(i + 1).padStart(2, '0')}-01`, lang));
    expect([lang, new Set(names).size]).toEqual([lang, 12]);
  }
});

test('the sheet of activities', () => {
  const rows = activityRows([act('2026-12-29')]);
  expect(rows[0]).toHaveLength(7);
  expect(rows[1]).toEqual(['2026-12-29', '18:10', 'Велосипед', 'Спокойно', 35, 199, 0]);
});

test('days with movement but no food are in the export too', () => {
  const food: DaySummary = { date: '2026-12-28', entries: 3, kcalWithMicros: 1800, n: { ...emptyNutrients(), kcal: 1800 } };
  const rows = dayRows([food], new Map([['2026-12-28', 500]]), new Map([['2026-12-29', 8420]]), [act('2026-12-29')], profile);
  expect(rows).toHaveLength(3);
  expect(rows[0].slice(-2)).toEqual(['Крачки', 'Изгорени от движение (ккал)']);
  expect([rows[1][0], rows[1][1], rows[1][2], rows[1].at(-3), rows[1].at(-2), rows[1].at(-1)]).toEqual(['2026-12-28', 3, 1800, 500, null, null]);
  expect([rows[2][0], rows[2][1], rows[2].at(-2), rows[2].at(-1)]).toEqual(['2026-12-29', 0, 8420, 428]);
});
