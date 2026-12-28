import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { Badge, Button, Row, Sheet, Txt } from '@/components/ui';
import { usePro } from '@/context/ProContext';
import { makeStyles, useTheme } from '@/theme/ThemeContext';
import type { Sex } from '@/types';
import { useI18n } from '@/i18n';
import { BODY_STYLES, PRO_BODY_STYLES, type BodyStyle, type PersonId } from './body';
import { bodyStyleName } from './names';
import { FIGURE_PICTURES } from './pictures';

interface BodySheetProps {
  visible: boolean;
  onClose: () => void;
  value: BodyStyle;
  sex: Sex;
  person: PersonId;
  onStyle: (style: BodyStyle) => void;
  onOtherPerson: () => void;
}

/** "Смени фигурата": the three figures side by side and the other person of the same sex. */
export function BodySheet({ visible, onClose, value, sex, person, onStyle, onOtherPerson }: BodySheetProps) {
  const t = useTheme();
  const s = useStyles();
  const { tr } = useI18n();
  const { isPro } = usePro();
  return (
    <Sheet visible={visible} onClose={onClose} title={tr('Смени фигурата', 'Change the figure')}>
      <Row gap={8} style={{ alignItems: 'stretch' }}>
        {BODY_STYLES.map((style) => {
          const active = style === value;
          const pro = PRO_BODY_STYLES.includes(style);
          return (
            <Pressable
              key={style}
              onPress={() => onStyle(style)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${bodyStyleName(style)}${pro && !isPro ? ', Pro' : ''}`}
              style={({ pressed }) => [s.tile, active && { borderColor: t.c.accent }, pressed && { opacity: 0.8 }]}
            >
              <View style={s.stage}>
                <Image source={FIGURE_PICTURES[style === 'person' ? person : (`${style}-${sex}` as const)]} style={s.picture} resizeMode="contain" />
              </View>
              <Txt v="smallStrong" center>
                {bodyStyleName(style)}
              </Txt>
              {pro ? (
                <View style={{ alignItems: 'center' }}>
                  <Badge label="Pro" color={t.c.accent} soft={t.c.accentSoft} />
                </View>
              ) : (
                <Txt v="caption" tone="textMuted" center>
                  {tr('безплатно', 'free')}
                </Txt>
              )}
            </Pressable>
          );
        })}
      </Row>
      {value === 'person' && <Button label={tr('Друг човек', 'Another person')} variant="secondary" onPress={onOtherPerson} style={{ marginTop: 14 }} />}
      <Txt v="caption" tone="textMuted" center style={{ marginTop: 14 }}>
        {tr('Фигурата е ориентировъчна, не е снимка на твоето тяло.', 'The figure is only a guide, not a photo of your body.')}
      </Txt>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  tile: { flex: 1, gap: 6, padding: 8, borderRadius: t.shape.radius, borderWidth: 2, borderColor: 'transparent', backgroundColor: t.c.surfaceAlt },
  // The people were photographed in a dark studio and the scanner is made of light: both need a dark stage in every theme.
  stage: { borderRadius: Math.max(4, t.shape.radius - 6), backgroundColor: '#15181D', paddingVertical: 10, alignItems: 'center' },
  picture: { width: '100%', height: 128 },
}));
