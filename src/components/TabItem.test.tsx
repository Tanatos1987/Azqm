import { expect, jest, test } from '@jest/globals';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Svg from 'react-native-svg';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import TabsLayout from '@/app/(tabs)/_layout';

type Options = { title: string; tabBarIcon?: () => unknown; tabBarLabel?: (p: object) => React.ReactElement };
const mockScreens: { name: string; options: Options }[] = [];
let mockShared: Options;
jest.mock('expo-router', () => {
  const Tabs = ({ children, screenOptions }: { children: unknown; screenOptions: Options }) => {
    mockShared = screenOptions;
    return children;
  };
  Tabs.Screen = function Screen(p: { name: string; options: Options }) {
    mockScreens.push(p);
    return null;
  };
  return { Tabs, router: {}, useIsFocused: () => true };
});
jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('@/context/ProContext', () => ({ usePro: () => ({ isPro: false, loaded: true }) }));
// lucide ships .mjs files that Jest does not translate; the tabs have their own icons
jest.mock('@/components/LineIcon', () => ({ LineIcon: () => null }));
jest.mock('@/context/TourContext', () => ({ TourTarget: ({ children }: { children: unknown }) => children }));

const render = (element: React.ReactElement) => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(element);
  });
  return tree;
};

// The tab bar draws a `tabBarIcon` twice and swaps the two with opacity 1 and 0. On Android the icon then moves to
// another parent, and React Native sometimes adds it to the new one before it has left the old one: the app dies.
test('every tab draws one icon that only changes its colour', () => {
  render(<TabsLayout />);
  expect(mockScreens.map((s) => s.name)).toEqual(['index', 'add', 'analysis', 'progress', 'fasting', 'pro']);
  for (const { options } of mockScreens) {
    // Not undefined: the tab bar would draw its own "missing icon", twice as well.
    expect((options.tabBarIcon ?? mockShared.tabBarIcon)?.()).toBeNull();
    const label = options.tabBarLabel ?? mockShared.tabBarLabel;
    const tree = render(label!({ focused: false, color: '#123456', position: 'below-icon', children: options.title }));
    expect(tree.root.findAllByType(Svg)).toHaveLength(1);
    expect(tree.root.findAll((n) => n.props.stroke === '#123456' || n.props.fill === '#123456')).not.toHaveLength(0);
    expect(tree.root.findAllByType(Text)[0].props.children).toBe(options.title);
    expect(tree.root.findAll((n) => StyleSheet.flatten(n.props.style)?.opacity !== undefined)).toHaveLength(0);
  }
});

// The floating bar (Deep Glass) is lower than icon + name: a name that may shrink there gets tiny letters.
test('a name under its icon never shrinks in height; beside the icon it may shrink in width', () => {
  const name = (position: string) => {
    const tree = render(mockScreens[0].options.tabBarLabel!({ focused: false, color: '#123456', position, children: 'Днес' }));
    return StyleSheet.flatten(tree.root.findAllByType(Text)[0].props.style as object) as { flexShrink?: number };
  };
  expect(name('below-icon').flexShrink ?? 0).toBe(0);
  expect(name('beside-icon').flexShrink).toBe(1);
});
