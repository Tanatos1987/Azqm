import React from 'react';
import { Pressable } from 'react-native';
import { Txt } from '@/components/ui';
import { makeStyles } from '@/theme/ThemeContext';
import type { ActivityIconKey } from '@/data/activityIcons';
import { ActivityIcon, useMovementColors } from './ActivityIcon';

/** The main button of everything about movement. */
export function GreenButton({ label, icon, onPress }: { label: string; icon: ActivityIconKey; onPress: () => void }) {
  const s = useStyles();
  const { green, onGreen } = useMovementColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: green }, pressed && { opacity: 0.8 }]}>
      <ActivityIcon name={icon} size={22} color={onGreen} />
      <Txt v="bodyStrong" color={onGreen} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  button: { flex: 1, minHeight: 52, borderRadius: t.shape.control + 2, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
}));
