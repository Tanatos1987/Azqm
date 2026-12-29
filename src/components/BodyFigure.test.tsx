import { beforeEach, expect, jest, test } from '@jest/globals';
import React from 'react';
import { Image } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { AzqmBodyView } from '../../modules/azqm-body';
import { BodyFigure } from './BodyFigure';
import type { BodyStyle } from './figure/body';

let mockFocused = true;
jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));
jest.mock('@/context/ProContext', () => ({ usePro: () => ({ isPro: true }) }));
jest.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ bodyStyle: 'person', bodyPerson: 'auto' }) }));
// The native view, which exists only on a phone.
jest.mock('../../modules/azqm-body', () => ({ AzqmBodyView: () => null }));

let tree: ReactTestRenderer;
const show = (style: BodyStyle = 'person') => {
  const figure = <BodyFigure bmi={25} fromBmi={32} sex="male" age={40} style={style} />;
  act(() => {
    if (tree) tree.update(figure);
    else tree = create(figure);
  });
};
const focus = (on: boolean) => {
  mockFocused = on;
  show();
};
const living = (): ReactTestInstance | undefined => tree.root.findAllByType(AzqmBodyView as unknown as React.ComponentType)[0];

beforeEach(() => {
  mockFocused = true;
  tree = undefined as unknown as ReactTestRenderer;
});

test('the change from the first weight to now plays every time Progress is opened', () => {
  show();
  const atStart = living()!.props.shape;
  act(() => living()!.props.onReady());
  const now = living()!.props.shape;
  expect(now).toBeLessThan(atStart);

  focus(false);
  expect(living()!.props.shape).toBe(now); // nothing jumps while the next screen slides in
  focus(true);
  expect(living()!.props.shape).toBe(atStart);
  act(() => living()!.props.onReady());
  expect(living()!.props.shape).toBe(now);
});

test('a figure that cannot be drawn becomes a still with the same label; the others and the next visit try again', () => {
  show('scan');
  act(() => living()!.props.onFail());
  expect(living()).toBeUndefined();
  expect(tree.root.findAllByType(Image)).toHaveLength(1);
  expect(tree.root.findAll((n) => typeof n.type === 'string' && /BMI/.test(n.props.accessibilityLabel ?? ''))).toHaveLength(1);

  show('person');
  expect(living()).toBeDefined();

  act(() => living()!.props.onFail());
  focus(false);
  focus(true);
  expect(living()).toBeDefined();
});
