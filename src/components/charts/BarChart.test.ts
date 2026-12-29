import { expect, jest, test } from '@jest/globals';
import { valueTop } from './BarChart';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));
jest.mock('expo-haptics', () => ({}));

test('the number is just above its bar', () => {
  expect(valueTop(100)).toBe(81);
  expect(valueTop(100, 40)).toBe(81);
  expect(valueTop(60, 90)).toBe(41);
  expect(valueTop(5)).toBe(0);
});

test('the goal line never goes through the number: it moves above the line', () => {
  for (const bar of [36, 40, 45, 53]) expect(valueTop(bar, 36)).toBe(17);
});
