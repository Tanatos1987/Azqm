import React from 'react';
import { View } from 'react-native';
import { Bar, Row, Txt } from '@/components/ui';
import type { Diet } from '@/data/diets';
import type { DailyGoals, Nutrients } from '@/types';
import { makeStyles, useTheme } from '@/theme/ThemeContext';
import { controlSurface } from '@/theme/themes';
import { formatNumber } from '@/utils/date';
import { useI18n } from '@/i18n';

interface MacroTilesProps {
  totals: Nutrients;
  /** net or total carbs, as the diet counts them */
  carbs: number;
  goals: DailyGoals;
  diet: Diet;
}

/** Protein, fat and carbs of the day against their goals, under the plate and under the clock. */
export function MacroTiles({ totals, carbs, goals, diet }: MacroTilesProps) {
  const t = useTheme();
  const { tr } = useI18n();
  const split = totals.kcal > 0 ? { p: (totals.protein * 4) / totals.kcal, f: (totals.fat * 9) / totals.kcal, c: (carbs * 4) / totals.kcal } : null;
  return (
    <>
      <Row gap={8} style={{ alignItems: 'stretch', marginTop: 14 }}>
        <Tile label={tr('Протеин', 'Protein')} value={totals.protein} goal={goals.protein} color={t.c.protein} />
        <Tile label={tr('Мазнини', 'Fat')} value={totals.fat} goal={goals.fat} color={t.c.fat} />
        <Tile label={diet.carbBasis === 'net' ? tr('Нетни въгл.', 'Net carbs') : tr('Въглехидрати', 'Carbs')} value={carbs} goal={goals.carbs} color={t.c.carbs} limit={diet.carbCapG != null} />
      </Row>
      {split && (
        <Txt v="caption" tone="textMuted" style={{ marginTop: 12 }}>
          {tr('Разпределение днес: Б', 'Today’s split: P')} {Math.round(split.p * 100)}% · {tr('М', 'F')} {Math.round(split.f * 100)}% · {tr('В', 'C')} {Math.round(split.c * 100)}% (
          {tr('цел', 'goal')} {Math.round(diet.split.protein * 100)}/{Math.round(diet.split.fat * 100)}/{Math.round(diet.split.carbs * 100)}) · {tr('Фибри', 'Fiber')} {formatNumber(totals.fiber)}{' '}
          {tr('г', 'g')}
        </Txt>
      )}
    </>
  );
}

/** `limit`: the goal is a cap (keto-style carbs), so the tile turns red from 85 % of it. */
function Tile({ label, value, goal, color, limit }: { label: string; value: number; goal: number; color: string; limit?: boolean }) {
  const t = useTheme();
  const s = useStyles();
  const { tr } = useI18n();
  const near = limit && goal > 0 && value > goal * 0.85;
  return (
    <View style={s.tile}>
      <Txt v="caption" tone="textMuted" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {label}
      </Txt>
      <Txt v="h3" num numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} color={near ? t.c.danger : undefined}>
        {formatNumber(value)} {tr('г', 'g')}
      </Txt>
      <Bar value={value} max={goal} color={near ? t.c.danger : color} height={6} style={{ marginVertical: 6 }} />
      <Txt v="caption" tone="textMuted" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {tr('от {goal} г', 'of {goal} g', { goal: formatNumber(goal) })}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  tile: { flex: 1, padding: 10, borderRadius: t.shape.control, backgroundColor: controlSurface(t.fx, t.c).backgroundColor },
}));
