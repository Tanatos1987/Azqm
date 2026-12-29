import React from 'react';
import { Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { alpha } from '@/theme/themes';
import { formatNumber } from '@/utils/date';
import { ActivityIcon, useMovementColors } from './ActivityIcon';

/** Under the day's calories: how much movement added to the goal. */
export function PlusLine({ plus }: { plus: number }) {
  const t = useTheme();
  const { green } = useMovementColors();
  const { tr } = useI18n();
  return (
    <Row gap={8} style={{ marginTop: 12, paddingHorizontal: 12, paddingVertical: 9, borderRadius: t.shape.control, backgroundColor: alpha(green, 0.12) }}>
      <ActivityIcon name="directions_run" size={18} color={green} />
      <Txt v="small" style={{ flex: 1 }}>
        <Txt v="smallStrong" color={green}>
          {tr('+{n} ккал', '+{n} kcal', { n: formatNumber(plus) })}
        </Txt>{' '}
        {tr('заради движението ти', 'thanks to your movement')}
      </Txt>
    </Row>
  );
}
