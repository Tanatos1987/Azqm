import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import { Alert, Linking } from 'react-native';
import { act } from 'react-test-renderer';
import { emptyNutrients } from '@/data/nutrients';
import { getDiet } from '@/data/diets';
import type { UserProfile } from '@/types';
import { startRun, type ActivityRun } from '@/utils/activityRun';
import { dayMovement, type ActivityEntry } from '@/utils/movement';
import type { StepPermission } from '../../../modules/azqm-steps';
import { DayCard } from '../today/DayCard';
import { MovementCard } from './MovementCard';
import { Rendered } from './testKit';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));
jest.mock('@/components/ProTryBar', () => ({ ProTryBar: () => null }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(async () => undefined), ImpactFeedbackStyle: { Light: 'light' } }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) }, useFocusEffect: () => undefined }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'db' }));
const mockUpdateActivity = jest.fn(async (..._a: unknown[]) => undefined);
const mockDelete = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock('@/db/movement', () => ({ updateActivity: (...a: unknown[]) => mockUpdateActivity(...a), deleteActivity: (...a: unknown[]) => mockDelete(...a) }));
const mockBump = jest.fn();
jest.mock('@/context/DataRefreshContext', () => ({ useDataRefresh: () => ({ version: 0, bump: mockBump }) }));
const mockProfile: UserProfile = { sex: 'female', age: 35, heightCm: 168, weightKg: 71, targetWeightKg: null, activity: 'light', goal: 'maintain' };
jest.mock('@/context/ProfileContext', () => ({ useProfile: () => ({ profile: mockProfile }) }));
jest.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ stepGoal: 10000, todayView: 'plate', update: jest.fn() }) }));
jest.mock('@/context/ProContext', () => ({ usePro: () => ({ isPro: false }) }));
const mockMovement = {
  support: 'ready' as 'ready' | 'none',
  permission: 'granted' as StepPermission,
  counting: true,
  run: null as ActivityRun | null,
  enableSteps: jest.fn(async (): Promise<StepPermission> => 'granted'),
};
jest.mock('@/context/MovementContext', () => ({ useMovement: () => mockMovement }));

const bike: ActivityEntry = { id: 7, date: '2026-12-29', startIso: new Date(2026, 11, 29, 18, 10).toISOString(), activityId: 'bike', tempo: 'easy', minutes: 35, kcal: 198.8, steps: 0 };
const NOW = new Date(2026, 11, 29, 19, 30).getTime();
let page: Rendered;
const open = async (steps: number, activities: ActivityEntry[], date = '2026-12-29') => {
  page = await Rendered.of(<MovementCard date={date} movement={dayMovement(steps, activities, mockProfile)} activities={activities} />);
};
beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  Object.assign(mockMovement, { support: 'ready', permission: 'granted', counting: true, run: null });
});
afterEach(async () => {
  await page.close();
  jest.useRealTimers();
});

test('the approved picture', async () => {
  await open(8420, [bike]);
  for (const line of ['Движение', '8420', 'от 10 000', '428 ккал', 'изгорени от движение', '5,9 км', '35 мин спорт', 'Крачки', '229 ккал', 'Велосипед', '18:10 · 35 мин · спокойно', '199 ккал']) expect(page.texts).toContain(line);
  await page.press('Добави дейност');
  expect(mockPush).toHaveBeenCalledWith('/activity');
  await page.press('7 дни');
  expect(mockPush).toHaveBeenCalledWith('/movement');
});

test('steps not turned on yet: one tap asks for them', async () => {
  mockMovement.counting = false;
  await open(0, []);
  expect(page.texts).not.toContain('от 10 000');
  await page.press('Включи крачките');
  expect(mockMovement.enableSteps).toHaveBeenCalled();
});

test('a refused permission leads to the phone settings', async () => {
  Object.assign(mockMovement, { counting: false, permission: 'blocked' });
  const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await open(0, []);
  await page.press('Отвори настройките');
  expect(settings).toHaveBeenCalled();
});

test('a phone without a step counter: no steps, activities stay', async () => {
  Object.assign(mockMovement, { support: 'none', counting: false });
  await open(0, [bike]);
  expect(page.texts.join(' ')).not.toMatch(/рачки/);
  expect(page.texts).toContain('199 ккал');
  expect(page.texts).toContain('Добави дейност');
});

test('a running timer is one tap away', async () => {
  mockMovement.run = startRun('bike', 'easy', 35, NOW - 12 * 60000);
  await open(0, []);
  await page.press('Тече: Велосипед, 12 мин');
  expect(mockPush).toHaveBeenCalledWith('/activity-run');
});

test('an earlier day adds to that day', async () => {
  await open(3000, [], '2026-12-27');
  await page.press('Добави дейност');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/activity', params: { date: '2026-12-27' } });
});

describe('a saved activity', () => {
  test('can be corrected', async () => {
    await open(8420, [{ ...bike, activityId: 'walk', tempo: 'medium', steps: 3500 }]);
    await page.press('Ходене');
    await page.press('60');
    await page.press('Запиши');
    const [, id, patch] = mockUpdateActivity.mock.calls[0] as [string, number, ActivityEntry];
    expect(id).toBe(7);
    expect(patch).toMatchObject({ tempo: 'medium', minutes: 60, steps: 6000 });
    expect(patch.kcal).toBeCloseTo(2.8 * 71, 1);
    expect(mockBump).toHaveBeenCalled();
  });
  test('can be deleted, after a question', async () => {
    const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open(8420, [bike]);
    await page.press('Велосипед');
    await page.press('Изтрий');
    expect(mockDelete).not.toHaveBeenCalled();
    await act(async () => ask.mock.calls[0][2]!.find((b) => b.style === 'destructive')!.onPress!());
    expect(mockDelete).toHaveBeenCalledWith('db', 7);
  });
});

describe('the calories of the day', () => {
  const day = (plus: number) => (
    <DayCard day="2026-12-29" entries={[]} totals={{ ...emptyNutrients(), kcal: 1367 }} carbs={0} goals={{ calories: 2000, protein: 100, fat: 60, carbs: 200 }} plus={plus} diet={getDiet('mediterranean')} focused={false} activeFast={null} fastingGoalHours={16} onEdit={() => undefined} />
  );
  test('grow with the movement', async () => {
    page = await Rendered.of(day(97));
    for (const line of ['1367', 'от 2097 ккал', '730 ккал', '+97 ккал заради движението ти']) expect(page.texts).toContain(line);
  });
  test('stay as they were without it', async () => {
    page = await Rendered.of(day(0));
    expect(page.texts).toContain('от 2000 ккал');
    expect(page.texts).toContain('633 ккал');
    expect(page.texts.join(' ')).not.toMatch(/движение/);
  });
});
