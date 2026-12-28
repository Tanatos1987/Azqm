import { describe, expect, test } from '@jest/globals';
import type { MealType } from '@/types';
import { entryTimeIso, minuteOfDay, moveToDate, parseHm, todayKey, withTime } from './date';

const dayOf = (iso: string) => todayKey(new Date(iso));

// The day clock (28.12.2026) needs the hour a meal was eaten; entries used to keep the moment they were added.
describe('hour of a meal', () => {
  test('a food on a past day gets the usual hour of its meal', () => {
    const meals: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];
    expect(meals.map((m) => minuteOfDay(entryTimeIso('2026-01-05', m)) / 60)).toEqual([8, 13, 16, 19]);
  });

  test('without a meal (water) a past day keeps noon', () => {
    expect(minuteOfDay(entryTimeIso('2026-01-05'))).toBe(720);
  });

  test('today keeps the present moment, whatever the meal', () => {
    const before = Date.now();
    const at = new Date(entryTimeIso(todayKey(), 'breakfast')).getTime();
    expect(at).toBeGreaterThanOrEqual(before);
    expect(at).toBeLessThanOrEqual(Date.now());
  });

  test('wrong hours are refused', () => {
    expect([parseHm('25', '0'), parseHm('8', '70'), parseHm('', '10'), parseHm('8,5', '0'), parseHm('-1', '0')]).toEqual([null, null, null, null, null]);
  });

  test('midnight and an empty minute field are fine', () => {
    expect(parseHm('0', '30')).toEqual({ h: 0, m: 30 });
    expect(parseHm(' 7 ', '')).toEqual({ h: 7, m: 0 });
  });

  test('00:30 stays on its own day', () => {
    expect(dayOf(withTime('2026-01-05', 0, 30))).toBe('2026-01-05');
  });

  test('a copied day keeps its hours', () => {
    const moved = moveToDate(withTime('2026-01-05', 19, 45), '2026-01-06');
    expect([dayOf(moved), minuteOfDay(moved)]).toEqual(['2026-01-06', 19 * 60 + 45]);
  });
});
