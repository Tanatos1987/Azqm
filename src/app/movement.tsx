import React, { useEffect, useMemo, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Card, IconButton, Screen, SectionHeader, Segmented, Txt } from '@/components/ui';
import { ChevronLeftIcon } from '@/components/icons';
import { ProLock } from '@/components/ProLock';
import { BarChart } from '@/components/charts/BarChart';
import { useMovementColors } from '@/components/movement/ActivityIcon';
import { ActivityRow } from '@/components/movement/ActivityRow';
import { leave } from '@/components/movement/common';
import { EditActivity } from '@/components/movement/EditActivity';
import { WidgetCard } from '@/components/movement/WidgetCard';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { usePro } from '@/context/ProContext';
import { useProfile } from '@/context/ProfileContext';
import { useSettings } from '@/context/SettingsContext';
import { getActivity, tempoLabel } from '@/data/activities';
import { getActivities, getSteps } from '@/db/movement';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { formatDateLabel, formatNumber, formatTime, shiftDateKey, todayKey } from '@/utils/date';
import { dayMovement, type ActivityEntry } from '@/utils/movement';
import { chartFrom, movementChart, type ChartKind } from '@/utils/movementChart';

/** „Движение“: the last 7 days for everybody, weeks and months with Pro, and the widgets. */
export default function MovementScreen() {
  const t = useTheme();
  const { green } = useMovementColors();
  const { tr } = useI18n();
  const db = useSQLiteContext();
  const { version } = useDataRefresh();
  const { profile } = useProfile();
  const { stepGoal } = useSettings();
  const { isPro } = usePro();
  const [kind, setKind] = useState<ChartKind>('days');
  const [data, setData] = useState<{ kind: ChartKind; today: string; steps: Map<string, number>; activities: ActivityEntry[] } | null>(null);
  const [editing, setEditing] = useState<ActivityEntry | null>(null);
  const locked = kind !== 'days' && !isPro;

  useEffect(() => {
    if (locked) return;
    let stale = false;
    const today = todayKey();
    const from = chartFrom(kind, today);
    Promise.all([getSteps(db, from, today), getActivities(db, from, today)]).then(([steps, activities]) => {
      if (!stale) setData({ kind, today, steps, activities });
    });
    return () => {
      stale = true;
    };
  }, [db, version, kind, locked]);

  const shown = data?.kind === kind ? data : null;
  const chart = useMemo(() => (shown ? movementChart(shown.kind, shown.steps, shown.activities, shown.today, profile) : []), [shown, profile]);
  const days = useMemo(() => {
    if (shown?.kind !== 'days') return [];
    return Array.from({ length: 7 }, (_, i) => shiftDateKey(shown.today, -i))
      .map((date) => ({ date, ...dayMovement(shown.steps.get(date) ?? 0, shown.activities.filter((a) => a.date === date), profile) }))
      .filter((d) => d.steps > 0 || d.burned > 0);
  }, [shown, profile]);

  return (
    <Screen
      title={tr('Движение', 'Movement')}
      scroll
      left={
        <IconButton onPress={leave} accessibilityLabel={tr('Назад', 'Back')}>
          <ChevronLeftIcon size={24} color={t.c.text} />
        </IconButton>
      }
    >
      <Segmented<ChartKind>
        value={kind}
        onChange={setKind}
        style={{ marginVertical: 14 }}
        options={[
          { label: tr('7 дни', '7 days'), value: 'days' },
          { label: tr('Седмици', 'Weeks'), value: 'weeks' },
          { label: tr('Месеци', 'Months'), value: 'months' },
        ]}
      />

      {locked ? (
        <ProLock
          icon="chart-line"
          title={tr('Графики по седмици и месеци', 'Charts by weeks and months')}
          text={tr('Виж дали се движиш повече от миналия месец. Последните 7 дни са безплатни.', 'See whether you move more than last month. The last 7 days are free.')}
        />
      ) : (
        <>
          <Card>
            <Txt v="bodyStrong">{tr('Крачки', 'Steps')}</Txt>
            <Txt v="small" tone="textMuted" style={{ marginBottom: 8 }}>
              {kind === 'days'
                ? tr('Прекъснатата линия е целта ти: {n}', 'The dashed line is your goal: {n}', { n: formatNumber(stepGoal) })
                : tr('Средно на ден; линията е целта ти: {n}', 'Average per day; the line is your goal: {n}', { n: formatNumber(stepGoal) })}
            </Txt>
            <BarChart data={chart.map((p) => ({ label: p.label, value: p.steps }))} color={green} overColor={green} goal={stepGoal} />
          </Card>
          <Card>
            <Txt v="bodyStrong" style={{ marginBottom: 8 }}>
              {kind === 'days' ? tr('Изгорени от движение (ккал)', 'Burned by moving (kcal)') : tr('Изгорени средно на ден (ккал)', 'Burned per day on average (kcal)')}
            </Txt>
            <BarChart data={chart.map((p) => ({ label: p.label, value: p.burned }))} color={t.c.fat} />
          </Card>
        </>
      )}

      {days.length > 0 && (
        <>
          <SectionHeader title={tr('По дни', 'By day')} />
          <Card>
            {days.map((d, i) => (
              <ActivityRow
                key={d.date}
                first={i === 0}
                icon="steps"
                title={formatDateLabel(d.date)}
                text={d.steps > 0 ? tr('{steps} {n|крачка|крачки} · {km} км', '{steps} {n|step|steps} · {km} km', { n: d.steps, steps: formatNumber(d.steps), km: formatNumber(d.km, 1) }) : undefined}
                kcal={d.burned}
              />
            ))}
          </Card>
        </>
      )}
      {shown?.kind === 'days' && shown.activities.length > 0 && (
        <>
          <SectionHeader title={tr('Дейности', 'Activities')} />
          <Card>
            {[...shown.activities].reverse().map((a, i) => {
              const activity = getActivity(a.activityId);
              return (
                activity && (
                  <ActivityRow
                    key={a.id}
                    first={i === 0}
                    icon={activity.icon}
                    title={activity.label}
                    text={`${formatDateLabel(a.date)} · ${formatTime(a.startIso)} · ${tr('{n} мин', '{n} min', { n: Math.round(a.minutes) })} · ${tempoLabel(a.tempo).toLowerCase()}`}
                    kcal={Math.round(a.kcal)}
                    onPress={() => setEditing(a)}
                  />
                )
              );
            })}
          </Card>
        </>
      )}

      <WidgetCard />
      {editing && <EditActivity entry={editing} onClose={() => setEditing(null)} />}
    </Screen>
  );
}
