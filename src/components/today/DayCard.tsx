import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { PlusLine } from '@/components/movement/PlusLine';
import { ProTryBar } from '@/components/ProTryBar';
import { Card, Row, Segmented, Txt } from '@/components/ui';
import { usePro } from '@/context/ProContext';
import { useSettings } from '@/context/SettingsContext';
import type { Diet } from '@/data/diets';
import { getFoodById } from '@/data/foods';
import { useProTry } from '@/hooks/useProTry';
import type { DailyGoals, FastRecord, FoodCategory, FoodEntry, Nutrients } from '@/types';
import { formatNumber } from '@/utils/date';
import { PRO_TODAY_VIEWS, type TodayView } from '@/utils/lookChoices';
import { effectiveChoice } from '@/utils/proChoice';
import { useI18n } from '@/i18n';
import { DayDial } from './DayDial';
import { EntryListSheet } from './EntryListSheet';
import { MacroTiles } from './MacroTiles';
import { Plate } from './Plate';

interface DayCardProps {
  day: string | null;
  entries: FoodEntry[];
  totals: Nutrients;
  carbs: number;
  goals: DailyGoals;
  /** kcal that movement adds to the day's goal; the macros keep the goal of the profile */
  plus: number;
  diet: Diet;
  focused: boolean;
  activeFast: FastRecord | null;
  fastingGoalHours: number;
  onEdit: (entry: FoodEntry) => void;
}

/** Own foods, dishes and typed-in food are not in the built-in list: all of them are "custom". */
const categoryOf = (e: FoodEntry): FoodCategory => (e.foodId && getFoodById(e.foodId)?.category) || 'custom';

/** The day on Today, as a plate (free) or as a clock (Azqm Pro), with the calories and macros below. */
export function DayCard({ day, entries, totals, carbs, goals, plus, diet, focused, activeFast, fastingGoalHours, onEdit }: DayCardProps) {
  const { tr } = useI18n();
  const { isPro } = usePro();
  const { todayView, update } = useSettings();
  const save = useCallback((view: TodayView) => update({ todayView: view }), [update]);
  const { trying, showBar, choose, stop } = useProTry(PRO_TODAY_VIEWS, save);
  const view = effectiveChoice<TodayView>(todayView, 'plate', PRO_TODAY_VIEWS, isPro, trying);
  const [list, setList] = useState<{ title: string; entries: FoodEntry[] } | null>(null);

  const open = (title: string, foods: FoodEntry[]) => (foods.length === 1 ? onEdit(foods[0]) : setList({ title, entries: foods }));
  const goalKcal = goals.calories + plus;
  const remaining = goalKcal - totals.kcal;
  const shared = { day, entries, focused, categoryOf, onOpen: open };

  return (
    <View style={{ gap: 14 }}>
      <Card style={{ marginBottom: 0 }}>
        <Segmented<TodayView>
          value={view}
          onChange={choose}
          style={{ marginBottom: 14 }}
          options={[
            { label: tr('Чиния', 'Plate'), value: 'plate' },
            { label: isPro ? tr('Часовник', 'Clock') : `${tr('Часовник', 'Clock')} · Pro`, value: 'clock' },
          ]}
        />
        {view === 'clock' ? <DayDial {...shared} active={activeFast} goalHours={fastingGoalHours} /> : <Plate {...shared} totals={totals} carbs={carbs} goalKcal={goalKcal} />}
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
          <View style={{ flexShrink: 1 }}>
            <Txt v="h1" num>
              {formatNumber(totals.kcal)}
            </Txt>
            <Txt v="caption" tone="textMuted">
              {tr('от', 'of')} {formatNumber(goalKcal)} {tr('ккал', 'kcal')}
            </Txt>
          </View>
          <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
            <Txt v="h2" num tone={remaining >= 0 ? 'text' : 'warning'}>
              {formatNumber(Math.abs(remaining))} {tr('ккал', 'kcal')}
            </Txt>
            <Txt v="caption" tone="textMuted">
              {remaining >= 0 ? tr('Остават', 'Remaining') : tr('Над целта', 'Over goal')}
            </Txt>
          </View>
        </Row>
        {plus > 0 && <PlusLine plus={plus} />}
        <MacroTiles totals={totals} carbs={carbs} goals={goals} diet={diet} />
      </Card>
      {showBar && <ProTryBar title={tr('Часовник', 'Clock')} onBack={stop} />}
      {list && (
        <EntryListSheet
          title={list.title}
          entries={list.entries}
          carbBasis={diet.carbBasis}
          onClose={() => setList(null)}
          onPick={(e) => {
            setList(null);
            onEdit(e);
          }}
        />
      )}
    </View>
  );
}
