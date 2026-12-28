import { beforeEach, describe, expect, test } from '@jest/globals';
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { NewFoodEntry } from '@/types';
import { emptyNutrients } from '@/data/nutrients';
import { minuteOfDay, withTime } from '@/utils/date';
import { copyDay, getEntriesForDate, getRecentFoodIds, insertFoodEntry, updateFoodEntry } from './queries';
import { migrate } from './testDb';

let db: SQLiteDatabase;
beforeEach(async () => {
  db = await migrate(new DatabaseSync(':memory:'));
});

const entry = (foodId: string, date: string, h: number, m = 0): NewFoodEntry => ({
  date,
  timeIso: withTime(date, h, m),
  meal: 'dinner',
  name: foodId,
  source: 'manual',
  grams: 100,
  foodId,
  hasMicros: false,
  n: { ...emptyNutrients(), kcal: 100 },
});

describe('hours in the diary', () => {
  test('a copied day keeps the hour of every meal', async () => {
    await insertFoodEntry(db, entry('egg', '2026-01-05', 8, 15));
    await insertFoodEntry(db, entry('fish', '2026-01-05', 19, 45));
    expect(await copyDay(db, '2026-01-05', '2026-01-06')).toBe(2);
    const copied = await getEntriesForDate(db, '2026-01-06');
    expect(copied.map((e) => [e.foodId, minuteOfDay(e.timeIso), e.n.kcal])).toEqual([
      ['egg', 8 * 60 + 15, 100],
      ['fish', 19 * 60 + 45, 100],
    ]);
    expect(await getEntriesForDate(db, '2026-01-05')).toHaveLength(2);
  });

  test('an edited hour is stored; without one the old hour stays', async () => {
    const id = await insertFoodEntry(db, entry('egg', '2026-01-05', 8));
    const patch = { grams: 50, meal: 'lunch' as const, n: emptyNutrients() };
    await updateFoodEntry(db, id, patch);
    expect(minuteOfDay((await getEntriesForDate(db, '2026-01-05'))[0].timeIso)).toBe(480);
    await updateFoodEntry(db, id, { ...patch, timeIso: withTime('2026-01-05', 13, 20) });
    expect(minuteOfDay((await getEntriesForDate(db, '2026-01-05'))[0].timeIso)).toBe(800);
  });

  test('"recent" follows the order of adding, not the edited hour', async () => {
    const first = await insertFoodEntry(db, entry('egg', '2026-01-05', 8));
    await insertFoodEntry(db, entry('fish', '2026-01-05', 9));
    await updateFoodEntry(db, first, { grams: 100, meal: 'dinner', n: emptyNutrients(), timeIso: withTime('2026-01-05', 21, 0) });
    expect(await getRecentFoodIds(db, 10)).toEqual(['fish', 'egg']);
  });
});
