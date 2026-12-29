import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React from 'react';
import { DatabaseSync } from 'node:sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getActivities, getSteps } from '@/db/movement';
import { migrate } from '@/db/testDb';
import type { StepPermission } from '../../modules/azqm-steps';
import { MovementProvider, useDayMovement, useMovement } from './MovementContext';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const mockPhone = {
  isSupported: jest.fn(() => true),
  permission: jest.fn(async (): Promise<StepPermission> => 'granted'),
  requestPermission: jest.fn(async (): Promise<StepPermission> => 'granted'),
  start: jest.fn(async () => undefined),
  stop: jest.fn(async () => undefined),
  days: jest.fn(async (): Promise<Record<string, number>> => ({})),
  between: jest.fn(async (_from: number, _to: number) => 0),
  reset: jest.fn(async () => undefined),
  setWidgets: jest.fn((_json: string) => undefined),
  pinWidget: jest.fn(() => true),
};
let mockHasModule = true;
jest.mock('../../modules/azqm-steps', () => ({
  get AzqmSteps() {
    return mockHasModule ? mockPhone : null;
  },
}));

let mockDb: SQLiteDatabase;
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
const mockBump = jest.fn();
let mockVersion = 0;
jest.mock('@/context/DataRefreshContext', () => ({ useDataRefresh: () => ({ version: mockVersion, bump: mockBump }) }));
const mockUpdate = jest.fn(async (patch: object) => void Object.assign(mockSettings, patch));
const mockSettings = { stepsOn: true, stepGoal: 10000, movementInGoal: true, goals: { calories: 2000 }, dietId: 'mediterranean', update: mockUpdate };
jest.mock('@/context/SettingsContext', () => ({ useSettings: () => mockSettings }));
const mockProfile = { sex: 'female', age: 35, heightCm: 168, weightKg: 71, targetWeightKg: null, activity: 'light', goal: 'maintain' };
jest.mock('@/context/ProfileContext', () => ({ useProfile: () => ({ profile: mockProfile }) }));
jest.mock('@/context/ProContext', () => ({ usePro: () => ({ isPro: true }) }));

const NOON = new Date(2026, 11, 29, 12, 0).getTime();
let m: ReturnType<typeof useMovement>;
let day: ReturnType<typeof useDayMovement>;
let tree: ReactTestRenderer;
function Probe() {
  // The test reads what the screens would get.
  // eslint-disable-next-line react-hooks/globals
  m = useMovement();
  // eslint-disable-next-line react-hooks/globals
  day = useDayMovement('2026-12-29');
  return null;
}
const app = () => (
  <MovementProvider>
    <Probe />
  </MovementProvider>
);
/** Lets the storage, the database and the effects finish. */
const settle = async () => {
  for (let i = 0; i < 25; i++) await Promise.resolve();
};
const open = async () => {
  await act(async () => {
    tree = create(app());
    await settle();
  });
};
const doing = async (what: () => Promise<unknown>) => {
  let result: unknown;
  await act(async () => {
    result = await what();
    await settle();
  });
  return result;
};
const saved = () => getActivities(mockDb, '2026-12-01', '2026-12-31');

beforeEach(async () => {
  jest.useFakeTimers({ now: NOON, doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  jest.clearAllMocks();
  mockHasModule = true;
  mockVersion = 0;
  Object.assign(mockSettings, { stepsOn: true, movementInGoal: true, dietId: 'mediterranean' });
  mockPhone.isSupported.mockReturnValue(true);
  mockPhone.permission.mockResolvedValue('granted');
  mockPhone.days.mockResolvedValue({ '2026-12-29': 8420 });
  mockPhone.between.mockResolvedValue(0);
  mockDb = await migrate(new DatabaseSync(':memory:'));
  await AsyncStorage.clear();
});
afterEach(async () => {
  await act(async () => tree.unmount());
  jest.useRealTimers();
});

test('steps from the phone go into the diary, and only a change refreshes the screens', async () => {
  await open();
  expect(await getSteps(mockDb, '2026-12-29', '2026-12-29')).toEqual(new Map([['2026-12-29', 8420]]));
  expect(mockBump).toHaveBeenCalledTimes(1);
  await doing(() => m.refresh());
  expect(mockBump).toHaveBeenCalledTimes(1);
  mockPhone.days.mockResolvedValue({ '2026-12-29': 9000 });
  await act(async () => {
    jest.advanceTimersByTime(60000);
    await settle();
  });
  expect(mockBump).toHaveBeenCalledTimes(2);
});

test('nothing is asked or read before the person turns the steps on', async () => {
  mockSettings.stepsOn = false;
  await open();
  expect(mockPhone.requestPermission).not.toHaveBeenCalled();
  expect(mockPhone.days).not.toHaveBeenCalled();
  expect(m.counting).toBe(false);
  expect(await doing(() => m.enableSteps())).toBe('granted');
  expect(mockPhone.start).toHaveBeenCalled();
  expect(mockUpdate).toHaveBeenCalledWith({ stepsOn: true });
});

test('a refused permission leaves the steps off', async () => {
  mockSettings.stepsOn = false;
  mockPhone.requestPermission.mockResolvedValueOnce('blocked');
  await open();
  expect(await doing(() => m.enableSteps())).toBe('blocked');
  expect(mockPhone.start).not.toHaveBeenCalled();
  expect(mockUpdate).not.toHaveBeenCalled();
});

test('a permission taken away later, or a restored backup on a new phone: not counting', async () => {
  mockPhone.permission.mockResolvedValue('ask');
  await open();
  expect(m.counting).toBe(false);
  expect(mockPhone.days).not.toHaveBeenCalled();
});

test('the timer saves one activity, with the steps measured during it', async () => {
  await open();
  await doing(() => m.start('walk', 'medium', 30));
  jest.setSystemTime(NOON + 10 * 60000);
  await doing(() => m.pause());
  jest.setSystemTime(NOON + 20 * 60000);
  await doing(() => m.resume());
  jest.setSystemTime(NOON + 40 * 60000);
  mockPhone.between.mockImplementation(async (from, to) => (to - from) / 60000 * 100);
  await doing(() => Promise.all([m.finish(), m.finish()]));
  expect(await saved()).toEqual([expect.objectContaining({ date: '2026-12-29', activityId: 'walk', tempo: 'medium', minutes: 30, steps: 3000 })]);
  expect((await saved())[0].kcal).toBeCloseTo((2.8 * 71 * 30) / 60, 1);
  expect(m.run).toBeNull();
});

test('steps the phone reports late are taken out as well', async () => {
  await open();
  await doing(() => m.start('walk', 'medium', 30));
  jest.setSystemTime(NOON + 30 * 60000);
  mockPhone.between.mockResolvedValue(2000);
  await doing(() => m.finish());
  mockPhone.between.mockResolvedValue(3100);
  jest.setSystemTime(NOON + 50 * 60000);
  await doing(() => m.refresh());
  expect((await saved())[0].steps).toBe(3100);
});

test('without steps the activity is saved all the same', async () => {
  await open();
  await doing(() => m.start('bike', 'easy', 30));
  jest.setSystemTime(NOON + 30 * 60000);
  mockPhone.between.mockRejectedValueOnce(new Error('no answer'));
  await doing(() => m.finish());
  expect((await saved())[0]).toMatchObject({ activityId: 'bike', minutes: 30, steps: 0 });
});

test('a forgotten timer is saved with the minutes the person gives', async () => {
  await open();
  await doing(() => m.start('bike', 'easy', 30));
  jest.setSystemTime(NOON + 9 * 3600000);
  await doing(() => m.finish(45));
  expect((await saved())[0]).toMatchObject({ minutes: 45, date: '2026-12-29' });
  expect((await saved())[0].kcal).toBeCloseTo((4.8 * 71 * 45) / 60, 1);
});

test('a forgotten timer takes the corrected pace too', async () => {
  await open();
  await doing(() => m.start('bike', 'easy', 30));
  jest.setSystemTime(NOON + 9 * 3600000);
  await doing(() => m.finish(45, 'hard'));
  expect((await saved())[0]).toMatchObject({ minutes: 45, tempo: 'hard' });
  expect((await saved())[0].kcal).toBeGreaterThan((4.8 * 71 * 45) / 60 + 50);
});

test('less than a minute is not saved', async () => {
  await open();
  await doing(() => m.start('bike', 'easy', 30));
  jest.setSystemTime(NOON + 20000);
  expect(await doing(() => m.finish())).toBeNull();
  expect(await saved()).toEqual([]);
  expect(m.run).toBeNull();
});

test('the timer goes on after the app was closed', async () => {
  await open();
  await doing(() => m.start('bike', 'easy', 30));
  await act(async () => tree.unmount());
  await open();
  expect(m.run?.activityId).toBe('bike');
});

test('a phone without the step counter still has the activities', async () => {
  mockHasModule = false;
  await open();
  expect(m.support).toBe('none');
  await doing(() => m.start('yoga', 'easy', 30));
  jest.setSystemTime(NOON + 30 * 60000);
  await doing(() => m.finish());
  expect((await saved())[0]).toMatchObject({ activityId: 'yoga', steps: 0 });
});

test('what the day gets, and nothing when it is switched off or the diet has no calories', async () => {
  await open();
  const again = async () => {
    mockVersion += 1;
    await act(async () => {
      tree.update(app());
      await settle();
    });
  };
  await again();
  expect(day.movement).toMatchObject({ steps: 8420, burned: 229 });
  await doing(() => m.add('bike', 'easy', 35));
  await again();
  expect(day.activities).toHaveLength(1);
  expect(day.movement.burned).toBe(428);
  expect(day.plus).toBe(97);
  mockSettings.movementInGoal = false;
  await again();
  expect(day.plus).toBe(0);
});

test('the widgets get the state, and "delete everything" forgets the steps and the timer', async () => {
  await open();
  expect(JSON.parse(mockPhone.setWidgets.mock.calls.at(-1)![0])).toMatchObject({ date: '2026-12-29', goal: 2000, pro: true });
  await doing(() => m.start('bike', 'easy', 30));
  await doing(() => m.forget());
  expect(mockPhone.reset).toHaveBeenCalled();
  expect(m.run).toBeNull();
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});
