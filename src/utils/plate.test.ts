import { describe, expect, test } from '@jest/globals';
import type { FoodCategory, FoodEntry } from '@/types';
import { emptyNutrients } from '@/data/nutrients';
import { plateOf, ringShares } from './plate';

let id = 0;
const food = (foodId: string, kcal: number): FoodEntry => ({
  id: ++id,
  date: '2026-01-05',
  timeIso: '2026-01-05T10:00:00.000Z',
  meal: 'lunch',
  name: foodId,
  source: 'manual',
  grams: 100,
  foodId,
  hasMicros: false,
  n: { ...emptyNutrients(), kcal },
});
/** in these tests the food id is its group */
const cat = (e: FoodEntry) => e.foodId as FoodCategory;
const day = (kcal: Partial<Record<FoodCategory, number>>) => Object.entries(kcal).map(([k, v]) => food(k, v));

// Owner, 28.12.2026: "Живата чиния" — the day as food on a plate.
describe('what lies on the plate', () => {
  test('one piece per group, most calories first, the rest behind +N', () => {
    const r = plateOf(day({ meat: 300, fish: 200, eggs: 150, grains: 400, fruits: 90, cheese: 120, nuts: 60, sweets: 30 }), cat);
    expect(r.pieces.map((p) => p.key)).toEqual(['grains', 'meat', 'fish', 'eggs', 'cheese', 'fruits']);
    expect(r.more.map((p) => p.key)).toEqual(['nuts', 'sweets']);
  });

  test('two foods of a group are one piece with both entries', () => {
    const r = plateOf([food('meat', 100), food('eggs', 150), food('meat', 120)], cat);
    expect(r.pieces.map((p) => [p.key, p.kcal, p.entries.length])).toEqual([
      ['meat', 220, 2],
      ['eggs', 150, 1],
    ]);
  });

  test('drinks and alcohol stand beside the plate', () => {
    const r = plateOf(day({ drinks: 90, alcohol: 120, meat: 10 }), cat);
    expect(r.glasses.map((p) => p.key)).toEqual(['alcohol', 'drinks']);
    expect(r.pieces.map((p) => p.key)).toEqual(['meat']);
  });

  test('an empty day is an empty plate', () => {
    expect(plateOf([], cat)).toEqual({ pieces: [], glasses: [], more: [] });
  });
});

describe('ring around the plate', () => {
  test('shares of the goal', () => {
    const r = ringShares({ protein: 200, fat: 300, carbs: 500 }, 1000, 2000);
    expect([r.protein, r.fat, r.carbs].map((v) => +v.toFixed(6))).toEqual([0.1, 0.15, 0.25]);
    expect(r.over).toBe(false);
  });

  test('over the goal is one full circle', () => {
    const r = ringShares({ protein: 1000, fat: 1000, carbs: 1000 }, 3000, 1500);
    expect(r.protein + r.fat + r.carbs).toBeCloseTo(1);
    expect(r.over).toBe(true);
  });

  test('exactly the goal is full, not over', () => {
    const r = ringShares({ protein: 500, fat: 500, carbs: 500 }, 1500, 1500);
    expect(r.protein + r.fat + r.carbs).toBeCloseTo(1);
    expect(r.over).toBe(false);
  });

  test('no goal, no calories or no macros: an empty ring, not NaN', () => {
    const none = { protein: 0, fat: 0, carbs: 0 };
    for (const r of [ringShares(none, 0, 2000), ringShares({ ...none, protein: 4 }, 4, 0), ringShares(none, 300, 2000)]) {
      expect([r.protein, r.fat, r.carbs]).toEqual([0, 0, 0]);
    }
  });
});
