import React, { useState } from 'react';
import { View } from 'react-native';
import { Input, Row, Txt } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { minuteOfDay, parseHm } from '@/utils/date';
import { useI18n } from '@/i18n';

/** "Час на хранене": two number fields. `onChange` gets null while what is typed is not a real time. */
export function TimeFields({ iso, onChange }: { iso: string; onChange: (at: { h: number; m: number } | null) => void }) {
  const t = useTheme();
  const { tr } = useI18n();
  const [h, setH] = useState(() => String(Math.floor(minuteOfDay(iso) / 60)));
  const [m, setM] = useState(() => String(minuteOfDay(iso) % 60).padStart(2, '0'));
  const wrong = parseHm(h, m) == null;
  const field = { width: 64, paddingHorizontal: 6, textAlign: 'center' as const, ...(wrong && { borderColor: t.c.danger }) };

  return (
    <View style={{ marginBottom: 18 }}>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Txt v="label" tone="textMuted" style={{ flexGrow: 1 }}>
          {tr('Час на хранене', 'Time of the meal')}
        </Txt>
        <Row gap={6}>
          <Input
            value={h}
            onChangeText={(v) => {
              setH(v);
              onChange(parseHm(v, m));
            }}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            style={field}
            accessibilityLabel={tr('Часове', 'Hours')}
          />
          <Txt v="h3">:</Txt>
          <Input
            value={m}
            onChangeText={(v) => {
              setM(v);
              onChange(parseHm(h, v));
            }}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            style={field}
            accessibilityLabel={tr('Минути', 'Minutes')}
          />
        </Row>
      </Row>
      {wrong && (
        <Txt v="caption" tone="danger" style={{ marginTop: 6 }}>
          {tr('Въведи час от 0 до 23 и минути от 0 до 59. Иначе остава старият час.', 'Enter hours from 0 to 23 and minutes from 0 to 59. Otherwise the old time stays.')}
        </Txt>
      )}
    </View>
  );
}
