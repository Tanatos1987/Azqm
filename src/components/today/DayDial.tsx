import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, View, type GestureResponderEvent } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { Txt } from '@/components/ui';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { categoryLabel } from '@/data/foods';
import { PLATE_PIECES } from '@/data/platePieces';
import { getFastsBetween } from '@/db/queries';
import { useScreenReader } from '@/hooks/useAccessibility';
import { formatDuration } from '@/hooks/useFasting';
import { useTheme } from '@/theme/ThemeContext';
import type { FastRecord, FoodCategory, FoodEntry } from '@/types';
import { dateOf, formatNumber, minuteOfDay, shiftDateKey, todayKey } from '@/utils/date';
import { LAST_MINUTE, angleOf, clockNote, fastArcs, kcalUntil, mealsOnDial, minuteAt, onRing, passed } from '@/utils/dayClock';
import { useI18n } from '@/i18n';

interface DayDialProps {
  day: string | null;
  entries: FoodEntry[];
  focused: boolean;
  /** the running fast, and the goal for the next one */
  active: FastRecord | null;
  goalHours: number;
  categoryOf: (e: FoodEntry) => FoodCategory;
  onOpen: (title: string, entries: FoodEntry[]) => void;
}

const MAX_WIDTH = 330;
const BAND = 24;
const PIECE = 44;
const KNOB = 28;
/** a finger that moved less than this tapped; more, and it drags the hand */
const DRAG = 6;

const hm = (minute: number) => `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`;

/** "Денят като часовник" (owner, 28.12.2026): 24 hours with the meals at their hour, the fast as an arc and a hand to drag. */
export function DayDial({ day, entries, focused, active, goalHours, categoryOf, onOpen }: DayDialProps) {
  const t = useTheme();
  const { tr } = useI18n();
  const db = useSQLiteContext();
  const { version } = useDataRefresh();
  const reader = useScreenReader();
  const [width, setWidth] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [fasts, setFasts] = useState<FastRecord[]>([]);
  const [picked, setPicked] = useState<{ day: string; minute: number } | null>(null);
  const touch = useRef({ x: 0, y: 0, dragging: false });

  useEffect(() => {
    if (!day) return;
    let alive = true;
    getFastsBetween(db, dateOf(day).toISOString(), dateOf(shiftDateKey(day, 1)).toISOString()).then((f) => alive && setFasts(f));
    return () => {
      alive = false;
    };
  }, [db, day, version]);

  useEffect(() => {
    if (!focused) return;
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 20000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [focused]);

  const isToday = day === todayKey();
  const chosen = picked != null && picked.day === day;
  const minute = chosen ? picked.minute : isToday ? minuteOfDay(now.toISOString()) : LAST_MINUTE;
  const kcal = kcalUntil(entries, minute);
  const meals = mealsOnDial(entries, categoryOf);
  const note = clockNote({ isToday, active, entries, goalHours, now });

  const box = Math.min(width, MAX_WIDTH);
  const c = box / 2;
  const r = c - PIECE / 2;
  const at = (m: number, radius = r) => {
    const a = (angleOf(m) * Math.PI) / 180;
    return { x: c + radius * Math.sin(a), y: c - radius * Math.cos(a) };
  };
  const arc = (from: number, to: number) => {
    const a = at(from);
    const b = at(Math.min(to, from + 1439));
    return `M${a.x},${a.y}A${r},${r} 0 ${to - from > 720 ? 1 : 0} 1 ${b.x},${b.y}`;
  };
  const move = (m: number) => day && setPicked({ day, minute: m });
  const point = (e: GestureResponderEvent) => ({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
  const hand = at(minute);

  // The finger layer lies over the meals and opens them itself, so that a drag may start on one. A screen reader finds only
  // what is on top: for it the meals come last.
  const mealButtons = meals.map((m) => {
    const p = at(m.minute);
    return (
      <Pressable
        key={m.minute}
        onPress={() => onOpen(hm(m.minute), m.entries)}
        accessibilityRole="button"
        accessibilityLabel={`${hm(m.minute)}, ${categoryLabel(m.key)}, ${formatNumber(m.kcal)} ${tr('ккал', 'kcal')}`}
        style={{ position: 'absolute', left: p.x - PIECE / 2, top: p.y - PIECE / 2, width: PIECE, height: PIECE, opacity: passed(m.minute, minute) ? 1 : 0.35 }}
      >
        <Image source={PLATE_PIECES[m.key]} style={{ width: PIECE, height: PIECE }} resizeMode="contain" />
      </Pressable>
    );
  });

  const text = `${hm(minute)}, ${formatNumber(kcal)} ${tr('ккал', 'kcal')}`;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {box > 0 && (
        <View style={{ width: box, height: box, alignSelf: 'center' }}>
          <Svg width={box} height={box}>
            <Circle cx={c} cy={c} r={r} stroke={t.c.track} strokeWidth={BAND} fill="none" />
            {fastArcs(fasts, day ?? todayKey(), now).map((a, i) => (
              <Path key={i} d={arc(a.from, a.to)} stroke={t.c.fast} strokeWidth={BAND} fill="none" />
            ))}
            {[0, 6, 12, 18].map((h) => {
              const p = at(h * 60, r - BAND / 2 - 14);
              return (
                <SvgText key={h} x={p.x} y={p.y + 5} fill={t.c.textMuted} fontSize={14} fontWeight="600" textAnchor="middle">
                  {h}
                </SvgText>
              );
            })}
          </Svg>
          {!reader && mealButtons}
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: hand.x - KNOB / 2, top: hand.y - KNOB / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: t.c.text, borderWidth: 4, borderColor: t.c.bg }}
          />
          {/* The whole dial takes the finger, but only on the ring; in the middle the page scrolls as usual. */}
          <View
            style={{ position: 'absolute', left: 0, top: 0, width: box, height: box }}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={tr('Стрелка на деня', 'Hand of the day')}
            accessibilityValue={{ text }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => move(Math.max(0, Math.min(minute + (e.nativeEvent.actionName === 'increment' ? 30 : -30), LAST_MINUTE)))}
            onStartShouldSetResponder={(e) => {
              const p = point(e);
              return onRing(p.x - c, p.y - c, r);
            }}
            onResponderGrant={(e) => {
              touch.current = { ...point(e), dragging: false };
              // true: the page behind must not take the finger over and scroll
              return true;
            }}
            onResponderMove={(e) => {
              const p = point(e);
              if (Math.hypot(p.x - touch.current.x, p.y - touch.current.y) > DRAG) touch.current.dragging = true;
              if (touch.current.dragging) move(minuteAt(p.x - c, p.y - c));
            }}
            onResponderRelease={(e) => {
              if (touch.current.dragging) return;
              const p = point(e);
              const meal = meals.find((m) => Math.hypot(at(m.minute).x - p.x, at(m.minute).y - p.y) < PIECE / 2);
              if (meal) onOpen(hm(meal.minute), meal.entries);
              else move(minuteAt(p.x - c, p.y - c));
            }}
            onResponderTerminationRequest={() => false}
          />
          {reader && mealButtons}
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="display" num>
              {hm(minute)}
            </Txt>
            <Txt v="small" tone="textMuted">
              {tr('{kcal} ккал дотук', '{kcal} kcal so far', { kcal: formatNumber(kcal) })}
            </Txt>
            {chosen && (
              <Pressable onPress={() => setPicked(null)} hitSlop={12} accessibilityRole="button" style={{ marginTop: 6 }}>
                <Txt v="smallStrong" tone="accent">
                  {isToday ? tr('Към сега', 'Back to now') : tr('Към края на деня', 'To the end of the day')}
                </Txt>
              </Pressable>
            )}
          </View>
        </View>
      )}
      <Txt v="small" tone="textMuted" center style={{ marginTop: 10 }}>
        {note?.kind === 'fasting'
          ? tr('В пост от {duration} (цел {h} ч).', 'Fasting for {duration} (goal {h} h).', { duration: formatDuration(note.minutes * 60000, false), h: note.goalHours })
          : note?.kind === 'window'
            ? tr('Още {duration} до края на прозореца за хранене.', '{duration} left of your eating window.', { duration: formatDuration(note.minutes * 60000, false) })
            : tr('Завърти стрелката с пръст, за да видиш деня час по час.', 'Turn the hand with your finger to see the day hour by hour.')}
      </Txt>
    </View>
  );
}
