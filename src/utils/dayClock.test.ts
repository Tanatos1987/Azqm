import { describe, expect, test } from '@jest/globals';
import type { FastRecord, FoodEntry } from '@/types';
import { emptyNutrients } from '@/data/nutrients';
import { withTime } from './date';
import { LAST_MINUTE, angleOf, clockNote, fastArcs, kcalUntil, mealsOnDial, minuteAt, onRing, passed } from './dayClock';

const DAY = '2026-01-05';
/** entries of the day as [minute, kcal] */
const at = (list: [number, number][]): FoodEntry[] =>
  list.map(([minute, kcal], id) => ({
    id,
    date: DAY,
    timeIso: withTime(DAY, Math.floor(minute / 60), minute % 60),
    meal: 'lunch',
    name: 'food',
    source: 'manual',
    grams: 100,
    foodId: null,
    hasMicros: false,
    n: { ...emptyNutrients(), kcal },
  }));
/** local times */
const fast = (start: string, end: string | null): FastRecord => ({ id: 1, startIso: new Date(start).toISOString(), endIso: end && new Date(end).toISOString(), goalHours: 16 });
const noon = new Date(2026, 0, 5, 12, 0);

// Owner, 28.12.2026: "Часовника" — the day as a 24-hour clock with a hand you drag.
describe('dial', () => {
  test('midnight on top, clockwise', () => {
    expect([0, 360, 720, 1080].map(angleOf)).toEqual([0, 90, 180, 270]);
  });

  test('a finger on the dial is a minute, in steps of 5', () => {
    expect(minuteAt(0, -10)).toBe(0);
    expect(minuteAt(10, 0)).toBe(360);
    expect(minuteAt(-10, 0)).toBe(1080);
    expect(minuteAt(1, -10) % 5).toBe(0);
  });

  test('just before midnight it stays on this day', () => {
    expect(minuteAt(-0.001, -10)).toBe(1435);
  });
});

test('calories up to the hand, the same minute included', () => {
  const day = at([
    [480, 300],
    [780, 500],
  ]);
  expect(kcalUntil(day, 780)).toBe(800);
  expect(kcalUntil(day, 779)).toBe(300);
});

test('the last place of the hand is the end of the day: food at 23:58 counts', () => {
  const day = at([
    [780, 500],
    [1438, 200],
  ]);
  expect(kcalUntil(day, LAST_MINUTE)).toBe(700);
  expect(passed(1438, LAST_MINUTE)).toBe(true);
  expect(kcalUntil(day, LAST_MINUTE - 5)).toBe(500);
  expect(passed(1438, LAST_MINUTE - 5)).toBe(false);
});

test('only a finger on the ring moves the hand: the middle and the corners of the square scroll the page', () => {
  const r = 140;
  expect(onRing(0, -r, r)).toBe(true);
  expect(onRing(r + 18, 0, r)).toBe(true);
  expect(onRing(20, 20, r)).toBe(false);
  expect(onRing(r + 15, r + 15, r)).toBe(false);
});

describe('fasting on the dial', () => {
  test('a fast over midnight is cut to the day', () => {
    expect(fastArcs([fast('2026-01-04T20:00', '2026-01-05T12:00')], DAY, noon)).toEqual([{ from: 0, to: 720 }]);
    expect(fastArcs([fast('2026-01-05T20:00', '2026-01-06T12:00')], DAY, new Date(2026, 0, 7))).toEqual([{ from: 1200, to: 1440 }]);
  });

  test('a running fast ends now', () => {
    expect(fastArcs([fast('2026-01-05T10:00', null)], DAY, noon)).toEqual([{ from: 600, to: 720 }]);
  });

  test('a fast of another day is not drawn', () => {
    expect(fastArcs([fast('2026-01-03T20:00', '2026-01-04T12:00')], DAY, noon)).toEqual([]);
  });
});

describe('the sentence under the dial', () => {
  const base = { isToday: true, active: null, entries: at([]), goalHours: 16, now: noon };

  test('a running fast', () => {
    expect(clockNote({ ...base, active: fast('2026-01-04T20:00', null) })).toEqual({ kind: 'fasting', minutes: 960, goalHours: 16 });
  });

  test('the eating window: first meal + 24 h − the fast', () => {
    expect(clockNote({ ...base, entries: at([[600, 300]]) })).toEqual({ kind: 'window', minutes: 360 });
  });

  test('nothing when the window is over, nothing was eaten, or it is another day', () => {
    expect(clockNote({ ...base, entries: at([[60, 300]]) })).toBeNull();
    expect(clockNote(base)).toBeNull();
    expect(clockNote({ ...base, isToday: false, entries: at([[600, 300]]) })).toBeNull();
  });
});

describe('meals on the dial', () => {
  const group = (e: FoodEntry) => (e.n.kcal >= 200 ? 'meat' : 'fruits');

  test('foods within an hour are one meal, shown by its largest group', () => {
    const [lunch, ...rest] = mealsOnDial(at([[720, 90], [750, 300], [779, 95]]), group);
    expect(rest).toEqual([]);
    expect(lunch).toMatchObject({ minute: 720, key: 'meat', kcal: 485 });
    expect(lunch.entries).toHaveLength(3);
  });

  test('later foods are the next meal, in order of the day', () => {
    const meals = mealsOnDial(at([[1200, 300], [480, 100], [540, 100]]), group);
    expect(meals.map((m) => [m.minute, m.key])).toEqual([
      [480, 'fruits'],
      [540, 'fruits'],
      [1200, 'meat'],
    ]);
  });

  test('an empty day has no meals', () => {
    expect(mealsOnDial([], group)).toEqual([]);
  });
});
