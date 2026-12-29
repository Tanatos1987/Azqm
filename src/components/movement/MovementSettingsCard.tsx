import React from 'react';
import { Alert, Linking, Switch, View } from 'react-native';
import { Card, IconButton, Row, Txt } from '@/components/ui';
import { MinusIcon, PlusIcon } from '@/components/icons';
import { useMovement } from '@/context/MovementContext';
import { useSettings } from '@/context/SettingsContext';
import { getDiet } from '@/data/diets';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { formatNumber } from '@/utils/date';
import { movementSettings } from '@/utils/widgetState';

/** „Движение“ in Settings. */
export function MovementSettingsCard() {
  const t = useTheme();
  const { tr } = useI18n();
  const { stepGoal, movementInGoal, dietId, update } = useSettings();
  const { support, counting, enableSteps, disableSteps } = useMovement();
  const noCalories = getDiet(dietId).noCalories === true;

  const toggleSteps = async (on: boolean) => {
    if (!on) return disableSteps();
    if ((await enableSteps()) !== 'blocked') return;
    Alert.alert(
      tr('Крачките са спрени от Android', 'Android has turned off steps'),
      tr('Разреши „Физическа активност“ за Azqm в настройките на телефона.', 'Allow “Physical activity” for Azqm in the phone’s settings.'),
      [
        { text: tr('Отказ', 'Cancel'), style: 'cancel' },
        { text: tr('Отвори настройките', 'Open settings'), onPress: () => Linking.openSettings() },
      ]
    );
  };
  const shiftGoal = (by: number) => update({ stepGoal: movementSettings({ stepGoal: stepGoal + by }).stepGoal });

  return (
    <Card style={{ gap: 16 }}>
      {support === 'none' ? (
        <Txt v="small" tone="textMuted">
          {tr('На този телефон крачките не могат да се броят. Дейностите работят.', 'This phone can’t count steps. Activities work.')}
        </Txt>
      ) : (
        <>
          <Toggle title={tr('Крачки', 'Steps')} text={tr('Броят се сами и остават на телефона.', 'Counted automatically; they stay on your phone.')} on={counting} onToggle={toggleSteps} />
          <Row gap={10}>
            <Txt v="bodyStrong" style={{ flex: 1 }}>
              {tr('Цел за деня', 'Daily goal')}
            </Txt>
            <IconButton size={38} tint={t.c.surfaceAlt} accessibilityLabel={tr('По-малко крачки', 'Fewer steps')} onPress={() => shiftGoal(-1000)}>
              <MinusIcon size={18} color={t.c.text} />
            </IconButton>
            <Txt v="bodyStrong" num center style={{ minWidth: 62 }}>
              {formatNumber(stepGoal)}
            </Txt>
            <IconButton size={38} tint={t.c.surfaceAlt} accessibilityLabel={tr('Повече крачки', 'More steps')} onPress={() => shiftGoal(1000)}>
              <PlusIcon size={18} color={t.c.text} />
            </IconButton>
          </Row>
        </>
      )}
      {!noCalories && (
        <Toggle
          title={tr('Движението увеличава калориите за деня', 'Movement raises the calories for the day')}
          text={tr(
            'Добавя се само това, което е над активността в профила ти.',
            'Only what goes beyond the activity level in your profile is added.'
          )}
          on={movementInGoal}
          onToggle={(on) => update({ movementInGoal: on })}
        />
      )}
    </Card>
  );
}

function Toggle({ title, text, on, onToggle }: { title: string; text: string; on: boolean; onToggle: (on: boolean) => void }) {
  const t = useTheme();
  return (
    <Row gap={12}>
      <View style={{ flex: 1 }}>
        <Txt v="bodyStrong">{title}</Txt>
        <Txt v="small" tone="textMuted">
          {text}
        </Txt>
      </View>
      <Switch accessibilityLabel={title} value={on} onValueChange={onToggle} trackColor={{ true: t.c.accent, false: t.c.border }} thumbColor={on ? t.c.onAccent : t.c.surfaceAlt} />
    </Row>
  );
}
