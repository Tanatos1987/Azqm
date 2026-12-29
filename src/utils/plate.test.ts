import { describe, expect, test } from '@jest/globals';
import type { FoodCategory, FoodEntry } from '@/types';
import { emptyNutrients } from '@/data/nutrients';
import { MAX_PIECES, newPieces, plateOf, plateSlots, ringShares } from './plate';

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

  test('no goal or no calories: an empty ring, not NaN', () => {
    const none = { protein: 0, fat: 0, carbs: 0 };
    for (const r of [ringShares(none, 0, 2000), ringShares({ ...none, protein: 4 }, 4, 0)]) {
      expect([r.protein, r.fat, r.carbs, r.rest]).toEqual([0, 0, 0, 0]);
    }
  });

  test('calories typed in without macros fill the ring too', () => {
    const lunch = ringShares({ protein: 0, fat: 0, carbs: 0 }, 800, 1600);
    expect([lunch.protein, lunch.fat, lunch.carbs, lunch.rest]).toEqual([0, 0, 0, 0.5]);
    // an egg beside it keeps its own small share
    const withEgg = ringShares({ protein: 25, fat: 50, carbs: 5 }, 880, 1600);
    expect(withEgg.protein).toBeCloseTo(25 / 1600);
    expect(withEgg.rest).toBeCloseTo(0.5);
    expect(withEgg.protein + withEgg.fat + withEgg.carbs + withEgg.rest).toBeCloseTo(880 / 1600);
  });

  test('a few calories of rounding are not shown as a part of their own', () => {
    const r = ringShares({ protein: 400, fat: 300, carbs: 270 }, 1000, 2000);
    expect(r.rest).toBe(0);
    expect(r.protein + r.fat + r.carbs).toBeCloseTo(0.5);
  });

  test('macros worth more than the label says still end at the eaten calories', () => {
    const r = ringShares({ protein: 300, fat: 450, carbs: 350 }, 1000, 2000);
    expect(r.protein + r.fat + r.carbs).toBeCloseTo(0.5);
    expect(r.rest).toBe(0);
  });
});

describe('places on the plate', () => {
  test('one food lies in the middle', () => {
    expect(plateSlots(1)).toHaveLength(1);
    expect([plateSlots(1)[0].x, plateSlots(1)[0].y]).toEqual([0.5, 0.5]);
  });

  test('every piece stays on the plate and only touches its neighbours', () => {
    for (let n = 1; n <= MAX_PIECES; n++) {
      const slots = plateSlots(n);
      expect(slots).toHaveLength(n);
      for (const a of slots) {
        expect(Math.hypot(a.x - 0.5, a.y - 0.5) + a.size / 2).toBeLessThanOrEqual(0.45);
        // 0.16 of a 280 dp plate is the smallest comfortable touch area (44 dp)
        expect(a.size).toBeGreaterThan(0.16);
        for (const b of slots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(((a.size + b.size) / 2) * 0.85);
      }
    }
  });

  test('the food with the most calories never gets a smaller place than the next one', () => {
    for (let n = 2; n <= MAX_PIECES; n++) {
      const sizes = plateSlots(n).map((x) => x.size);
      expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    }
  });

  test('an empty plate has no places', () => {
    expect(plateSlots(0)).toEqual([]);
  });
});

describe('what falls onto the plate', () => {
  test('nothing falls when the day opens', () => {
    expect(newPieces(null, { scope: '2026-01-05', keys: ['meat', 'eggs'] })).toEqual([]);
  });

  test('only the food added since falls', () => {
    expect(newPieces({ scope: '2026-01-05', keys: ['meat'] }, { scope: '2026-01-05', keys: ['eggs', 'meat'] })).toEqual(['eggs']);
  });

  test('the first food of an empty day falls too', () => {
    expect(newPieces({ scope: '2026-01-05', keys: [] }, { scope: '2026-01-05', keys: ['meat'] })).toEqual(['meat']);
  });

  test('another day or another meal does not count as adding', () => {
    expect(newPieces({ scope: '2026-01-05', keys: ['meat'] }, { scope: '2026-01-04', keys: ['fish'] })).toEqual([]);
  });
});
