import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, G } from 'react-native-svg';
import { Chip, Row, Txt } from '@/components/ui';
import { categoryLabel } from '@/data/foods';
import { PLATE_PICTURE, PLATE_PIECES } from '@/data/platePieces';
import { useReduceMotion } from '@/hooks/useAccessibility';
import { useTween } from '@/hooks/useTween';
import { makeStyles, useTheme } from '@/theme/ThemeContext';
import type { FoodCategory, FoodEntry, MealType, Nutrients } from '@/types';
import { MEALS, formatNumber } from '@/utils/date';
import { newPieces, plateOf, plateSlots, ringShares, type PlatePiece, type PlateView } from '@/utils/plate';
import { useI18n } from '@/i18n';

interface PlateProps {
  /** the day the entries belong to; null while they are loading */
  day: string | null;
  entries: FoodEntry[];
  totals: Nutrients;
  carbs: number;
  goalKcal: number;
  /** the screen is on top: food added elsewhere waits for it and falls when the person is looking */
  focused: boolean;
  categoryOf: (e: FoodEntry) => FoodCategory;
  onOpen: (title: string, entries: FoodEntry[]) => void;
}

const MAX_WIDTH = 340;
const RING = 9;

/**
 * "Живата чиния" (owner, 28.12.2026): every food group eaten that day is a photo on the plate, drinks stand beside it, and
 * the ring around it fills up to the day's goal in the colours of protein, fat and carbs.
 */
export function Plate({ day, entries, totals, carbs, goalKcal, focused, categoryOf, onOpen }: PlateProps) {
  const s = useStyles();
  const { tr } = useI18n();
  // Asked here and not by each piece: a new piece must know it before it falls.
  const still = useReduceMotion();
  const [meal, setMeal] = useState<MealType | null>(null);
  const [width, setWidth] = useState(0);
  const [seen, setSeen] = useState<{ view: PlateView | null; falling: string[] }>({ view: null, falling: [] });

  const meals = MEALS.filter((m) => entries.some((e) => e.meal === m.key));
  const shownMeal = meals.some((m) => m.key === meal) ? meal : null;
  const { pieces, glasses, more } = plateOf(shownMeal ? entries.filter((e) => e.meal === shownMeal) : entries, categoryOf);

  const view: PlateView = { scope: `${day}|${shownMeal ?? ''}`, keys: [...pieces, ...glasses].map((p) => p.key) };
  if (focused && (seen.view?.scope !== view.scope || seen.view.keys.join() !== view.keys.join())) setSeen({ view, falling: newPieces(seen.view, view) });
  const waiting = focused ? [] : newPieces(seen.view, view);

  const box = Math.min(width, MAX_WIDTH);
  const ring = box * 0.88;
  const plate = ring - RING * 2 - 6;
  const inset = (box - plate) / 2;
  const glass = box * 0.18;
  const slots = plateSlots(pieces.length);
  const show = (p: PlatePiece) => onOpen(categoryLabel(p.key), p.entries);
  const piece = (p: PlatePiece, x: number, y: number, size: number) =>
    !waiting.includes(p.key) && <Piece key={`${view.scope}|${p.key}`} piece={p} x={x} y={y} size={size} order={seen.falling.indexOf(p.key)} still={still} onPress={() => show(p)} />;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {meals.length > 1 && (
        <Row gap={8} style={{ flexWrap: 'wrap', justifyContent: 'center', marginBottom: 12 }}>
          <Chip label={tr('Цял ден', 'Whole day')} active={!shownMeal} onPress={() => setMeal(null)} />
          {meals.map((m) => (
            <Chip key={m.key} label={m.label} active={shownMeal === m.key} onPress={() => setMeal(m.key)} />
          ))}
        </Row>
      )}
      {box > 0 && (
        <View style={{ width: box, height: ring, alignSelf: 'center' }}>
          <View style={{ position: 'absolute', left: (box - ring) / 2 }}>
            <MacroRing size={ring} totals={totals} carbs={carbs} goalKcal={goalKcal} />
          </View>
          <Image source={PLATE_PICTURE} style={{ position: 'absolute', left: inset, top: (ring - plate) / 2, width: plate, height: plate }} accessible={false} />
          {pieces.map((p, i) => piece(p, inset + slots[i].x * plate, (ring - plate) / 2 + slots[i].y * plate, slots[i].size * plate))}
          {/* the free corners beside the round plate */}
          {glasses.map((p, i) => piece(p, box - glass / 2, i === 0 ? glass / 2 : ring - glass / 2, glass))}
          {more.length > 0 && (
            <Pressable
              onPress={() => onOpen(tr('Още в чинията', 'More on the plate'), more.flatMap((p) => p.entries))}
              accessibilityRole="button"
              accessibilityLabel={tr('Още {n} {n|група храни|групи храни}', '{n} more food {n|group|groups}', { n: more.length })}
              hitSlop={6}
              style={({ pressed }) => [s.more, pressed && { opacity: 0.75 }]}
            >
              <Txt v="smallStrong" tone="accent">
                +{more.length}
              </Txt>
            </Pressable>
          )}
          {day != null && entries.length === 0 && (
            <View style={s.empty} pointerEvents="none">
              <Txt v="smallStrong" center color="#F2EFE9" style={{ width: plate * 0.6 }}>
                {tr('Чинията е празна. Добави първата храна за деня.', 'The plate is empty. Add your first food of the day.')}
              </Txt>
            </View>
          )}
        </View>
      )}
      <Txt v="caption" tone="textFaint" center style={{ marginTop: 8 }}>
        {entries.length > 0 ? tr('Докосни храна в чинията, за да я видиш.', 'Tap a food on the plate to see it.') : ' '}
      </Txt>
    </View>
  );
}

function MacroRing({ size, totals, carbs, goalKcal }: { size: number; totals: Nutrients; carbs: number; goalKcal: number }) {
  const t = useTheme();
  const { tr } = useI18n();
  const target = ringShares({ protein: totals.protein * 4, fat: totals.fat * 9, carbs: carbs * 4 }, totals.kcal, goalKcal);
  const protein = useTween(target.protein, 700, 0);
  const fat = useTween(target.fat, 700, 0);
  const carb = useTween(target.carbs, 700, 0);
  const rest = useTween(target.rest, 700, 0);
  const r = (size - RING) / 2;
  const round = 2 * Math.PI * r;
  const arcs = [
    { from: 0, part: protein, color: t.c.protein },
    { from: protein, part: fat, color: t.c.fat },
    { from: protein + fat, part: carb, color: t.c.carbs },
    { from: protein + fat + carb, part: rest, color: t.c.textMuted },
  ];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={tr('{kcal} от {goal} ккал', '{kcal} of {goal} kcal', { kcal: formatNumber(totals.kcal), goal: formatNumber(goalKcal) })}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.c.track} strokeWidth={RING} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          {arcs.map((a, i) =>
            a.part > 0.002 ? <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={a.color} strokeWidth={RING} fill="none" strokeDasharray={`${a.part * round} ${round}`} strokeDashoffset={-a.from * round} /> : null
          )}
        </G>
      </Svg>
    </View>
  );
}

/** `order`: its turn in falling onto the plate, -1 when it has been lying there. x and y are its middle. */
function Piece({ piece, x, y, size, order, still, onPress }: { piece: PlatePiece; x: number; y: number; size: number; order: number; still: boolean; onPress: () => void }) {
  const { tr } = useI18n();
  // Fixed layout size, moved and scaled by transforms only, so a new neighbour makes it slide aside smoothly.
  const [base] = useState(size);
  const [fall] = useState(() => new Animated.Value(order >= 0 ? 0 : 1));
  const [place] = useState(() => ({ x: new Animated.Value(x), y: new Animated.Value(y), scale: new Animated.Value(1) }));

  useEffect(() => {
    if (order < 0) return;
    if (still) {
      fall.setValue(1);
      return;
    }
    const delay = 250 + order * 120;
    const animation = Animated.timing(fall, { toValue: 1, duration: 550, delay, easing: Easing.bezier(0.2, 1.3, 0.4, 1), useNativeDriver: true });
    animation.start();
    const tick = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined), delay + 180);
    return () => {
      animation.stop();
      clearTimeout(tick);
      fall.setValue(1);
    };
    // Falls once, when it comes onto the plate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const to = (value: Animated.Value, toValue: number) => (still ? Animated.timing(value, { toValue, duration: 0, useNativeDriver: true }) : Animated.spring(value, { toValue, friction: 9, tension: 60, useNativeDriver: true }));
    const animation = Animated.parallel([to(place.x, x), to(place.y, y), to(place.scale, size / base)]);
    animation.start();
    return () => animation.stop();
  }, [place, x, y, size, base, still]);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: -base / 2,
        top: -base / 2,
        width: base,
        height: base,
        opacity: fall.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { translateX: place.x },
          { translateY: Animated.add(place.y, fall.interpolate({ inputRange: [0, 1], outputRange: [-0.18 * base, 0] })) },
          { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['5deg', '0deg'] }) },
          { scale: Animated.multiply(place.scale, fall.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] })) },
        ],
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={tr('{group}, {kcal} ккал', '{group}, {kcal} kcal', { group: categoryLabel(piece.key), kcal: formatNumber(piece.kcal) })}
        style={({ pressed }) => [{ width: '100%', height: '100%' }, pressed && { opacity: 0.8 }]}
      >
        <Image source={PLATE_PIECES[piece.key]} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Pressable>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  more: { position: 'absolute', left: 0, bottom: 0, minWidth: 44, height: 44, borderRadius: 22, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.accentSoft },
  empty: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
}));
