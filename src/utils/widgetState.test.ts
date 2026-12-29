import { expect, test } from '@jest/globals';
import type { UserProfile } from '@/types';
import { DEFAULT_STEP_GOAL, dayMovement } from './movement';
import { movementSettings, widgetState } from './widgetState';

const profile: UserProfile = { sex: 'female', age: 35, heightCm: 168, weightKg: 71, targetWeightKg: null, activity: 'light', goal: 'maintain' };
const activities = [{ kcal: 198.8, minutes: 35, steps: 0 }];
const input = { date: '2026-12-29', pro: true, goal: 2000, stepGoal: 10000, profile, steps: 8420, activities, eaten: 1366.6, addPlus: true, noCalories: false, stepsOn: true };

/** The same rules as WidgetMath.kt. */
const left = (s: ReturnType<typeof widgetState>) => {
  const burned = Math.round(Math.max(s.steps - s.stepsTaken, 0) * s.kcalPerStep) + s.activityKcal;
  return s.goal + (s.addPlus ? Math.max(0, Math.round(burned - s.included)) : 0) - s.eaten;
};

test('the widget has what it needs for the same numbers as the app', () => {
  const s = widgetState(input);
  const m = dayMovement(8420, activities, profile);
  expect(left(s)).toBe(2000 + m.plus - 1367);
  expect(left(s)).toBe(730);
  expect(s).toMatchObject({ date: '2026-12-29', steps: 8420, activityKcal: 199, stepsTaken: 0, eaten: 1367, stepGoal: 10000, group: '\u00a0', groupFrom: 5 });
});

test('whole numbers for Kotlin, and texts and links for every button', () => {
  const s = widgetState({ ...input, goal: 1999.6, steps: 10.4, activities: [{ kcal: 20.5, minutes: 7.2, steps: 800.6 }] });
  for (const k of ['steps', 'goal', 'stepGoal', 'stepsTaken', 'activityKcal', 'eaten', 'groupFrom'] as const) expect(Number.isInteger(s[k])).toBe(true);
  expect(Object.keys(s.text).sort()).toEqual(['activity', 'burned', 'food', 'kcal', 'left', 'over', 'pro', 'steps', 'stepsOff']);
  for (const text of Object.values(s.text)) expect(text.length).toBeGreaterThan(0);
  expect(Object.keys(s.links).sort()).toEqual(['activity', 'food', 'home', 'pro']);
  for (const link of Object.values(s.links)) expect(link).toMatch(/^azqm(-preview)?:\/\/\//);
});

test('settings saved by 1.6.0 get the defaults; a damaged backup too', () => {
  const defaults = { stepsOn: false, stepGoal: DEFAULT_STEP_GOAL, movementInGoal: true };
  expect(movementSettings({ dietId: 'keto' })).toEqual(defaults);
  expect(movementSettings({ stepsOn: 'yes', stepGoal: 'x', movementInGoal: 0 })).toEqual(defaults);
  expect(movementSettings({ stepsOn: true, stepGoal: 8000, movementInGoal: false })).toEqual({ stepsOn: true, stepGoal: 8000, movementInGoal: false });
  expect(movementSettings({ stepGoal: 50 }).stepGoal).toBe(1000);
  expect(movementSettings({ stepGoal: 1e9 }).stepGoal).toBe(50000);
});
