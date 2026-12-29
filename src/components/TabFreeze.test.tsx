import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useIsFocused } from 'expo-router';
import { TabFreeze } from './TabFreeze';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

let tree: ReactTestRenderer | undefined;
let renders: boolean[] = [];
/** A tab screen: remembers with what focus it was drawn last. */
function Screen() {
  const focused = useIsFocused();
  renders.push(focused);
  return null;
}
const show = (focused: boolean) => {
  mockFocused = focused;
  const element = (
    <TabFreeze>
      <Screen />
    </TabFreeze>
  );
  act(() => {
    if (tree) tree.update(element);
    else tree = create(element);
  });
};
const wait = () => act(() => {
    jest.advanceTimersByTime(50);
  });
const last = () => renders[renders.length - 1];

beforeEach(() => {
  jest.useFakeTimers();
  tree = undefined;
  renders = [];
});
afterEach(() => {
  jest.useRealTimers();
});

test('a hidden tab learns that it is hidden and then stops drawing', () => {
  show(true);
  show(false);
  expect(last()).toBe(false);
  wait();
  const before = renders.length;
  show(false);
  expect(renders).toHaveLength(before);
  show(true);
  expect(last()).toBe(true);
});

test('a tab that is opened and left at once does not stay as if it were open', () => {
  show(true);
  show(false);
  wait(); // hidden for a while
  show(true);
  show(false); // left again before any timer could run
  expect(last()).toBe(false);
});
