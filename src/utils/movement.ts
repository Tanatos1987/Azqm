/**
 * What movement adds to a day (owner, 29.12.2026: "да ти вкарва изгорените калории към дневния отчет").
 *
 * The goal from the profile already contains some movement: its activity level is a multiplier on the resting energy, and
 * 1.2 is a sitting day. So only what goes beyond that is added to the day's calories, never taken away:
 *   plus = burned − (3000 steps + resting energy × (level − 1.2)).
 * The home-screen widgets repeat the last lines in Kotlin (modules/azqm-steps, WidgetMath.kt); both have the same tests.
 */
import type { UserProfile } from '@/types';
import { ACTIVITY_LEVELS, bmrOf } from './bodyMetrics';

export const DEFAULT_STEP_GOAL = 10000;
/** A sitting day (factor 1.2) already has about this many. */
export const STEPS_IN_PROFILE = 3000;

export type Tempo = 'easy' | 'medium' | 'hard';

export interface ActivityEntry {
  id: number;
  /** the day it started */
  date: string;
  startIso: string;
  activityId: string;
  tempo: Tempo;
  minutes: number;
  kcal: number;
  /** steps made during it; they are in the day's steps too, so they are taken out there */
  steps: number;
}

type Body = Pick<UserProfile, 'weightKg' | 'heightCm'>;

/** Zero for anything that is not a positive number. */
const positive = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** A step is about 0.414 of the height. */
export function stepsKm(steps: number, heightCm: number): number {
  return (positive(steps) * 0.414 * positive(heightCm)) / 100000;
}

/** Walking costs about 0.55 kcal per kg per km on top of resting. */
export function stepsKcal(steps: number, p: Body): number {
  return 0.55 * positive(p.weightKg) * stepsKm(steps, p.heightCm);
}

/** MET − 1: the resting part is already in the daily goal. */
export function activityKcal(met: number, weightKg: number, minutes: number): number {
  return (Math.max(met - 1, 0) * positive(weightKg) * positive(minutes)) / 60;
}

/** Movement the goal from the profile already pays for. */
export function includedKcal(profile: UserProfile): number {
  const factor = ACTIVITY_LEVELS.find((a) => a.value === profile.activity)?.factor ?? 1.2;
  return stepsKcal(STEPS_IN_PROFILE, profile) + bmrOf(profile) * (factor - 1.2);
}

export interface DayMovement {
  steps: number;
  km: number;
  /** steps outside the activities */
  stepKcal: number;
  activityKcal: number;
  burned: number;
  /** minutes of activities */
  minutes: number;
  included: number;
  /** goes on top of the day's calorie goal; 0 or more */
  plus: number;
}

export function dayMovement(steps: number, activities: Pick<ActivityEntry, 'kcal' | 'minutes' | 'steps'>[], profile: UserProfile | null): DayMovement {
  const all = Math.round(positive(steps));
  const taken = activities.reduce((sum, a) => sum + positive(a.steps), 0);
  const stepKcal = profile ? Math.round(stepsKcal(all - taken, profile)) : 0;
  // Rounded one by one, so the rows on the card add up to the total.
  const sport = activities.reduce((sum, a) => sum + Math.round(positive(a.kcal)), 0);
  const burned = stepKcal + sport;
  const included = profile ? includedKcal(profile) : 0;
  return {
    steps: all,
    km: profile ? stepsKm(all, profile.heightCm) : 0,
    stepKcal,
    activityKcal: sport,
    burned,
    minutes: activities.reduce((sum, a) => sum + positive(a.minutes), 0),
    included,
    plus: profile ? Math.max(0, Math.round(burned - included)) : 0,
  };
}
