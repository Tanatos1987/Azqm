import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Button, Card, Chip, IconButton, Row, Screen, Sheet, Txt } from '@/components/ui';
import { ChevronLeftIcon } from '@/components/icons';
import { ActivityIcon, useMovementColors } from '@/components/movement/ActivityIcon';
import { GreenButton } from '@/components/movement/GreenButton';
import { MinutesSheet } from '@/components/movement/MinutesSheet';
import { leave as goBack, savedText } from '@/components/movement/common';
import { ProgressRing } from '@/components/ProgressRing';
import { useMovement } from '@/context/MovementContext';
import { useProfile } from '@/context/ProfileContext';
import { useToast } from '@/context/ToastContext';
import { TEMPOS, getActivity, tempoLabel } from '@/data/activities';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { currentTempo, elapsedMs, isPaused, mainTempo, needsCheck, runKcal } from '@/utils/activityRun';
import { formatNumber } from '@/utils/date';
import type { Tempo } from '@/utils/movement';

const TARGETS = [15, 30, 45, 60, 90, 120];

/** "24:36", "1:05:05" */
function clock(ms: number): string {
  const all = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(all / 3600);
  return `${h ? `${h}:${two(Math.floor(all / 60) % 60)}` : two(Math.floor(all / 60))}:${two(all % 60)}`;
}

/** The running activity. Only the numbers tick here; the time itself is kept as start and end (src/utils/activityRun.ts). */
export default function ActivityRunScreen() {
  const t = useTheme();
  const { green } = useMovementColors();
  const { tr } = useI18n();
  const { profile } = useProfile();
  const { run, pause, resume, setTempo, setTarget, finish, cancel } = useMovement();
  const toast = useToast();
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState<'minutes' | 'target' | null>(null);
  const left = useRef(false);
  const paused = run ? isPaused(run) : true;

  const leave = () => {
    if (left.current) return;
    left.current = true;
    goBack();
  };

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [paused]);

  // Finished from elsewhere, or opened with nothing running.
  const nothing = run === null;
  useEffect(() => {
    if (nothing) leave();
  }, [nothing]);

  const activity = run && getActivity(run.activityId);
  if (!run || !activity) return <Screen>{null}</Screen>;

  const tempo = currentTempo(run);
  const elapsed = elapsedMs(run, now);

  const save = async (minutes?: number, how?: Tempo) => {
    const entry = await finish(minutes, how);
    toast.show(entry ? savedText(activity, entry.minutes, entry.kcal) : tr('Под 1 минута не се записва.', 'Less than 1 minute is not saved.'));
    leave();
  };

  const drop = () =>
    Alert.alert(tr('Спиране без запис', 'Stop without saving'), tr('Времето и калориите от тази дейност няма да се запишат.', 'The time and calories of this activity won’t be saved.'), [
      { text: tr('Продължи', 'Keep going'), style: 'cancel' },
      { text: tr('Спри без запис', 'Stop without saving'), style: 'destructive', onPress: () => cancel().then(leave) },
    ]);

  return (
    <Screen
      scroll
      left={
        <IconButton onPress={leave} accessibilityLabel={tr('Назад', 'Back')}>
          <ChevronLeftIcon size={24} color={t.c.text} />
        </IconButton>
      }
    >
      <Row gap={10} style={{ justifyContent: 'center', marginTop: 8, marginBottom: 30 }}>
        <ActivityIcon name={activity.icon} size={30} color={green} />
        <Txt v="h1" style={{ flexShrink: 1 }}>
          {activity.label}
        </Txt>
      </Row>
      <View style={{ alignItems: 'center', marginBottom: 30 }}>
        <ProgressRing size={262} strokeWidth={17} progress={elapsed / (run.targetMin * 60000)} color={green}>
          <Txt v="display" num numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 54, lineHeight: 62, maxWidth: 210 }}>
            {clock(elapsed)}
          </Txt>
          <Pressable hitSlop={12} accessibilityRole="button" onPress={() => setAsking('target')}>
            <Txt v="body" tone="textMuted">
              {tr('от {n} минути', 'of {n} minutes', { n: run.targetMin })}
            </Txt>
          </Pressable>
        </ProgressRing>
      </View>
      <Row gap={12} style={{ alignItems: 'stretch', marginBottom: 14 }}>
        <Card style={{ flex: 1, alignItems: 'center', marginBottom: 0 }}>
          <Txt v="h1" num>
            {formatNumber(Math.round(runKcal(run, profile?.weightKg ?? 0, now)))}
          </Txt>
          <Txt v="caption" tone="textMuted" center>
            {tr('изгорени ккал', 'kcal burned')}
          </Txt>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center', marginBottom: 0 }} onPress={() => setTempo(TEMPOS[(TEMPOS.indexOf(tempo) + 1) % TEMPOS.length])}>
          <Txt v="h1" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {tempoLabel(tempo)}
          </Txt>
          <Txt v="caption" tone="textMuted" center>
            {tr('смени темпото', 'change the pace')}
          </Txt>
        </Card>
      </Row>
      <Row gap={12}>
        <Button
          flex
          variant="secondary"
          label={paused ? tr('Продължи', 'Resume') : tr('Пауза', 'Pause')}
          icon={<ActivityIcon name={paused ? 'play_arrow' : 'pause'} size={24} color={t.c.text} />}
          onPress={() => {
            setNow(Date.now());
            return paused ? resume() : pause();
          }}
        />
        <GreenButton label={tr('Готово', 'Done')} icon="stop" onPress={() => (needsCheck(run, Date.now()) ? setAsking('minutes') : save())} />
      </Row>
      <Txt v="small" tone="textMuted" center style={{ marginTop: 22, paddingHorizontal: 14 }}>
        {tr('Можеш да заключиш телефона. Времето върви и при затворено приложение.', 'You can lock the phone. The time runs even with the app closed.')}
      </Txt>
      <Button variant="ghost" small label={tr('Спри без запис', 'Stop without saving')} onPress={drop} style={{ marginTop: 14, alignSelf: 'center' }} />
      {asking === 'minutes' && <MinutesSheet title={tr('Колко продължи?', 'How long did it take?')} activity={activity} tempo={mainTempo(run, now)} minutes={run.targetMin} onSave={save} onClose={() => setAsking(null)} />}
      <Sheet visible={asking === 'target'} onClose={() => setAsking(null)} title={tr('Цел в минути', 'Goal in minutes')}>
        <Row style={{ flexWrap: 'wrap' }}>
          {TARGETS.map((m) => (
            <Chip
              key={m}
              label={String(m)}
              active={m === run.targetMin}
              onPress={() => {
                setTarget(m);
                setAsking(null);
              }}
            />
          ))}
        </Row>
      </Sheet>
    </Screen>
  );
}
