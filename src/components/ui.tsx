/**
 * Shared UI building blocks. Everything reads the active theme (colours, fonts, shapes, text size), so screens only
 * describe layout. <Txt> applies the theme's fonts and the user's text-size setting to every label.
 */
import * as Haptics from 'expo-haptics';
import { withIconColor } from './iconColor';
import { LineIcon, type IconKey } from './LineIcon';
import { useBottomRoom } from '@/hooks/useBottomRoom';
import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { TABULAR, TYPE, makeStyles, useTheme, type TypeVariant } from '@/theme/ThemeContext';
import { alpha, controlSurface, type Theme } from '@/theme/themes';
import type { Palette } from '@/theme/palette';

/** Widest the content column gets on tablets and in landscape. */
export const CONTENT_MAX_WIDTH = 720;

type Tone = keyof Pick<Palette, 'text' | 'textMuted' | 'textFaint' | 'accent' | 'onAccent' | 'danger' | 'warning' | 'success' | 'info' | 'protein' | 'fat' | 'carbs' | 'fiber' | 'water'>;

// ---- text -----------------------------------------------------------------------

interface TxtProps extends TextProps {
  v?: TypeVariant;
  tone?: Tone;
  color?: string;
  center?: boolean;
  /** a number: the theme's number font with tabular figures (`display` and `num` always are) */
  num?: boolean;
}

/** Which of the theme's fonts a text uses, and its size factor. */
function fontOf(t: Theme, v: TypeVariant, num?: boolean): { family: string; factor: number } {
  if (num || v === 'display' || v === 'num') return { family: t.font.num, factor: t.font.numScale };
  if (v === 'h1' || v === 'h2' || v === 'h3') return { family: t.font.display, factor: t.font.displayScale };
  return { family: t.font.body, factor: 1 };
}

export function Txt({ v = 'body', tone = 'text', color, center, num, style, ...rest }: TxtProps) {
  const t = useTheme();
  const flat = StyleSheet.flatten([TYPE[v] as TextStyle, style]) ?? {};
  const { family, factor } = fontOf(t, v, num);
  const fontSize = (flat.fontSize ?? 16) * t.scale * factor;
  const lineHeight = flat.lineHeight != null ? flat.lineHeight * t.scale * factor : undefined;
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[
        { fontFamily: family, color: t.c[tone] },
        flat,
        { fontSize, lineHeight },
        num ? { fontVariant: TABULAR } : null,
        color ? { color } : null,
        center ? { textAlign: 'center' } : null,
      ]}
    />
  );
}

export const Input = React.forwardRef<TextInput, TextInputProps & { big?: boolean }>(function Input({ style, big, ...rest }, ref) {
  const t = useTheme();
  const s = useStyles();
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={t.c.textFaint}
      selectionColor={t.c.accent}
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[s.input, { fontSize: (big ? 20 : 16) * t.scale }, big && s.inputBig, style]}
    />
  );
});

// ---- layout ---------------------------------------------------------------------

interface ScreenProps {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  left?: React.ReactNode;
  children: React.ReactNode;
  scroll?: boolean;
  scrollProps?: ScrollViewProps;
  scrollRef?: React.Ref<ScrollView>;
  padded?: boolean;
}

export function Screen({ title, subtitle, right, left, children, scroll, scrollProps, scrollRef, padded = true }: ScreenProps) {
  const t = useTheme();
  const s = useStyles();
  const room = useBottomRoom();
  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...scrollProps}
      // A floating tab bar (Deep Glass) covers the bottom of tab screens: leave room so the last row stays visible.
      contentContainerStyle={[padded && s.padX, s.column, { paddingBottom: 48 + room }, scrollProps?.contentContainerStyle]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && s.padX, s.column]}>{children}</View>
  );
  // left/right: in landscape the camera cutout or the 3-button navigation bar sits at the side.
  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      {t.fx.bgGradient && <GradientFill colors={t.fx.bgGradient} />}
      {t.fx.backdrop === 'glows' && <GlassBackdrop />}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {(title || right || left) && (
          <View style={[s.header, s.padX, s.column]}>
            {left}
            <View style={{ flex: 1 }}>
              {title ? (
                // Long translations ("Lebensmittel hinzufügen") wrap to a second line, then shrink a little.
                <Txt v="h1" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {title}
                </Txt>
              ) : null}
              {subtitle ? (
                <Txt v="small" tone="textMuted" numberOfLines={2}>
                  {subtitle}
                </Txt>
              ) : null}
            </View>
            {right}
          </View>
        )}
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Top-to-bottom gradient behind a screen (the glass theme). */
export function GradientFill({ colors, style }: { colors: readonly [string, string]; style?: StyleProp<ViewStyle> }) {
  return (
    <Svg style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Defs>
        <LinearGradient id="screen-bg" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="1" stopColor={colors[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#screen-bg)" />
    </Svg>
  );
}

/** Soft colour glows behind every screen (Deep Glass): static, drawn once, no animation and no blur. */
export function GlassBackdrop() {
  const glows: [string, string, string, string, string, number][] = [
    ['glow-a', '15%', '10%', '60%', '#6366F1', 0.55],
    ['glow-b', '90%', '30%', '50%', '#0EA5E9', 0.45],
    ['glow-c', '60%', '95%', '60%', '#EC4899', 0.35],
  ];
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        {glows.map(([id, cx, cy, r, color, opacity]) => (
          <RadialGradient key={id} id={id} cx={cx} cy={cy} rx={r} ry="40%" fx={cx} fy={cy}>
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {glows.map(([id]) => (
        <Rect key={id} x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      ))}
    </Svg>
  );
}

/** rgba(…, 0.12) and the like: Android draws a card's elevation shadow through such a background as a grey box. */
const SEE_THROUGH = /^rgba\(.*,\s*(0?\.\d+|0)\s*\)$/;

export function Card({ children, style, onPress, tight }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; tight?: boolean }) {
  const s = useStyles();
  const bg = StyleSheet.flatten(style)?.backgroundColor;
  const flat = typeof bg === 'string' && SEE_THROUGH.test(bg) ? s.flat : null;
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, tight && s.cardTight, flat, pressed && s.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, tight && s.cardTight, flat, style]}>{children}</View>;
}

export function SectionHeader({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  const s = useStyles();
  return (
    <View style={[s.sectionHeader, style]}>
      <Txt v="h3" style={{ flex: 1 }}>
        {title}
      </Txt>
      {action && (
        <Pressable onPress={onAction} hitSlop={10}>
          <Txt v="smallStrong" tone="accent">
            {action}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

export function Row({ children, gap = 8, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const s = useStyles();
  return <View style={[s.divider, style]} />;
}

// ---- controls -------------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  icon?: React.ReactNode;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  flex?: boolean;
}

export function Button({ label, variant = 'primary', icon, small, style, flex, disabled, onPressIn, ...rest }: ButtonProps) {
  const t = useTheme();
  const s = useStyles();
  // Deep Glass: the main button is frosted glass with a light edge instead of a solid accent fill.
  const glass = variant === 'primary' && t.fx.buttonStyle === 'glass';
  const bg = glass ? 'rgba(255,255,255,0.14)' : { primary: t.c.accent, secondary: t.c.surfaceAlt, ghost: 'transparent', danger: t.c.dangerSoft }[variant];
  const fg = glass ? t.c.text : { primary: t.c.onAccent, secondary: t.c.text, ghost: t.c.accent, danger: t.c.danger }[variant];
  return (
    <Pressable
      disabled={disabled}
      {...rest}
      onPressIn={(e) => {
        // a short tick under the finger for the main action, in every theme
        if (variant === 'primary') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPressIn?.(e);
      }}
      style={({ pressed }) => [
        s.button,
        small && s.buttonSmall,
        { backgroundColor: bg },
        // a light edge, a little brighter on top like light catching the glass
        glass && { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderTopColor: 'rgba(255,255,255,0.6)' },
        variant === 'primary' && !glass && !disabled && s.buttonGlow,
        flex && { flex: 1 },
        glass && pressed && !disabled && { transform: [{ scale: 0.97 }] },
        ((pressed && !glass) || disabled) && { opacity: disabled ? 0.45 : 0.8 },
        style,
      ]}
    >
      {glass ? withIconColor(icon, fg) : icon}
      <Txt v={small ? 'smallStrong' : 'bodyStrong'} color={fg} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function IconButton({ children, onPress, size = 44, style, tint, accessibilityLabel }: { children: React.ReactNode; onPress?: () => void; size?: number; style?: StyleProp<ViewStyle>; tint?: string; accessibilityLabel?: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: tint ?? t.c.surface },
        pressed && { opacity: 0.7 },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon, style, color }: { label: string; active?: boolean; onPress?: () => void; icon?: React.ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  const t = useTheme();
  const s = useStyles();
  const activeBg = color ?? t.c.accent;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.chip, active && { backgroundColor: activeBg, borderColor: activeBg }, pressed && { opacity: 0.75 }, style]}>
      {icon}
      <Txt v="smallStrong" color={active ? t.c.onAccent : t.c.text} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange, style }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const s = useStyles();
  return (
    <View style={[s.segmented, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segment, active && { backgroundColor: t.c.accent }]}>
            <Txt v="smallStrong" color={active ? t.c.onAccent : t.c.textMuted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} center>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontal progress bar; `value / max`, optional color, thin or regular. */
export function Bar({ value, max, color, height = 10, style, marker }: { value: number; max: number; color?: string; height?: number; style?: StyleProp<ViewStyle>; marker?: number }) {
  const t = useTheme();
  const pct = max > 0 ? Math.max(0, Math.min(value / max, 1)) : 0;
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: t.c.track, overflow: 'hidden' }, style]}>
      <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: height / 2, backgroundColor: color ?? t.c.accent }} />
      {marker != null && max > 0 && (
        <View style={{ position: 'absolute', left: `${Math.min(marker / max, 1) * 100}%`, top: 0, bottom: 0, width: 2, backgroundColor: t.c.text, opacity: 0.6 }} />
      )}
    </View>
  );
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Badge({ label, color, soft }: { label: string; color: string; soft?: string }) {
  return (
    <View style={{ backgroundColor: soft ?? `${color}22`, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, alignSelf: 'flex-start' }}>
      <Txt v="caption" color={color} style={{ fontWeight: '700' }}>
        {label}
      </Txt>
    </View>
  );
}

/** `icon` — a line icon by name (drawn in `tint`) or an icon element — sits in a soft circle of `tint` (default: the accent). */
export function EmptyState({ icon, tint, title, text, children }: { icon?: IconKey | React.ReactElement; tint?: string; title: string; text?: string; children?: React.ReactNode }) {
  const t = useTheme();
  const glyph = typeof icon === 'string' ? <LineIcon name={icon} size={34} color={tint ?? t.c.accent} /> : icon;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 6 }}>
      {glyph ? (
        <View style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 8, backgroundColor: alpha(tint ?? t.c.accent, 0.12) }}>{glyph}</View>
      ) : null}
      <Txt v="h3" center>
        {title}
      </Txt>
      {text ? (
        <Txt v="small" tone="textMuted" center>
          {text}
        </Txt>
      ) : null}
      {children}
    </View>
  );
}

/** Android draws an edge-to-edge app behind the keyboard: the sheet has to make room for it itself. The height comes without
 * the navigation bar. 0 on iOS, where KeyboardAvoidingView does it. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'ios') return;
    const shown = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/** Bottom sheet built on Modal: tap outside or the back button to close. */
export function Sheet({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Full-size tap target behind the sheet: on wide screens the sheet is narrower, so the sides close it too. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={{ flex: 1 }} pointerEvents="none" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + keyboard + 8 }]}>
          <View style={s.handle} />
          {title ? (
            <Txt v="h2" style={{ marginBottom: 12 }}>
              {title}
            </Txt>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.c.bg },
  padX: { paddingHorizontal: t.shape.screen },
  // Tablets, foldables and landscape: keep a readable column instead of stretching cards across the screen.
  column: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, paddingBottom: 14 },
  card: {
    backgroundColor: t.c.card,
    borderRadius: t.shape.radius,
    padding: t.shape.padding,
    marginBottom: t.shape.gap,
    borderWidth: t.shape.border,
    borderColor: t.c.cardBorder,
    shadowColor: t.c.shadow,
    shadowOpacity: t.fx.elevation ? 0.06 : 0,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: t.fx.elevation ? 1 : 0,
    boxShadow: t.fx.cardShadow,
  },
  cardTight: { padding: Math.round(t.shape.padding * 0.78) },
  flat: { elevation: 0, shadowOpacity: 0, boxShadow: [] },
  pressed: { opacity: 0.85 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 10 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: t.c.border, marginVertical: 12 },
  input: {
    backgroundColor: t.c.surfaceAlt,
    color: t.c.text,
    fontFamily: t.font.body,
    borderRadius: t.shape.control,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: t.c.border,
  },
  inputBig: { fontWeight: '700', textAlign: 'center', paddingVertical: 12 },
  button: {
    minHeight: 52,
    borderRadius: t.shape.control + 2,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonSmall: { minHeight: 40, borderRadius: Math.max(t.shape.control - 2, 4), paddingHorizontal: 14 },
  buttonGlow: { boxShadow: t.fx.buttonShadow },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: t.shape.chip,
    borderWidth: 1,
    ...controlSurface(t.fx, t.c),
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: t.shape.control,
    padding: 4,
    gap: 4,
    backgroundColor: controlSurface(t.fx, t.c).backgroundColor,
    ...(t.fx.backdrop === 'glows' ? { borderWidth: 1, borderColor: t.c.cardBorder } : null),
  },
  segment: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, borderRadius: Math.max(t.shape.control - 3, 3), alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: t.c.overlay },
  sheet: {
    backgroundColor: t.c.surface,
    borderTopLeftRadius: t.shape.radius >= 16 ? 28 : t.shape.radius + 4,
    borderTopRightRadius: t.shape.radius >= 16 ? 28 : t.shape.radius + 4,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '88%',
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: t.c.border, marginBottom: 14 },
}));
