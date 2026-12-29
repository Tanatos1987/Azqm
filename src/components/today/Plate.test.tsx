import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { emptyNutrients } from '@/data/nutrients';
import type { FoodCategory, FoodEntry } from '@/types';
import { Plate } from './Plate';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
// lucide ships .mjs files that Jest does not translate; no icon is needed here
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(async () => undefined), ImpactFeedbackStyle: { Light: 'light' } }));

const food = (id: number, foodId: string): FoodEntry => ({ id, date: '2026-01-05', timeIso: '2026-01-05T10:00:00.000Z', meal: 'lunch', name: foodId, foodId, source: 'manual', grams: 100, hasMicros: false, n: { ...emptyNutrients(), kcal: 100 } });

const plate = (entries: FoodEntry[]) => (
  <Plate day="2026-01-05" entries={entries} totals={emptyNutrients()} carbs={0} goalKcal={2000} focused categoryOf={(e) => e.foodId as FoodCategory} onOpen={() => undefined} />
);

/** Opens the day with meat on the plate, then adds fish; how the fish came is what is tested. */
async function addFish(removeAnimations: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(removeAnimations);
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(plate([food(1, 'meat')]));
  });
  await act(async () => {
    tree.root.findAllByType(View)[0].props.onLayout({ nativeEvent: { layout: { width: 320 } } });
  });
  const timing = jest.spyOn(Animated, 'timing');
  await act(async () => {
    tree.update(plate([food(1, 'meat'), food(2, 'fish')]));
  });
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  const falls = timing.mock.calls.filter(([, c]) => c.duration === 550).length;
  await act(async () => tree.unmount());
  return falls;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(Haptics.impactAsync).mockClear();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('new food falls onto the plate with a light tick', async () => {
  expect(await addFish(false)).toBe(1);
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
});

test('with "remove animations" on, it just lies there', async () => {
  expect(await addFish(true)).toBe(0);
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
});
