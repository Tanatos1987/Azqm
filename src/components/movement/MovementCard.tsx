import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Row, Txt } from '@/components/ui';
import { ChevronRightIcon } from '@/components/icons';
import { ProgressRing } from '@/components/ProgressRing';
import { useMovement } from '@/context/MovementContext';
import { useSettings } from '@/context/SettingsContext';
import { getActivity, tempoLabel } from '@/data/activities';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { elapsedMs } from '@/utils/activityRun';
import { formatNumber, formatTime, todayKey } from '@/utils/date';
import type { ActivityEntry, DayMovement } from '@/utils/movement';
import { useMovementColors } from './ActivityIcon';
import { ActivityRow } from './ActivityRow';
import { EditActivity } from './EditActivity';
import { GreenButton } from './GreenButton';

/** „Движение“ on Today: the steps, what movement burned and the activities of the day. */
export function MovementCard({ date, movement, activities }: { date: string; movement: DayMovement; activities: ActivityEntry[] }) {
  const t = useTheme();
  const { green } = useMovementColors();
  const { tr } = useI18n();
  const { stepGoal } = useSettings();
  const { support, permission, counting, enableSteps, run } = useMovement();
  const [editing, setEditing] = useState<ActivityEntry | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const today = date === todayKey();
  const running = today ? run : null;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [running]);

  // Steps of a restored backup are shown even where this phone does not count.
  const showSteps = counting || movement.steps > 0;
  const runningName = running && getActivity(running.activityId);

  return (
    <Card style={{ marginBottom: 0 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <Txt v="h3">{tr('Движение', 'Movement')}</Txt>
        <Pressable hitSlop={12} accessibilityRole="button" onPress={() => router.push('/movement')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Txt v="small" tone="textMuted">
            {tr('7 дни', '7 days')}
          </Txt>
          <ChevronRightIcon size={18} color={t.c.textMuted} />
        </Pressable>
      </Row>

      {(showSteps || activities.length > 0) && (
        <Row gap={16} style={{ marginBottom: 14 }}>
          {showSteps && (
            <ProgressRing size={94} strokeWidth={9} progress={movement.steps / stepGoal} color={green}>
              <Txt v="h3" num numberOfLines={1} adjustsFontSizeToFit style={{ maxWidth: 70 }}>
                {formatNumber(movement.steps)}
              </Txt>
              <Txt v="caption" tone="textMuted" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 11, maxWidth: 66 }}>
                {tr('от {n}', 'of {n}', { n: formatNumber(stepGoal) })}
              </Txt>
            </ProgressRing>
          )}
          <View style={{ flex: 1 }}>
            <Txt v="h1" num numberOfLines={1} adjustsFontSizeToFit>
              {tr('{n} ккал', '{n} kcal', { n: formatNumber(movement.burned) })}
            </Txt>
            <Txt v="small" tone="textMuted">
              {tr('изгорени от движение', 'burned by moving')}
            </Txt>
            <Row gap={14} style={{ marginTop: 6, flexWrap: 'wrap' }}>
              {showSteps && <Txt v="smallStrong">{tr('{n} км', '{n} km', { n: formatNumber(movement.km, 1) })}</Txt>}
              {movement.minutes > 0 && <Txt v="smallStrong">{tr('{n} мин спорт', '{n} min of activity', { n: formatNumber(Math.round(movement.minutes)) })}</Txt>}
            </Row>
          </View>
        </Row>
      )}

      {support === 'ready' && !counting && today && (
        <View style={{ gap: 10, marginBottom: 14 }}>
          <Txt v="small" tone="textMuted">
            {permission === 'blocked'
              ? tr('Android не дава на Azqm да брои крачките. Разреши „Физическа активност“ в настройките на телефона.', 'Android doesn’t let Azqm count your steps. Allow “Physical activity” in the phone’s settings.')
              : tr('Телефонът може сам да брои крачките ти, и когато Azqm е затворено. Данните остават в него.', 'Your phone can count your steps by itself, also while Azqm is closed. The data stays on it.')}
          </Txt>
          {permission === 'blocked' ? (
            <Button variant="secondary" small label={tr('Отвори настройките', 'Open settings')} onPress={() => Linking.openSettings()} />
          ) : (
            <Button variant="secondary" small label={tr('Включи крачките', 'Turn on steps')} onPress={() => enableSteps()} />
          )}
        </View>
      )}

      {movement.stepKcal > 0 && <ActivityRow icon="steps" title={tr('Крачки', 'Steps')} text={counting ? tr('броят се сами', 'counted automatically') : undefined} kcal={movement.stepKcal} />}
      {activities.map((a) => {
        const activity = getActivity(a.activityId);
        return (
          activity && (
            <ActivityRow
              key={a.id}
              icon={activity.icon}
              title={activity.label}
              text={`${formatTime(a.startIso)} · ${tr('{n} мин', '{n} min', { n: Math.round(a.minutes) })} · ${tempoLabel(a.tempo).toLowerCase()}`}
              kcal={Math.round(a.kcal)}
              onPress={() => setEditing(a)}
            />
          )
        );
      })}

      <Row style={{ marginTop: 6 }}>
        {running && runningName ? (
          <GreenButton
            icon={runningName.icon}
            label={tr('Тече: {name}, {n} мин', 'Running: {name}, {n} min', { name: runningName.label, n: Math.floor(elapsedMs(running, Math.max(now, running.stretches[0].from)) / 60000) })}
            onPress={() => router.push('/activity-run')}
          />
        ) : (
          <GreenButton icon="add" label={tr('Добави дейност', 'Add activity')} onPress={() => router.push(today ? '/activity' : { pathname: '/activity', params: { date } })} />
        )}
      </Row>
      {editing && <EditActivity entry={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}
