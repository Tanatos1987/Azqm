import { expect, test } from '@jest/globals';
import type { UserProfile } from '@/types';
import { activityKcal, dayMovement, stepsKcal } from './movement';

/** The person from the pictures the owner approved on 29.12.2026. */
const anna: UserProfile = { sex: 'female', age: 35, heightCm: 168, weightKg: 71, activity: 'light', goal: 'maintain', targetWeightKg: null };

test('the approved example', () => {
  const m = dayMovement(8420, [{ kcal: activityKcal(5.8, 71, 35), minutes: 35, steps: 0 }], anna);
  expect(m).toMatchObject({ steps: 8420, stepKcal: 229, activityKcal: 199, burned: 428, minutes: 35, plus: 97 });
  expect(m.km).toBeCloseTo(5.86, 2);
});

test('the first 3000 steps and the sport the profile already assumes bring no plus', () => {
  expect(dayMovement(3000, [], anna)).toMatchObject({ stepKcal: 81, plus: 0 });
});

test('resting never lowers the goal', () => {
  expect(dayMovement(0, [], anna)).toMatchObject({ burned: 0, plus: 0 });
});

test('a more active profile already contains more', () => {
  const long = [{ kcal: 700, minutes: 90, steps: 0 }];
  expect(dayMovement(8000, long, { ...anna, activity: 'active' }).plus).toBeLessThan(dayMovement(8000, long, anna).plus);
});

test('the steps of a walk are counted once', () => {
  const walk = { kcal: activityKcal(3.8, 71, 30), minutes: 30, steps: 3300 };
  expect(dayMovement(8000, [walk], anna)).toMatchObject({ steps: 8000, burned: Math.round(stepsKcal(4700, anna)) + 99 });
});

test('more estimated steps than the day has', () => {
  expect(dayMovement(1000, [{ kcal: 99, minutes: 30, steps: 3300 }], anna)).toMatchObject({ steps: 1000, stepKcal: 0, burned: 99 });
});

test('without a profile there are steps but no calories of steps and no plus', () => {
  expect(dayMovement(5000, [], null)).toMatchObject({ steps: 5000, km: 0, stepKcal: 0, burned: 0, plus: 0 });
});

test('broken numbers count as nothing', () => {
  expect(dayMovement(NaN, [{ kcal: NaN, minutes: -5, steps: NaN }], anna)).toMatchObject({ steps: 0, burned: 0, minutes: 0, plus: 0 });
});

test('the rows always add up to the total', () => {
  const two = [
    { kcal: 10.4, minutes: 5, steps: 0 },
    { kcal: 10.4, minutes: 5, steps: 0 },
  ];
  const m = dayMovement(100, two, anna);
  expect(m.activityKcal).toBe(20);
  expect(m.burned).toBe(m.stepKcal + m.activityKcal);
});

test('an activity lighter than rest burns nothing', () => expect(activityKcal(0.9, 71, 60)).toBe(0));
