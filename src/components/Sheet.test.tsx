import { expect, jest, test } from '@jest/globals';
import React from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Sheet } from './ui';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
// lucide ships .mjs files that Jest does not translate; no icon is needed here
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));

test('the sheet rises above the keyboard and comes down with it', () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const on: Record<string, (e: unknown) => void> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: (e: unknown) => void) => {
    on[name] = fn;
    return { remove: () => delete on[name] };
  }) as unknown as typeof Keyboard.addListener);
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <Sheet visible onClose={() => undefined}>
        <View />
      </Sheet>
    );
  });
  const room = () => Math.max(...tree.root.findAll((n) => typeof n.type === 'string').map((n) => Number(StyleSheet.flatten(n.props.style)?.paddingBottom ?? 0)));
  const before = room();
  act(() => on.keyboardDidShow({ endCoordinates: { height: 300 } }));
  expect(room()).toBeGreaterThanOrEqual(300);
  act(() => on.keyboardDidHide({}));
  expect(room()).toBe(before);
});
