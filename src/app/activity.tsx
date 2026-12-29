import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, EmptyState, IconButton, Input, Row, Screen, Txt } from '@/components/ui';
import { ChevronLeftIcon, ManualEntryIcon } from '@/components/icons';
import { ActivityIcon, useMovementColors } from '@/components/movement/ActivityIcon';
import { GreenButton } from '@/components/movement/GreenButton';
import { MinutesSheet } from '@/components/movement/MinutesSheet';
import { leave, savedText } from '@/components/movement/common';
import { useMovement } from '@/context/MovementContext';
import { useProfile } from '@/context/ProfileContext';
import { useToast } from '@/context/ToastContext';
import { TEMPOS, estimatedSteps, findActivities, tempoLabel, type Activity, type ActivityGroup } from '@/data/activities';
import { useI18n } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/ThemeContext';
import { alpha, controlSurface } from '@/theme/themes';
import { dateOf, formatLongDate, formatNumber, todayKey } from '@/utils/date';
import { activityKcal, type Tempo } from '@/utils/movement';

const START_MINUTES = 30;
const MINUTE = 60000;

/** What to do, how hard, then the timer or the minutes afterwards. `?date=` adds to an earlier day, without the timer. */
export default function ActivityScreen() {
  const t = useTheme();
  const s = useStyles();
  const { green } = useMovementColors();
  const insets = useSafeAreaInsets();
  const { lang, tr } = useI18n();
  const { profile } = useProfile();
  const { run, counting, start, add } = useMovement();
  const toast = useToast();
  const params = useLocalSearchParams<{ date?: string }>();
  const past = params.date && params.date < todayKey() ? params.date : null;
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<ActivityGroup | 'common'>('common');
  const [chosen, setChosen] = useState<Activity | null>(null);
  const [tempo, setTempo] = useState<Tempo>('medium');
  const [byHand, setByHand] = useState(false);
  const weight = profile?.weightKg ?? 0;

  // Also right after „Старт“.
  useEffect(() => {
    if (run && !past) router.replace('/activity-run');
  }, [run, past]);

  const found = useMemo(
    () => findActivities(query, group),
    // lang: the names follow the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, group, lang]
  );

  const choose = (a: Activity) => {
    setChosen(a);
    setTempo(a.usual);
  };

  const save = async (minutes: number, how: Tempo) => {
    if (!chosen) return;
    const dayStart = dateOf(past ?? todayKey());
    dayStart.setHours(0, 0, 0, 0);
    // An earlier day gets it at noon; today it has just ended, but it stays in today.
    const startMs = past ? dayStart.getTime() + 12 * 60 * MINUTE : Math.max(dayStart.getTime(), Date.now() - minutes * MINUTE);
    const entry = await add(chosen.id, how, minutes, startMs, counting ? estimatedSteps(chosen, how, minutes) : 0);
    if (!entry) return;
    toast.show(savedText(chosen, entry.minutes, entry.kcal));
    leave();
  };

  const groups: { key: ActivityGroup | 'common'; label: string }[] = [
    { key: 'common', label: tr('Чести', 'Common') },
    { key: 'sport', label: tr('Спорт', 'Sport') },
    { key: 'outdoor', label: tr('Навън', 'Outdoors') },
    { key: 'home', label: tr('Вкъщи', 'At home') },
  ];

  return (
    <Screen
      title={tr('Каква дейност?', 'What activity?')}
      subtitle={past ? formatLongDate(past) : undefined}
      left={
        <IconButton onPress={leave} accessibilityLabel={tr('Назад', 'Back')}>
          <ChevronLeftIcon size={24} color={t.c.text} />
        </IconButton>
      }
    >
      <Input value={query} onChangeText={setQuery} placeholder={tr('Търси: баскетбол, ски, градина…', 'Search: basketball, skiing, garden…')} returnKeyType="search" autoCorrect={false} style={{ marginBottom: 12 }} />
      {query.trim() === '' && (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {groups.map((g) => (
              <Chip key={g.key} label={g.label} active={g.key === group} onPress={() => setGroup(g.key)} />
            ))}
          </ScrollView>
        </View>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 + (chosen ? 0 : insets.bottom) }}>
        {found.length === 0 ? (
          <EmptyState icon="search" title={tr('Няма такава дейност', 'No such activity')} text={tr('Избери най-близката до нея.', 'Pick the one closest to it.')} />
        ) : (
          <>
            <View style={s.grid}>
              {found.map((a) => {
                const on = a.id === chosen?.id;
                return (
                  <View key={a.id} style={s.cell}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => choose(a)}
                      style={({ pressed }) => [s.tile, on && { borderColor: green, backgroundColor: alpha(green, 0.12) }, pressed && { opacity: 0.8 }]}
                    >
                      <ActivityIcon name={a.icon} size={32} color={on ? green : t.c.accent} />
                      <Txt v="smallStrong" center numberOfLines={a.label.includes(' ') ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.7}>
                        {a.label}
                      </Txt>
                      <Txt v="caption" tone="textMuted" center numberOfLines={1}>
                        {tr('{n} ккал', '{n} kcal', { n: formatNumber(Math.round(activityKcal(a.met[on ? tempo : a.usual], weight, START_MINUTES))) })}
                      </Txt>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            <Txt v="caption" tone="textMuted" center style={{ marginTop: 10 }}>
              {tr('Калориите са за 30 минути при твоите {kg} кг.', 'Calories are for 30 minutes at your {kg} kg.', { kg: formatNumber(weight, 1) })}
            </Txt>
          </>
        )}
      </ScrollView>
      {chosen && (
        <View style={[s.panel, { paddingBottom: insets.bottom + 14 }]}>
          <Txt v="h3" numberOfLines={1}>
            {chosen.label}
          </Txt>
          <Row style={{ flexWrap: 'wrap' }}>
            {TEMPOS.map((x) => (
              <Chip key={x} label={tempoLabel(x)} active={x === tempo} onPress={() => setTempo(x)} />
            ))}
          </Row>
          <Row gap={10}>
            {!past && <GreenButton label={tr('Старт', 'Start now')} icon="timer" onPress={() => start(chosen.id, tempo, START_MINUTES)} />}
            <Button flex variant="secondary" label={tr('Въведи минути', 'Enter minutes')} icon={<ManualEntryIcon size={20} color={t.c.text} />} onPress={() => setByHand(true)} />
          </Row>
        </View>
      )}
      {chosen && byHand && <MinutesSheet title={tr('Колко продължи?', 'How long did it take?')} activity={chosen} tempo={tempo} onSave={save} onClose={() => setByHand(false)} />}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4.5 },
  cell: { width: '33.333%', padding: 4.5 },
  tile: {
    minHeight: 104,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: t.shape.radius,
    borderWidth: 2,
    borderColor: t.c.cardBorder,
    backgroundColor: controlSurface(t.fx, t.c).backgroundColor,
  },
  panel: {
    marginHorizontal: -t.shape.screen,
    paddingHorizontal: t.shape.screen,
    paddingTop: 14,
    gap: 12,
    backgroundColor: t.c.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: t.c.cardBorder,
  },
}));
