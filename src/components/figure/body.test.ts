import { describe, expect, test } from '@jest/globals';
import { bodyStops, isAdult, otherPerson, personFor, shapeOf } from './body';

// Owner, 28.12.2026: a realistic body that follows the weight; three figures (living person, 3D mannequin, scanner).
describe('shape of the body', () => {
  test('living person: BMI 30 is the filmed body, the ends are clamped', () => {
    expect(shapeOf('person', 30)).toBe(0);
    expect(shapeOf('person', 25)).toBeCloseTo(-0.5);
    expect(shapeOf('person', 15)).toBe(-1.05);
    expect(shapeOf('person', 60)).toBe(1.08);
  });

  test('mannequin and scanner: BMI 24.5 is the middle', () => {
    expect(shapeOf('mannequin', 24.5)).toBe(0);
    expect(shapeOf('scan', 39.5)).toBeCloseTo(1);
    expect(shapeOf('mannequin', 12)).toBe(-1.1);
    expect(shapeOf('mannequin', 70)).toBe(1.15);
  });

  test('a BMI that cannot be worked out (no height yet) shows the middle shape', () => {
    expect(shapeOf('person', NaN)).toBe(0);
    expect(shapeOf('scan', Infinity)).toBe(0);
  });
});

describe('which person', () => {
  test('by sex and age, 45 is the border', () => {
    expect(personFor('male', 44, 'auto')).toBe('m1');
    expect(personFor('male', 45, 'auto')).toBe('m2');
    expect(personFor('female', null, 'auto')).toBe('w1');
  });

  test('a chosen person stays', () => {
    expect(personFor('female', 60, 'w1')).toBe('w1');
  });

  test('a choice of the other sex gives way when the profile changes', () => {
    expect(personFor('female', 60, 'm1')).toBe('w2');
  });

  test('"another person" switches inside the same sex', () => {
    expect((['m1', 'm2', 'w1', 'w2'] as const).map(otherPerson)).toEqual(['m2', 'm1', 'w2', 'w1']);
  });

  test('adult from 18; an age not typed yet counts as adult', () => {
    expect([17, 18, null].map(isAdult)).toEqual([false, true, true]);
  });
});

describe('Start / Now / Goal', () => {
  const weights = [
    { date: '2026-11-01', weightKg: 104 },
    { date: '2026-12-28', weightKg: 100 },
  ];

  test('all three when there is a history and a goal', () => {
    expect(bodyStops(weights, 100, 82)).toEqual([
      { key: 'start', kg: 104 },
      { key: 'now', kg: 100 },
      { key: 'goal', kg: 82 },
    ]);
  });

  test('no start with one weight, no goal when none is set', () => {
    expect(bodyStops(weights.slice(1), 100, null)).toEqual([{ key: 'now', kg: 100 }]);
  });
});
