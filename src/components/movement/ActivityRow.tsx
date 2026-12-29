import React from 'react';
import { Pressable, View } from 'react-native';
import { Txt } from '@/components/ui';
import type { ActivityIconKey } from '@/data/activityIcons';
import { useI18n } from '@/i18n';
import { makeStyles } from '@/theme/ThemeContext';
import { alpha } from '@/theme/themes';
import { formatNumber } from '@/utils/date';
import { ActivityIcon, useMovementColors } from './ActivityIcon';

/** One line of the movement: the steps of the day or an activity. `first`: nothing above it to be separated from. */
export function ActivityRow({ icon, title, text, kcal, first, onPress }: { icon: ActivityIconKey; title: string; text?: string; kcal?: number; first?: boolean; onPress?: () => void }) {
  const s = useStyles();
  const { green } = useMovementColors();
  const { tr } = useI18n();
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} style={({ pressed }) => [s.row, first && { borderTopWidth: 0 }, pressed && { opacity: 0.8 }]}>
      <View style={[s.icon, { backgroundColor: alpha(green, 0.15) }]}>
        <ActivityIcon name={icon} size={22} color={green} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt v="bodyStrong">{title}</Txt>
        {text ? (
          <Txt v="caption" tone="textMuted">
            {text}
          </Txt>
        ) : null}
      </View>
      {kcal != null && (
        <Txt v="bodyStrong" num>
          {tr('{n} ккал', '{n} kcal', { n: formatNumber(kcal) })}
        </Txt>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.c.cardBorder },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
}));
