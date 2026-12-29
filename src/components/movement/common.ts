import { router } from 'expo-router';
import type { Activity } from '@/data/activities';
import { tr } from '@/i18n';
import { formatNumber } from '@/utils/date';

export function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/'); // opened from a widget
}

export function savedText(a: Activity, minutes: number, kcal: number): string {
  return tr('Записано: {name}, {n} {n|минута|минути}, {kcal} ккал', 'Saved: {name}, {n} {n|minute|minutes}, {kcal} kcal', { name: a.label, n: Math.round(minutes), kcal: formatNumber(Math.round(kcal)) });
}
