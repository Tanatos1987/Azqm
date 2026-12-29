import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import type { ActivityRun } from '@/utils/activityRun';
import { startRun } from '@/utils/activityRun';
import ActivityScreen from '@/app/activity';
import ActivityRunScreen from '@/app/activity-run';
import { Rendered } from './testKit';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(async () => undefined), ImpactFeedbackStyle: { Light: 'light' } }));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
let mockParams: { date?: string } = {};
jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
}));
const mockToast = jest.fn();
jest.mock('@/context/ToastContext', () => ({ useToast: () => ({ show: mockToast }) }));
jest.mock('@/hooks/useBottomRoom', () => ({ useBottomRoom: () => 0 }));
jest.mock('@/context/ProfileContext', () => ({ useProfile: () => ({ profile: { sex: 'female', age: 35, heightCm: 168, weightKg: 71, targetWeightKg: null, activity: 'light', goal: 'maintain' } }) }));
const mockMovement = {
  run: null as ActivityRun | null,
  counting: true,
  start: jest.fn(async () => undefined),
  add: jest.fn(async (..._a: unknown[]) => ({ id: 1, minutes: 45, kcal: 255.6 })),
  finish: jest.fn(async (_minutes?: number, _tempo?: string) => ({ id: 1, minutes: 35, kcal: 198.8 })),
  pause: jest.fn(async () => undefined),
  resume: jest.fn(async () => undefined),
  setTempo: jest.fn(async () => undefined),
  setTarget: jest.fn(async () => undefined),
  cancel: jest.fn(async () => undefined),
};
jest.mock('@/context/MovementContext', () => ({ useMovement: () => mockMovement }));

const NOW = new Date(2026, 11, 29, 19, 30).getTime();
let page: Rendered;
beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  mockParams = {};
  mockMovement.run = null;
  mockMovement.counting = true;
});
afterEach(async () => {
  await page.close();
  jest.useRealTimers();
});

describe('choosing an activity', () => {
  beforeEach(async () => {
    page = await Rendered.of(<ActivityScreen />);
  });

  test('the twelve common ones with the calories of the approved picture', () => {
    const kcal = page.texts.filter((t) => / ккал$/.test(t));
    expect(kcal).toEqual([99, 295, 170, 89, 170, 46, 153, 142, 213, 206, 206, 82].map((n) => `${n} ккал`));
    expect(page.texts).toContain('Калориите са за 30 минути при твоите 71 кг.');
  });

  test('a name of one word gets smaller instead of breaking in the middle', async () => {
    expect(page.line('Домакинство').props.numberOfLines).toBe(1);
    await page.type('ски бяг');
    expect(page.line('Ски бягане').props.numberOfLines).toBe(2);
  });

  test('search looks in all of them, not only the open group', async () => {
    await page.type('баскет');
    expect(page.texts.filter((t) => / ккал$/.test(t))).toHaveLength(1);
    expect(page.texts).toContain('Баскетбол');
    await page.type('квантова');
    expect(page.texts).toContain('Няма такава дейност');
  });

  test('cycling, hard, start', async () => {
    await page.press('Велосипед');
    await page.press('Силно');
    expect(page.texts).toContain('320 ккал');
    await page.press('Старт');
    expect(mockMovement.start).toHaveBeenCalledWith('bike', 'hard', 30);
  });

  test('45 minutes by hand', async () => {
    await page.press('Велосипед');
    await page.press('Въведи минути');
    await page.press('45');
    expect(page.texts).toContain('256 ккал');
    await page.press('Запиши');
    expect(mockMovement.add).toHaveBeenCalledWith('bike', 'easy', 45, NOW - 45 * 60000, 0);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  test('steps of a walk entered by hand are estimated, so they do not count twice', async () => {
    await page.press('Ходене');
    await page.press('Въведи минути');
    await page.press('30');
    await page.press('Запиши');
    expect(mockMovement.add).toHaveBeenCalledWith('walk', 'medium', 30, NOW - 30 * 60000, 3300);
  });

  test('impossible minutes are not saved; more than 10 hours becomes 10', async () => {
    await page.press('Велосипед');
    await page.press('Въведи минути');
    for (const bad of ['0', '', '-5', 'abc']) {
      await page.type(bad);
      await page.press('Запиши');
    }
    expect(mockMovement.add).not.toHaveBeenCalled();
    await page.type('9999');
    await page.press('Запиши');
    expect(mockMovement.add.mock.calls[0][2]).toBe(600);
  });
});

test('for a day in the past there is no timer, and the activity goes to that day', async () => {
  mockParams = { date: '2026-12-27' };
  page = await Rendered.of(<ActivityScreen />);
  await page.press('Йога');
  expect(page.texts).not.toContain('Старт');
  await page.press('Въведи минути');
  await page.press('60');
  await page.press('Запиши');
  const start = new Date(mockMovement.add.mock.calls[0][3] as number);
  expect([start.getFullYear(), start.getMonth(), start.getDate()]).toEqual([2026, 11, 27]);
});

test('just after midnight the activity stays in the chosen day', async () => {
  jest.setSystemTime(new Date(2026, 11, 30, 0, 10));
  page = await Rendered.of(<ActivityScreen />);
  await page.press('Йога');
  await page.press('Въведи минути');
  await page.press('60');
  await page.press('Запиши');
  expect(new Date(mockMovement.add.mock.calls[0][3] as number).getDate()).toBe(30);
});

test('while one is running, the screen goes to its timer', async () => {
  mockMovement.run = startRun('bike', 'easy', 35, NOW);
  page = await Rendered.of(<ActivityScreen />);
  expect(mockRouter.replace).toHaveBeenCalledWith('/activity-run');
});

describe('the timer', () => {
  const open = async (minutes: number, seconds = 0) => {
    mockMovement.run = startRun('bike', 'easy', 35, NOW - (minutes * 60 + seconds) * 1000);
    page = await Rendered.of(<ActivityRunScreen />);
  };

  test('shows the approved example', async () => {
    await open(24, 36);
    expect(page.texts).toEqual(expect.arrayContaining(['Велосипед', '24:36', 'от 35 минути', '140', 'изгорени ккал', 'Спокойно', 'смени темпото', 'Пауза', 'Готово']));
  });

  test('pause, tempo, done', async () => {
    await open(35);
    await page.press('Пауза');
    expect(mockMovement.pause).toHaveBeenCalled();
    await page.press('смени темпото');
    expect(mockMovement.setTempo).toHaveBeenCalledWith('medium');
    await page.press('Готово');
    expect(mockMovement.finish).toHaveBeenCalledWith(undefined, undefined);
    expect(mockToast).toHaveBeenCalledWith('Записано: Велосипед, 35 минути, 199 ккал');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  test('over an hour', async () => {
    await open(65, 5);
    expect(page.texts).toContain('1:05:05');
  });

  test('a forgotten timer asks for the minutes first', async () => {
    await open(9 * 60);
    await page.press('Готово');
    expect(mockMovement.finish).not.toHaveBeenCalled();
    expect(page.texts).toContain('Колко продължи?');
    // The pace can be corrected there too.
    await page.press('Силно');
    await page.press('Запиши');
    expect(mockMovement.finish).toHaveBeenCalledWith(35, 'hard');
  });

  test('nothing running: back to where one came from', async () => {
    page = await Rendered.of(<ActivityRunScreen />);
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
