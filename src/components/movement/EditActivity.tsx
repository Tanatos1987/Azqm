import React from 'react';
import { Alert } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Button } from '@/components/ui';
import { TrashIcon } from '@/components/icons';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useProfile } from '@/context/ProfileContext';
import { getActivity } from '@/data/activities';
import { deleteActivity, updateActivity } from '@/db/movement';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme/ThemeContext';
import { activityKcal, type ActivityEntry, type Tempo } from '@/utils/movement';
import { MinutesSheet } from './MinutesSheet';

/** Corrects or deletes a saved activity. */
export function EditActivity({ entry, onClose }: { entry: ActivityEntry; onClose: () => void }) {
  const t = useTheme();
  const db = useSQLiteContext();
  const { bump } = useDataRefresh();
  const { profile } = useProfile();
  const { tr } = useI18n();
  const activity = getActivity(entry.activityId);
  if (!activity) return null;

  const save = async (minutes: number, tempo: Tempo) => {
    const same = minutes === Math.round(entry.minutes) && tempo === entry.tempo;
    if (!same && profile) {
      await updateActivity(db, entry.id, {
        tempo,
        minutes,
        kcal: activityKcal(activity.met[tempo], profile.weightKg, minutes),
        steps: Math.round((entry.steps * minutes) / entry.minutes),
      });
      bump();
    }
    onClose();
  };

  const remove = () =>
    Alert.alert(tr('Изтриване', 'Delete'), tr('Да изтрия ли „{name}“?', 'Delete “{name}”?', { name: activity.label }), [
      { text: tr('Отказ', 'Cancel'), style: 'cancel' },
      {
        text: tr('Изтрий', 'Delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteActivity(db, entry.id);
          bump();
          onClose();
        },
      },
    ]);

  return (
    <MinutesSheet title={tr('Промени дейността', 'Edit activity')} activity={activity} tempo={entry.tempo} minutes={entry.minutes} onSave={save} onClose={onClose}>
      <Button label={tr('Изтрий', 'Delete')} variant="danger" icon={<TrashIcon size={20} color={t.c.danger} />} onPress={remove} style={{ marginTop: 12 }} />
    </MinutesSheet>
  );
}
