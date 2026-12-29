import React from 'react';
import { Text, View, type ColorValue } from 'react-native';
import type { IconProps } from '@/components/icons';
import { useTheme } from '@/theme/ThemeContext';

interface TabItemProps {
  icon: (props: IconProps) => React.ReactNode;
  color: ColorValue;
  /** Wide screens and landscape: the name stands beside the icon. */
  beside: boolean;
  title: string;
}

/**
 * Icon and name of one tab. Both are drawn as the tab's label, because the tab bar draws a `tabBarIcon` twice and swaps
 * the two with opacity 1 and 0. On Android that moves the icon to another parent, and React Native sometimes adds it to
 * the new one before it has left the old one: the app died. One icon that only changes its colour never moves.
 */
export function TabItem({ icon, color, beside, title }: TabItemProps) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: beside ? 'row' : 'column', alignItems: 'center', gap: beside ? 5 : 0, maxWidth: '100%' }}>
      <View style={{ height: 28, justifyContent: 'center' }}>{icon({ size: 26, color })}</View>
      {/* Five tabs share the width: a long translation ("Hinzufügen") shrinks instead of being cut off. */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        maxFontSizeMultiplier={1.4}
        style={{ fontFamily: t.font.body, fontSize: 12 * Math.min(t.scale, 1.15), fontWeight: '600', color, flexShrink: beside ? 1 : 0 }}
      >
        {title}
      </Text>
    </View>
  );
}
