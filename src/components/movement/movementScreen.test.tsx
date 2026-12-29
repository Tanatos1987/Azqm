import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React from 'react';
import { Alert, StyleSheet } from 'react-native';
import MovementScreen from '@/app/movement';
import type { UserProfile } from '@/types';
import type { ActivityEntry } from '@/utils/movement';
import type { StepPermission } from '../../../modules/azqm-steps';
import { MovementSettingsCard } from './MovementSettingsCard';
import { Rendered } from './testKit';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(async () => undefined), ImpactFeedbackStyle: { Light: 'light' } }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a), canGoBack: () => true, back: jest.fn() } }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => 'db' }));
const mockActivity: ActivityEntry = { id: 7, date: '2026-12-28', startIso: new Date(2026, 11, 28, 18, 10).toISOString(), activityId: 'bike', tempo: 'easy', minutes: 35, kcal: 198.8, steps: 0 };
const mockSteps = jest.fn(async (..._a: unknown[]) => new Map([['2026-12-29', 8420], ['2026-12-28', 5000]]));
jest.mock('@/db/movement', () => ({ getSteps: (...a: unknown[]) => mockSteps(...a), getActivities: async () => [mockActivity] }));
jest.mock('@/context/DataRefreshContext', () => ({ useDataRefresh: () => ({ version: 0, bump: jest.fn() }) }));
const mockProfile: UserProfile = { sex: 'female', age: 35, heightCm: 168, weightKg: 71, targetWeightKg: null, activity: 'light', goal: 'maintain' };
jest.mock('@/context/ProfileContext', () => ({ useProfile: () => ({ profile: mockProfile }) }));
const mockUpdate = jest.fn();
const mockSettings = { stepGoal: 10000, movementInGoal: true, dietId: 'mediterranean', update: (...a: unknown[]) => mockUpdate(...a) };
jest.mock('@/context/SettingsContext', () => ({ useSettings: () => mockSettings }));
let mockPro = false;
jest.mock('@/context/ProContext', () => ({ usePro: () => ({ isPro: mockPro }) }));
const mockMovement = {
  support: 'ready' as 'ready' | 'none',
  counting: true,
  enableSteps: jest.fn(async (): Promise<StepPermission> => 'granted'),
  disableSteps: jest.fn(async () => undefined),
};
jest.mock('@/context/MovementContext', () => ({ useMovement: () => mockMovement }));
const mockPin = jest.fn((_size: string) => true);
jest.mock('../../../modules/azqm-steps', () => ({ AzqmSteps: { pinWidget: (size: string) => mockPin(size) } }));

let page: Rendered;
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 29, 19, 30).getTime() });
  jest.clearAllMocks();
  mockPro = false;
  Object.assign(mockMovement, { support: 'ready', counting: true });
  Object.assign(mockSettings, { stepGoal: 10000, movementInGoal: true, dietId: 'mediterranean' });
});
afterEach(async () => {
  await page.close();
  jest.useRealTimers();
});

test('the last 7 days are free', async () => {
  page = await Rendered.of(<MovementScreen />);
  expect(mockSteps).toHaveBeenLastCalledWith('db', '2026-12-23', '2026-12-29');
  for (const line of ['Днес', '8420 крачки · 5,9 км', 'Вчера', 'Велосипед', 'Вчера · 18:10 · 35 мин · спокойно']) expect(page.texts).toContain(line);
});

test('a line only between the rows, none above the first', async () => {
  page = await Rendered.of(<MovementScreen />);
  const border = (title: string) => {
    let at = page.line(title).parent;
    while (at && StyleSheet.flatten(at.props.style)?.flexDirection !== 'row') at = at.parent;
    return StyleSheet.flatten(at!.props.style).borderTopWidth;
  };
  expect(border('Днес')).toBe(0);
  expect(border('Вчера')).toBe(1);
  expect(border('Велосипед')).toBe(0);
});

test('weeks and months are Pro', async () => {
  page = await Rendered.of(<MovementScreen />);
  await page.press('Седмици');
  expect(page.texts).toContain('Отключи с подкрепа за Azqm');
  await page.press('Месеци');
  expect(page.texts).toContain('Отключи с подкрепа за Azqm');
  await page.close();
  mockPro = true;
  page = await Rendered.of(<MovementScreen />);
  await page.press('Месеци');
  expect(page.texts).not.toContain('Отключи с подкрепа за Azqm');
  expect(mockSteps).toHaveBeenLastCalledWith('db', '2026-07-01', '2026-12-29');
});

test('widgets: the small one for everybody, the big one with Pro', async () => {
  page = await Rendered.of(<MovementScreen />);
  await page.press('Сложи малкия');
  expect(mockPin).toHaveBeenLastCalledWith('small');
  await page.press('Сложи големия');
  expect(mockPin).toHaveBeenCalledTimes(1);
  expect(mockPush).toHaveBeenLastCalledWith('/support');
  await page.close();
  mockPro = true;
  page = await Rendered.of(<MovementScreen />);
  await page.press('Сложи големия');
  expect(mockPin).toHaveBeenLastCalledWith('big');
});

test('a home screen that can’t place widgets by itself gets the way by hand', async () => {
  const told = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockPin.mockReturnValueOnce(false);
  page = await Rendered.of(<MovementScreen />);
  await page.press('Сложи малкия');
  expect(told).toHaveBeenCalled();
});

test('settings: steps, their goal and the calories', async () => {
  page = await Rendered.of(<MovementSettingsCard />);
  await page.toggle('Крачки', false);
  expect(mockMovement.disableSteps).toHaveBeenCalled();
  await page.press('Повече крачки');
  expect(mockUpdate).toHaveBeenLastCalledWith({ stepGoal: 11000 });
  await page.press('По-малко крачки');
  expect(mockUpdate).toHaveBeenLastCalledWith({ stepGoal: 9000 });
  await page.toggle('Движението увеличава калориите за деня', false);
  expect(mockUpdate).toHaveBeenLastCalledWith({ movementInGoal: false });
});

test('settings: a refusal is explained', async () => {
  const told = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockMovement.counting = false;
  mockMovement.enableSteps.mockResolvedValueOnce('blocked');
  page = await Rendered.of(<MovementSettingsCard />);
  await page.toggle('Крачки', true);
  expect(told).toHaveBeenCalled();
});

test('settings: the goal stays between 1000 and 50 000', async () => {
  mockSettings.stepGoal = 1000;
  page = await Rendered.of(<MovementSettingsCard />);
  await page.press('По-малко крачки');
  expect(mockUpdate).toHaveBeenLastCalledWith({ stepGoal: 1000 });
});

test('settings without a step counter, and with a diet without calories', async () => {
  mockMovement.support = 'none';
  mockSettings.dietId = 'fasting';
  page = await Rendered.of(<MovementSettingsCard />);
  expect(page.texts).toEqual(['На този телефон крачките не могат да се броят. Дейностите работят.']);
});
