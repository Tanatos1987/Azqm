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
 * the calories each macro gave. `rest`: calories without macros (typed in by hand, alcohol); under 5 % is only rounding.
 */
export function ringShares(kcal: { protein: number; fat: number; carbs: number }, totalKcal: number, goalKcal: number) {
  const macros = kcal.protein + kcal.fat + kcal.carbs;
  const gap = totalKcal - macros;
  const rest = gap > totalKcal * 0.05 ? gap : 0;
  const k = goalKcal > 0 && macros + rest > 0 ? Math.min(totalKcal / goalKcal, 1) / (macros + rest) : 0;
  return { protein: kcal.protein * k, fat: kcal.fat * k, carbs: kcal.carbs * k, rest: rest * k, over: goalKcal > 0 && totalKcal > goalKcal };
}

/** Centre and width of a piece as parts of the plate's width. */
export interface PlateSlot {
  x: number;
  y: number;
  size: number;
}

/** size of each piece, distance from the middle, and the angle of the first one, by number of pieces */
const LAYOUTS: Record<number, { sizes: number[]; radius: number; start: number }> = {
  1: { sizes: [0.56], radius: 0, start: 0 },
  2: { sizes: [0.44, 0.4], radius: 0.215, start: 200 },
  3: { sizes: [0.4, 0.38, 0.36], radius: 0.225, start: 210 },
  4: { sizes: [0.36, 0.34, 0.34, 0.32], radius: 0.24, start: 225 },
  5: { sizes: [0.32, 0.31, 0.31, 0.3, 0.29], radius: 0.265, start: 234 },
  6: { sizes: [0.3, 0.3, 0.29, 0.29, 0.28, 0.28], radius: 0.28, start: 234 },
};

/** Where `n` pieces lie on the plate, the largest first; with six, the last one is in the middle. */
export function plateSlots(n: number): PlateSlot[] {
  const layout = LAYOUTS[Math.min(n, MAX_PIECES)];
  if (!layout) return [];
  const around = n >= MAX_PIECES ? MAX_PIECES - 1 : n;
  return layout.sizes.map((size, i) => {
    const angle = ((layout.start + (i * 360) / around) * Math.PI) / 180;
    const radius = i < around ? layout.radius : 0;
    return { x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle), size };
  });
}

/** What the plate showed: `scope` is the day and the chosen meal. */
export interface PlateView {
  scope: string;
  keys: string[];
}

/** The groups that were added while the plate was on screen: only they fall onto it. */
export function newPieces(before: PlateView | null, now: PlateView): string[] {
  if (!before || before.scope !== now.scope) return [];
  return now.keys.filter((k) => !before.keys.includes(k));
}
