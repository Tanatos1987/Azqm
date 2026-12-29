import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Constants from 'expo-constants';
import { Button, Card, IconButton, Input, Row, Screen, SectionHeader, Segmented, Txt } from '@/components/ui';
import { BellIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, FileIcon, HeartIcon, HelpIcon, PaletteIcon, ShareIcon, StarIcon, TrashIcon, UploadIcon, UserIcon } from '@/components/icons';
import { openStorePage, shareApp } from '@/utils/storeReview';
import { defaultModelFor, useSettings } from '@/context/SettingsContext';
import { usePro } from '@/context/ProContext';
import { useProfile } from '@/context/ProfileContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useMovement } from '@/context/MovementContext';
import { useToast } from '@/context/ToastContext';
import { getDiet } from '@/data/diets';
import { importDatabase, wipeDatabase } from '@/db/queries';
import { useI18n } from '@/i18n';
import { LanguageButton, LanguageRow } from '@/components/LanguagePicker';
import { useTheme, useThemeControl, type TextScaleKey, type ThemePref } from '@/theme/ThemeContext';
import { MovementSettingsCard } from '@/components/movement/MovementSettingsCard';
import { getThemeDef } from '@/theme/themes';
import { ACTIVITY_LEVELS, computeMetrics } from '@/utils/bodyMetrics';
import { formatNumber } from '@/utils/date';
import { exportBackup, exportCsv, exportExcel, pickBackup } from '@/utils/export';
import { deleteAllPhotoFiles } from '@/utils/progressPhotos';
import type { VisionProvider } from '@/types';

export default function SettingsScreen() {
  const t = useTheme();
  const { tr } = useI18n();
  const db = useSQLiteContext();
  const settings = useSettings();
  const { update, goals, hasApiKey, setApiKey, clearApiKey, visionProvider, visionModel } = settings;
  const { profile, restoreProfile } = useProfile();
  const { bump } = useDataRefresh();
  const movement = useMovement();
  const toast = useToast();
  const { isPro } = usePro();
  const { activeId } = useThemeControl();
  const diet = getDiet(settings.dietId);
  const [busy, setBusy] = useState<string | null>(null);
  const [goalsDraft, setGoalsDraft] = useState(() => toDraft(goals));
  const [keyDraft, setKeyDraft] = useState('');
  const [modelDraft, setModelDraft] = useState(visionModel);

  // Re-sync the editable fields when the stored values change (diet switch, profile save, restore).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setGoalsDraft(toDraft(goals)), [goals]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setModelDraft(visionModel), [visionModel]);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (err: any) {
      Alert.alert(tr('Грешка', 'Error'), err?.message ?? String(err));
    } finally {
      setBusy(null);
    }
  };

  const saveGoals = async () => {
    const num = (v: string, fallback: number) => Math.max(Math.round(Number(v.replace(',', '.'))), 0) || fallback;
    await update({
      goals: {
        calories: num(goalsDraft.calories, goals.calories),
        protein: num(goalsDraft.protein, goals.protein),
        fat: num(goalsDraft.fat, goals.fat),
        carbs: num(goalsDraft.carbs, goals.carbs),
      },
    });
    toast.show(tr('Дневните цели са запазени', 'Daily goals saved'));
  };

  const resetGoals = async () => {
    if (!profile) return;
    await update({ goals: computeMetrics(profile, diet).goals });
    toast.show(tr('Целите са изчислени наново по профила и режима', 'Goals recalculated from your profile and diet'));
  };

  const restore = () =>
    run('restore', async () => {
      const backup = await pickBackup();
      if (!backup) return;
      const count = backup.db.tables.food_entries?.length ?? 0;
      await new Promise<void>((resolve) =>
        Alert.alert(
          tr('Възстановяване', 'Restore'),
          tr(
            'Копието съдържа {n} {n|запис|записа} на храни. Всички сегашни данни ще бъдат заменени. Продължаваш ли?',
            'The backup contains {n} food {n|entry|entries}. All current data will be replaced. Continue?',
            { n: count }
          ),
          [
            { text: tr('Отказ', 'Cancel'), style: 'cancel', onPress: () => resolve() },
            {
              text: tr('Възстанови', 'Restore'),
              style: 'destructive',
              onPress: async () => {
                await importDatabase(db, backup.db);
                if (backup.settings) await update({ ...backup.settings });
                if (backup.profile) await restoreProfile(backup.profile);
                bump();
                toast.show(tr('Данните са възстановени', 'Data restored'));
                resolve();
              },
            },
          ]
        )
      );
    });

  const wipe = () =>
    Alert.alert(
      tr('Изтриване на всички данни', 'Delete all data'),
      tr(
        'Дневникът, теглото, водата, гладуванията, крачките, дейностите, „Мои храни“ и снимките за прогрес ще бъдат изтрити безвъзвратно. Направи първо резервно копие.',
        'Your diary, weight, water, fasts, steps, activities, “My foods” and progress photos will be deleted permanently. Make a backup first.'
      ),
      [
        { text: tr('Отказ', 'Cancel'), style: 'cancel' },
        {
          text: tr('Изтрий всичко', 'Delete everything'),
          style: 'destructive',
          onPress: async () => {
            // First the phone's own count, or the steps would come back with the next reading.
            await movement.forget();
            await wipeDatabase(db);
            deleteAllPhotoFiles();
            bump();
            toast.show(tr('Всички данни са изтрити', 'All data deleted'));
          },
        },
      ]
    );

  const exportCtx = { profile, settings };

  return (
    <Screen
      title={tr('Настройки', 'Settings')}
      scroll
      left={
        <IconButton onPress={() => router.back()} accessibilityLabel={tr('Назад', 'Back')}>
          <ChevronLeftIcon size={24} color={t.c.text} />
        </IconButton>
      }
      right={<LanguageButton />}
    >
      <Card onPress={() => router.push('/support')} style={{ marginTop: 8 }}>
        <Row gap={12}>
          <HeartIcon size={24} color={t.c.accent} filled={isPro} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{tr('Подкрепи Azqm', 'Support Azqm')}</Txt>
            <Txt v="small" tone="textMuted">
              {isPro ? tr('Pro е отключен — благодаря! 💚', 'Pro is unlocked — thank you! 💚') : tr('Еднократна сума по избор отключва Pro', 'A one-time amount of your choice unlocks Pro')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>
      <Card onPress={() => router.push('/themes')}>
        <Row gap={12}>
          <PaletteIcon size={24} color={t.c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{tr('Теми', 'Themes')}</Txt>
            <Txt v="small" tone="textMuted">
              {getThemeDef(activeId).name()}
            </Txt>
          </View>
          <Row gap={4}>
            {[t.c.accent, t.c.accent2, t.c.protein].map((color, i) => (
              <View key={i} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
            ))}
          </Row>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>
      <Card onPress={() => router.push('/reminders')}>
        <Row gap={12}>
          <BellIcon size={24} color={t.c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{tr('Напомняния', 'Reminders')}</Txt>
            <Txt v="small" tone="textMuted">
              {isPro ? tr('Претегляне, вода, храна и край на поста', 'Weigh-in, water, food and the end of a fast') : 'Pro'}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>
      <Card onPress={() => router.push('/help')}>
        <Row gap={12}>
          <HelpIcon size={24} color={t.c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{tr('Помощ', 'Help')}</Txt>
            <Txt v="small" tone="textMuted">
              {tr('Какво прави всеки бутон', 'What each button does')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>
      <Card onPress={openStorePage}>
        <Row gap={12}>
          <StarIcon size={24} color={t.c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{tr('Оцени Azqm', 'Rate Azqm')}</Txt>
            <Txt v="small" tone="textMuted">
              {tr('Вашият отзив в Google Play помага на други да намерят приложението', 'Your review in Google Play helps others find the app')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>
      <Card onPress={shareApp}>
        <Row gap={12}>
          <ShareIcon size={24} color={t.c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{tr('Препоръчай на приятел', 'Recommend to a friend')}</Txt>
            <Txt v="small" tone="textMuted">
              {tr('Изпрати връзка към Azqm', 'Send a link to Azqm')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>

      <SectionHeader title={tr('Профил и режим', 'Profile and diet')} />
      <Card onPress={() => router.push('/profile')}>
        <Row gap={12}>
          <UserIcon size={24} color={t.c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">
              {profile
                ? tr('{sex}, {age} г. · {height} см · {kg} кг', '{sex}, {age} y · {height} cm · {kg} kg', {
                    sex: profile.sex === 'male' ? tr('Мъж', 'Male') : tr('Жена', 'Female'),
                    age: profile.age,
                    height: profile.heightCm,
                    kg: formatNumber(profile.weightKg, 1),
                  })
                : tr('Няма профил', 'No profile')}
            </Txt>
            <Txt v="small" tone="textMuted">
              {profile ? ACTIVITY_LEVELS.find((a) => a.value === profile.activity)?.label : ''} · {tr('промени данните', 'edit details')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>
      <Card onPress={() => router.push('/diet')}>
        <Row gap={12}>
          <Txt style={{ fontSize: 24 }}>🥗</Txt>
          <View style={{ flex: 1 }}>
            <Txt v="bodyStrong">{diet.name}</Txt>
            <Txt v="small" tone="textMuted" numberOfLines={2}>
              {diet.short}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={t.c.textMuted} />
        </Row>
      </Card>

      <SectionHeader title={tr('Изглед', 'Appearance')} />
      <Card>
        <Txt v="label" tone="textMuted" style={{ marginBottom: 8 }}>
          {tr('Език', 'Language')}
        </Txt>
        <LanguageRow />
      </Card>
      <Card>
        {/* Only the Classic theme has a dark and a light version; the others are picked in Themes. */}
        {activeId === 'classic' && (
          <>
            <Txt v="label" tone="textMuted" style={{ marginBottom: 8 }}>
              {tr('Класическа тема', 'Classic theme')}
            </Txt>
            <Segmented<ThemePref>
              value={settings.themePref}
              onChange={(v) => update({ themePref: v })}
              options={[
                { label: tr('Като телефона', 'System'), value: 'system' },
                { label: tr('Тъмна', 'Dark'), value: 'dark' },
                { label: tr('Светла', 'Light'), value: 'light' },
              ]}
            />
          </>
        )}
        <Txt v="label" tone="textMuted" style={{ marginTop: activeId === 'classic' ? 18 : 0, marginBottom: 8 }}>
          {tr('Размер на текста', 'Text size')}
        </Txt>
        <Segmented<TextScaleKey>
          value={settings.textScale}
          onChange={(v) => update({ textScale: v })}
          options={[
            { label: tr('Нормален', 'Normal'), value: 'normal' },
            { label: tr('Голям', 'Large'), value: 'large' },
            { label: tr('Много голям', 'Extra large'), value: 'xlarge' },
          ]}
        />
        <Txt v="body" style={{ marginTop: 14 }}>
          {tr('Примерен текст: Бяло сирене, 50 г — 132 ккал.', 'Sample text: Feta cheese, 50 g — 132 kcal.')}
        </Txt>
      </Card>

      <SectionHeader title={tr('Дневни цели', 'Daily goals')} action={profile ? tr('Изчисли наново', 'Recalculate') : undefined} onAction={resetGoals} />
      <Card>
        {diet.noCalories ? (
          <Txt tone="textMuted">{tr('При лечебно гладуване няма калорийна цел.', 'Therapeutic fasting has no calorie goal.')}</Txt>
        ) : (
          <>
            <Row gap={10} style={{ flexWrap: 'wrap' }}>
              <GoalField label={tr('Калории (ккал)', 'Calories (kcal)')} value={goalsDraft.calories} onChange={(v) => setGoalsDraft((p) => ({ ...p, calories: v }))} />
              <GoalField label={tr('Протеин (г)', 'Protein (g)')} value={goalsDraft.protein} onChange={(v) => setGoalsDraft((p) => ({ ...p, protein: v }))} />
              <GoalField label={tr('Мазнини (г)', 'Fat (g)')} value={goalsDraft.fat} onChange={(v) => setGoalsDraft((p) => ({ ...p, fat: v }))} />
              <GoalField
                label={diet.carbBasis === 'net' ? tr('Нетни въглехидрати (г)', 'Net carbs (g)') : tr('Въглехидрати (г)', 'Carbs (g)')}
                value={goalsDraft.carbs}
                onChange={(v) => setGoalsDraft((p) => ({ ...p, carbs: v }))}
              />
            </Row>
            <Button label={tr('Запази целите', 'Save goals')} onPress={saveGoals} style={{ marginTop: 14 }} />
            <Txt v="caption" tone="textMuted" style={{ marginTop: 10 }}>
              {tr(
                'Целите се изчисляват автоматично от профила и режима. Можеш да ги промениш ръчно; „Изчисли наново“ връща изчислените.',
                'Goals are calculated automatically from your profile and diet. You can change them manually; “Recalculate” brings back the calculated ones.'
              )}
            </Txt>
          </>
        )}
      </Card>

      <SectionHeader title={tr('Движение', 'Movement')} />
      <MovementSettingsCard />

      <SectionHeader title={tr('Експорт и резервно копие', 'Export and backup')} />
      <Card>
        <ExportRow
          icon={<FileIcon size={22} color={t.c.accent} />}
          title="Excel (.xlsx)"
          text={tr('Дневник, суми по дни, движение, тегло, вода, гладувания и профил — в отделни листове.', 'Diary, daily totals, movement, weight, water, fasts and profile — on separate sheets.')}
          busy={busy === 'xlsx'}
          onPress={() => run('xlsx', () => exportExcel(db, exportCtx))}
        />
        <ExportRow
          icon={<DownloadIcon size={22} color={t.c.accent} />}
          title="CSV"
          text={tr('Дневникът като таблица — за Google Sheets и други програми.', 'Your diary as a table — for Google Sheets and other apps.')}
          busy={busy === 'csv'}
          onPress={() => run('csv', () => exportCsv(db))}
        />
        <ExportRow
          icon={<UploadIcon size={22} color={t.c.accent} />}
          title={tr('Резервно копие (.json)', 'Backup (.json)')}
          text={tr('Всички данни и настройки — за нов телефон или при преинсталиране.', 'All data and settings — for a new phone or a reinstall.')}
          busy={busy === 'backup'}
          onPress={() => run('backup', () => exportBackup(db, exportCtx))}
        />
        <ExportRow
          icon={<DownloadIcon size={22} color={t.c.info} />}
          title={tr('Възстанови от копие', 'Restore from backup')}
          text={tr('Избери файл azqm-backup-….json. Сегашните данни ще бъдат заменени.', 'Pick an azqm-backup-….json file. Your current data will be replaced.')}
          busy={busy === 'restore'}
          onPress={restore}
          last
        />
      </Card>

      <SectionHeader title={tr('Разпознаване по снимка (по избор)', 'Photo recognition (optional)')} />
      <Card>
        <Txt v="small" tone="textMuted" style={{ marginBottom: 10 }}>
          {tr(
            'Снимката се изпраща към Google Gemini или OpenAI с твой API ключ. Без ключ приложението работи напълно с базата храни.',
            'The photo is sent to Google Gemini or OpenAI using your own API key. Without a key, the app works fully with the food database.'
          )}
        </Txt>
        <Segmented<VisionProvider>
          value={visionProvider}
          onChange={(p) => update({ visionProvider: p, visionModel: defaultModelFor(p) })}
          options={[
            { label: 'Gemini', value: 'gemini' },
            { label: 'OpenAI', value: 'openai' },
          ]}
        />
        <Txt v="label" tone="textMuted" style={{ marginTop: 14, marginBottom: 8 }}>
          {tr('Модел', 'Model')}
        </Txt>
        <Row gap={8}>
          <Input value={modelDraft} onChangeText={setModelDraft} autoCapitalize="none" placeholder={defaultModelFor(visionProvider)} style={{ flex: 1 }} />
          <Button label="OK" small onPress={() => update({ visionModel: modelDraft.trim() || defaultModelFor(visionProvider) })} />
        </Row>
        <Txt v="label" tone="textMuted" style={{ marginTop: 14, marginBottom: 8 }}>
          {tr('API ключ', 'API key')} {hasApiKey ? tr('(зададен ✓)', '(set ✓)') : tr('(няма)', '(none)')}
        </Txt>
        <Row gap={8}>
          <Input value={keyDraft} onChangeText={setKeyDraft} autoCapitalize="none" secureTextEntry placeholder={tr('AIza… или sk-…', 'AIza… or sk-…')} style={{ flex: 1 }} />
          <Button
            label="OK"
            small
            onPress={async () => {
              if (!keyDraft.trim()) return;
              await setApiKey(keyDraft.trim());
              setKeyDraft('');
              toast.show(tr('Ключът е записан сигурно на устройството', 'Key saved securely on this device'));
            }}
          />
        </Row>
        {hasApiKey && (
          <Pressable onPress={clearApiKey} style={{ marginTop: 10 }} hitSlop={8}>
            <Txt v="smallStrong" tone="danger">
              {tr('Изтрий ключа', 'Delete key')}
            </Txt>
          </Pressable>
        )}
      </Card>

      <SectionHeader title={tr('Данни', 'Data')} />
      <Button label={tr('Изтрий всички данни', 'Delete all data')} variant="danger" icon={<TrashIcon size={20} color={t.c.danger} />} onPress={wipe} />

      <Txt v="caption" tone="textFaint" center style={{ marginTop: 20 }}>
        Azqm {Constants.expoConfig?.version ?? ''} ·{' '}
        {tr(
          'Данни за храните: USDA FoodData Central (SR Legacy, публичен домейн); ястията са изчислени по типични рецепти. Приложението не замества консултация с лекар или диетолог.',
          'Food data: USDA FoodData Central (SR Legacy, public domain); dishes are calculated from typical recipes. The app is not a substitute for advice from a doctor or dietitian.'
        )}
      </Txt>
    </Screen>
  );
}

function toDraft(g: { calories: number; protein: number; fat: number; carbs: number }) {
  return { calories: String(g.calories), protein: String(g.protein), fat: String(g.fat), carbs: String(g.carbs) };
}

function GoalField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ width: '47%', flexGrow: 1 }}>
      <Txt v="caption" tone="textMuted" style={{ marginBottom: 6 }}>
        {label}
      </Txt>
      <Input value={value} onChangeText={onChange} keyboardType="numeric" />
    </View>
  );
}

function ExportRow({ icon, title, text, onPress, busy, last }: { icon: React.ReactNode; title: string; text: string; onPress: () => void; busy: boolean; last?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.c.border }, pressed && { opacity: 0.7 }]}>
      {icon}
      <View style={{ flex: 1 }}>
        <Txt v="bodyStrong">{title}</Txt>
        <Txt v="caption" tone="textMuted">
          {text}
        </Txt>
      </View>
      {busy ? <ActivityIndicator color={t.c.accent} /> : <ChevronRightIcon size={20} color={t.c.textMuted} />}
    </Pressable>
  );
}
