import React from 'react';
import type { ColorValue } from 'react-native';
import { Tabs, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddIcon, AnalysisIcon, FastingIcon, HeartIcon, ProgressIcon, TodayIcon, type IconProps } from '@/components/icons';
import { TabFreeze } from '@/components/TabFreeze';
import { TabItem } from '@/components/TabItem';
import { usePro } from '@/context/ProContext';
import { TourTarget } from '@/context/TourContext';
import type { TourTargetId } from '@/data/help';
import { useTheme } from '@/theme/ThemeContext';
import { FLOATING_BAR, InTabsContext } from '@/theme/floatingBar';
import { useI18n } from '@/i18n';

/** The label of a tab: its icon and its name (see TabItem). With an id, the first-run tour can point at the icon. */
const tab = (Icon: (p: IconProps) => React.ReactElement, id?: TourTargetId) =>
  function TabLabel({ color, position, children }: { color: ColorValue; position: 'beside-icon' | 'below-icon'; children: string }) {
    const icon = (p: IconProps) =>
      id ? (
        <TourTarget id={id}>
          <Icon {...p} />
        </TourTarget>
      ) : (
        <Icon {...p} />
      );
    return <TabItem icon={icon} color={color} beside={position === 'beside-icon'} title={children} />;
  };

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { tr } = useI18n();
  const { isPro, loaded } = usePro();
  return (
    // Tab screens know they sit above the (floating) tab bar: see useBottomRoom.
    <InTabsContext.Provider value>
      <Tabs
        screenLayout={({ children }) => <TabFreeze>{children}</TabFreeze>}
        screenOptions={{
          headerShown: false,
          // The icon is part of the label (see TabItem). Without this the tab bar draws its own "missing icon".
          tabBarIcon: () => null,
          tabBarIconStyle: { display: 'none' },
          tabBarActiveTintColor: t.c.accent,
          tabBarInactiveTintColor: t.c.textMuted,
          // Deep Glass: a rounded bar floating above the content; the screens leave room for it (Screen, lists).
          tabBarStyle:
            t.fx.tabBar === 'floating'
              ? {
                  position: 'absolute',
                  left: FLOATING_BAR.side,
                  right: FLOATING_BAR.side,
                  bottom: Math.max(insets.bottom, FLOATING_BAR.minBottom),
                  height: FLOATING_BAR.height,
                  borderRadius: FLOATING_BAR.radius,
                  backgroundColor: 'rgba(20,26,46,0.92)',
                  borderWidth: 1,
                  borderTopWidth: 1,
                  borderColor: 'rgba(255,255,255,0.14)',
                  borderTopColor: 'rgba(255,255,255,0.14)',
                  paddingTop: 6,
                  paddingBottom: 8,
                  elevation: 0,
                }
              : {
                  backgroundColor: t.c.surface,
                  borderTopColor: t.c.cardBorder,
                  height: 64 + insets.bottom,
                  paddingTop: 6,
                  paddingBottom: Math.max(insets.bottom, 8),
                },
          sceneStyle: { backgroundColor: t.c.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: tr('Днес', 'Today'), tabBarLabel: tab(TodayIcon) }} />
        {/* The ids: the first-run tour points at these tabs. */}
        <Tabs.Screen name="add" options={{ title: tr('Добави', 'Add'), tabBarLabel: tab(AddIcon, 'tab-add') }} />
        <Tabs.Screen name="analysis" options={{ title: tr('Анализ', 'Analysis'), tabBarLabel: tab(AnalysisIcon, 'tab-analysis') }} />
        <Tabs.Screen name="progress" options={{ title: tr('Прогрес', 'Progress'), tabBarLabel: tab(ProgressIcon, 'tab-progress') }} />
        <Tabs.Screen name="fasting" options={{ title: tr('Пост', 'Fasting'), tabBarLabel: tab(FastingIcon, 'tab-fasting') }} />
        {/* Until the user has Pro: a sixth tab, always in the accent colour, that opens the support screen. */}
        <Tabs.Screen
          name="pro"
          options={{
            title: tr('Подкрепи', 'Support'),
            href: loaded && !isPro ? undefined : null,
            tabBarInactiveTintColor: t.c.accent,
            tabBarLabel: tab((p) => <HeartIcon {...p} filled />, 'tab-pro'),
          }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              router.push('/support');
            },
          }}
        />
      </Tabs>
    </InTabsContext.Provider>
  );
}
