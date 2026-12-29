import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Input, Row, Sheet, Txt } from '@/components/ui';
import { useProfile } from '@/context/ProfileContext';
import { TEMPOS, tempoLabel, type Activity } from '@/data/activities';
import { useI18n } from '@/i18n';
import { formatNumber } from '@/utils/date';
import { activityKcal, type Tempo } from '@/utils/movement';

const CHOICES = [15, 30, 45, 60, 90];
const LONGEST = 600;

/** 0 for anything that is not at least a minute. */
function minutesOf(text: string): number {
  const n = Math.round(Number(text.replace(',', '.')));
  return n >= 1 ? Math.min(n, LONGEST) : 0;
}

interface Props {
  title: string;
  activity: Activity;
  tempo: Tempo;
  minutes?: number;
  onSave: (minutes: number, tempo: Tempo) => void;
  onClose: () => void;
  /** more buttons under „Запиши“ */
  children?: React.ReactNode;
}

/** How long an activity took: when it is entered by hand, corrected later, or the timer was forgotten. */
export function MinutesSheet({ title, activity, tempo: initialTempo, minutes: initial, onSave, onClose, children }: Props) {
  const { tr } = useI18n();
  const { profile } = useProfile();
  const [text, setText] = useState(initial ? String(Math.round(initial)) : '30');
  const [tempo, setTempo] = useState(initialTempo);
  const minutes = minutesOf(text);
  return (
    <Sheet visible onClose={onClose} title={title}>
      <Txt v="bodyStrong" style={{ marginBottom: 10 }}>
        {activity.label}
      </Txt>
      <Row style={{ flexWrap: 'wrap', marginBottom: 14 }}>
        {TEMPOS.map((t) => (
          <Chip key={t} label={tempoLabel(t)} active={t === tempo} onPress={() => setTempo(t)} />
        ))}
      </Row>
      <Txt v="label" tone="textMuted" style={{ marginBottom: 8 }}>
        {tr('Минути', 'Minutes')}
      </Txt>
      <Row style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {CHOICES.map((m) => (
          <Chip key={m} label={String(m)} active={m === minutes} onPress={() => setText(String(m))} />
        ))}
      </Row>
      <Input big keyboardType="number-pad" value={text} onChangeText={setText} maxLength={4} accessibilityLabel={tr('Минути', 'Minutes')} />
      <View style={{ alignItems: 'center', marginVertical: 14 }}>
        <Txt v="h1" num>
          {tr('{n} ккал', '{n} kcal', { n: formatNumber(Math.round(activityKcal(activity.met[tempo], profile?.weightKg ?? 0, minutes))) })}
        </Txt>
        <Txt v="caption" tone="textMuted">
          {tr('Приблизително, според теглото ти', 'Approximate, based on your weight')}
        </Txt>
      </View>
      <Button label={tr('Запиши', 'Save')} disabled={minutes === 0} onPress={() => minutes > 0 && onSave(minutes, tempo)} />
      {children}
    </Sheet>
  );
}
