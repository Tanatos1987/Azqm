import React from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { Badge, Button, Card, Row, Txt } from '@/components/ui';
import { usePro } from '@/context/ProContext';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { AzqmSteps } from '../../../modules/azqm-steps';

/** Puts the widgets on the home screen: the small one is free, the big one is Pro. */
export function WidgetCard() {
  const t = useTheme();
  const { tr } = useI18n();
  const { isPro } = usePro();
  if (!AzqmSteps) return null;

  const place = (size: 'small' | 'big') => {
    if (AzqmSteps?.pinWidget(size)) return;
    Alert.alert(
      tr('Сложи го на ръка', 'Place it by hand'),
      tr(
        'Задръж пръст върху празно място на началния екран, избери „Приспособления“ и намери Azqm.',
        'Press and hold an empty spot on the home screen, choose “Widgets” and find Azqm.'
      )
    );
  };

  return (
    <Card style={{ gap: 12 }}>
      <Txt v="h3">{tr('На началния екран', 'On your home screen')}</Txt>
      <Txt v="small" tone="textMuted">
        {tr('Малкият показва крачките и изгорените калории.', 'The small one shows your steps and the calories you burned.')}
      </Txt>
      <Button variant="secondary" label={tr('Сложи малкия', 'Place the small one')} onPress={() => place('small')} />
      <Row gap={8} style={{ alignItems: 'flex-start' }}>
        <Txt v="small" tone="textMuted" style={{ flex: 1 }}>
          {tr('Големият показва и колко калории ти остават, с бутони „Храна“ и „Дейност“.', 'The big one also shows the calories you have left, with “Food” and “Activity” buttons.')}
        </Txt>
        {!isPro && <Badge label="Pro" color={t.c.accent} soft={t.c.accentSoft} />}
      </Row>
      <Button variant="secondary" label={tr('Сложи големия', 'Place the big one')} onPress={() => (isPro ? place('big') : router.push('/support'))} />
    </Card>
  );
}
