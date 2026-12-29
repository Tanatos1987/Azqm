import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import type { Sex } from '@/types';
import { usePro } from '@/context/ProContext';
import { useSettings } from '@/context/SettingsContext';
import { useTheme } from '@/theme/ThemeContext';
import { effectiveChoice } from '@/utils/proChoice';
import { useI18n } from '@/i18n';
import { AzqmBodyView } from '../../modules/azqm-body';
import { PRO_BODY_STYLES, isAdult, personFor, shapeOf, type BodyStyle } from './figure/body';
import { FIGURE_PICTURES } from './figure/pictures';
import { DrawnFigure } from './figure/DrawnFigure';

interface BodyFigureProps {
  bmi: number;
  sex: Sex;
  /** null while it is not typed yet */
  age: number | null;
  /** height in px; the width follows the 2:3 box */
  size?: number;
  /** BMI the figure starts from on first render, so it visibly changes into `bmi` */
  fromBmi?: number;
  /** a figure being tried on; without it the saved one */
  style?: BodyStyle | null;
}

/** Can this build and this person see the living figures at all? */
export function hasLivingFigure(age: number | null): boolean {
  return AzqmBodyView != null && isAdult(age);
}

/**
 * The body on Progress and in the profile (owner, 28.12.2026): a living person, a 3D mannequin or a scanner that slims and
 * fills out with the BMI. Drawn by modules/azqm-body; under 18 and where that is missing, the November silhouette.
 */
export function BodyFigure({ bmi, sex, age, size = 240, fromBmi, style }: BodyFigureProps) {
  const t = useTheme();
  const { tr } = useI18n();
  const { bodyStyle, bodyPerson } = useSettings();
  const { isPro } = usePro();
  const focused = useIsFocused();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<BodyStyle | null>(null);
  const [wasFocused, setWasFocused] = useState(focused);
  // Every time the screen is opened: the change from `fromBmi` plays again, and a figure that failed gets another try.
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (focused) {
      setReady(false);
      setFailed(null);
    }
  }

  if (!AzqmBodyView || !isAdult(age)) return <DrawnFigure bmi={bmi} sex={sex} size={size} fromBmi={fromBmi} />;

  const look = effectiveChoice<BodyStyle>(bodyStyle, 'person', PRO_BODY_STYLES, isPro, style ?? null);
  const person = personFor(sex, age, bodyPerson);
  const box = { width: (size * 2) / 3, height: size };
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={tr('Фигура при BMI {bmi}', 'Figure at a BMI of {bmi}', { bmi: bmi.toFixed(1) })}
      // The scanner is made of light and cannot be seen on a light card.
      style={[box, look === 'scan' && !t.dark && { backgroundColor: '#15181D', borderRadius: t.shape.radius, overflow: 'hidden' }]}
    >
      {failed === look ? (
        // A phone whose graphics chip gives up still gets the person, just not reshaped.
        <Image source={FIGURE_PICTURES[person]} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      ) : (
        <AzqmBodyView
          style={{ flex: 1 }}
          kind={look}
          person={person}
          sex={sex}
          shape={shapeOf(look, ready ? bmi : (fromBmi ?? bmi))}
          playing={focused}
          onReady={() => setReady(true)}
          onFail={() => setFailed(look)}
        />
      )}
    </View>
  );
}
