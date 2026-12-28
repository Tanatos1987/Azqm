/**
 * Rules of the body on Progress (owner, 28.12.2026): which figure, which person and how far it is reshaped. No drawing
 * here, so everything is covered by tests; the drawing is modules/azqm-body.
 */
import type { Sex, WeightEntry } from '@/types';

export type BodyStyle = 'person' | 'mannequin' | 'scan';
export const BODY_STYLES: readonly BodyStyle[] = ['person', 'mannequin', 'scan'];
/** the figures that need Azqm Pro; the living person is free */
export const PRO_BODY_STYLES: readonly BodyStyle[] = ['mannequin', 'scan'];

/** four people made with Gemini: a man (m) and a woman (w), around 35 (1) and around 58 (2) */
export type PersonId = 'm1' | 'm2' | 'w1' | 'w2';
export type PersonChoice = 'auto' | PersonId;
export const PERSON_CHOICES: readonly PersonChoice[] = ['auto', 'm1', 'm2', 'w1', 'w2'];

const OLDER_FROM = 45;
const ADULT_FROM = 18;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/** How far the figure moves from its middle shape: below 0 slimmer, above 0 heavier. Clamped to what looks right. */
export function shapeOf(style: BodyStyle, bmi: number): number {
  if (!Number.isFinite(bmi)) return 0;
  // The people were filmed at BMI 30; ±1 is a BMI of 20 and 40.
  if (style === 'person') return clamp((bmi - 30) / 10, -1.05, 1.08);
  return clamp((bmi - 24.5) / (bmi < 24.5 ? 5.5 : 15), -1.1, 1.15);
}

export function personFor(sex: Sex, age: number | null, choice: PersonChoice): PersonId {
  const letter = sex === 'male' ? 'm' : 'w';
  if (choice !== 'auto' && choice.startsWith(letter)) return choice;
  return `${letter}${age != null && age >= OLDER_FROM ? 2 : 1}`;
}

export function otherPerson(id: PersonId): PersonId {
  return ({ m1: 'm2', m2: 'm1', w1: 'w2', w2: 'w1' } as const)[id];
}

/** Under 18 only the drawn silhouette is shown. `null`: onboarding, before an age is typed. */
export function isAdult(age: number | null): boolean {
  return age == null || age >= ADULT_FROM;
}

export type StopKey = 'start' | 'now' | 'goal';

/** The weights the figure can be shown at. */
export function bodyStops(weights: WeightEntry[], currentKg: number, targetKg: number | null): { key: StopKey; kg: number }[] {
  return [
    ...(weights.length > 1 ? [{ key: 'start' as const, kg: weights[0].weightKg }] : []),
    { key: 'now' as const, kg: currentKg },
    ...(targetKg != null ? [{ key: 'goal' as const, kg: targetKg }] : []),
  ];
}
