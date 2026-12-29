/**
 * What the home-screen widgets show. The app writes it after every change; between two openings the widgets add the fresh
 * steps themselves (WidgetMath.kt in modules/azqm-steps, the same rules as dayMovement).
 */
import Constants from 'expo-constants';
import type { UserProfile } from '@/types';
import { tr } from '@/i18n';
import { numberGrouping } from './date';
import { DEFAULT_STEP_GOAL, dayMovement, stepsKcal, type ActivityEntry } from './movement';

export interface MovementSettings {
  /** the person turned the step counter on */
  stepsOn: boolean;
  stepGoal: number;
  /** movement beyond the profile's level is added to the day's calories */
  movementInGoal: boolean;
}

export const MOVEMENT_DEFAULTS: MovementSettings = { stepsOn: false, stepGoal: DEFAULT_STEP_GOAL, movementInGoal: true };

/** Reads the three from saved settings or a backup; anything missing or damaged becomes the default. */
export function movementSettings(saved: { [K in keyof MovementSettings]?: unknown } & Record<string, unknown>): MovementSettings {
  const flag = (v: unknown, otherwise: boolean) => (typeof v === 'boolean' ? v : otherwise);
  const goal = saved.stepGoal;
  return {
    stepsOn: flag(saved.stepsOn, MOVEMENT_DEFAULTS.stepsOn),
    stepGoal: typeof goal === 'number' && Number.isFinite(goal) ? Math.min(50000, Math.max(1000, Math.round(goal))) : MOVEMENT_DEFAULTS.stepGoal,
    movementInGoal: flag(saved.movementInGoal, MOVEMENT_DEFAULTS.movementInGoal),
  };
}

interface Input {
  date: string;
  pro: boolean;
  /** the day's calorie goal without movement */
  goal: number;
  stepGoal: number;
  profile: UserProfile;
  steps: number;
  activities: Pick<ActivityEntry, 'kcal' | 'minutes' | 'steps'>[];
  eaten: number;
  addPlus: boolean;
  noCalories: boolean;
  stepsOn: boolean;
}

export function widgetState(i: Input) {
  const m = dayMovement(i.steps, i.activities, i.profile);
  const scheme = Constants.expoConfig?.scheme ?? 'azqm';
  const link = (path: string) => `${scheme}:///${path}`;
  return {
    date: i.date,
    steps: m.steps,
    pro: i.pro,
    goal: Math.round(i.goal),
    stepGoal: Math.round(i.stepGoal),
    kcalPerStep: stepsKcal(1, i.profile),
    stepsTaken: Math.round(i.activities.reduce((sum, a) => sum + a.steps, 0)),
    activityKcal: m.activityKcal,
    included: m.included,
    addPlus: i.addPlus,
    eaten: Math.round(i.eaten),
    noCalories: i.noCalories,
    stepsOn: i.stepsOn,
    ...numberGrouping(),
    links: { home: link(''), food: link('add'), activity: link('activity'), pro: link('support') },
    text: {
      steps: tr('крачки', 'steps'),
      kcal: tr('ккал', 'kcal'),
      burned: tr('изгорени днес', 'burned today'),
      left: tr('остават ти за днес', 'left for today'),
      over: tr('над целта за днес', 'over today’s goal'),
      food: tr('Храна', 'Food'),
      activity: tr('Дейност', 'Activity'),
      pro: tr('Част от Azqm Pro', 'Part of Azqm Pro'),
      stepsOff: tr('Включи крачките в Azqm', 'Turn on steps in Azqm'),
    },
  };
}
