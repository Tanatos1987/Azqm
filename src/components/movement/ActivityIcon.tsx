import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { ACTIVITY_ICONS, type ActivityIconKey } from '@/data/activityIcons';
import { useTheme } from '@/theme/ThemeContext';

export function ActivityIcon({ name, size = 24, color }: { name: ActivityIconKey; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 -960 960 960">
      <Path d={ACTIVITY_ICONS[name]} fill={color} />
    </Svg>
  );
}

/** The green of movement and what is written on it, readable in every theme. */
export function useMovementColors() {
  const t = useTheme();
  return { green: t.c.success, onGreen: t.dark ? '#0A0F1F' : '#FFFFFF' };
}
