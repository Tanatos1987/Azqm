import type { FoodCategory, FoodEntry } from '@/types';

/** All foods of one group eaten that day: one picture on the plate. */
export interface PlatePiece {
  key: FoodCategory;
  kcal: number;
  entries: FoodEntry[];
}

export const MAX_PIECES = 6;
const GLASSES: readonly FoodCategory[] = ['drinks', 'alcohol'];

/** Sorts the day onto the plate: up to six groups with the most calories, glasses beside it, the rest behind "+N". */
export function plateOf(entries: FoodEntry[], categoryOf: (e: FoodEntry) => FoodCategory): { pieces: PlatePiece[]; glasses: PlatePiece[]; more: PlatePiece[] } {
  const groups = new Map<FoodCategory, PlatePiece>();
  for (const e of entries) {
    const key = categoryOf(e);
    const piece = groups.get(key) ?? { key, kcal: 0, entries: [] };
    piece.kcal += e.n.kcal;
    piece.entries.push(e);
    groups.set(key, piece);
  }
  const all = [...groups.values()].sort((a, b) => b.kcal - a.kcal);
  const solid = all.filter((p) => !GLASSES.includes(p.key));
  return { pieces: solid.slice(0, MAX_PIECES), glasses: all.filter((p) => GLASSES.includes(p.key)), more: solid.slice(MAX_PIECES) };
}

/**
 * The ring around the plate as parts of the full circle: together eaten ÷ goal (never more than one circle), split by
 * the calories each macro gave.
 */
export function ringShares(kcal: { protein: number; fat: number; carbs: number }, totalKcal: number, goalKcal: number) {
  const macros = kcal.protein + kcal.fat + kcal.carbs;
  const k = goalKcal > 0 && macros > 0 ? Math.min(totalKcal / goalKcal, 1) / macros : 0;
  return { protein: kcal.protein * k, fat: kcal.fat * k, carbs: kcal.carbs * k, over: goalKcal > 0 && totalKcal > goalKcal };
}
