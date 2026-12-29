import React, { useEffect } from 'react';
import { Dimensions } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { SQLiteProvider } from 'expo-sqlite';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { migrateDbIfNeeded } from '@/db/schema';
import { ReminderSync } from '@/components/ReminderSync';
import { SettingsProvider, useSettings } from '@/context/SettingsContext';
import { DataRefreshProvider } from '@/context/DataRefreshContext';
import { ProfileProvider, useProfile } from '@/context/ProfileContext';
import { MovementProvider } from '@/context/MovementContext';
import { ProProvider, usePro } from '@/context/ProContext';
import { SelectedDateProvider } from '@/context/SelectedDateContext';
import { ToastProvider } from '@/context/ToastContext';
import { TourProvider } from '@/context/TourContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { I18nProvider } from '@/i18n';

/**
 * Phones stay in portrait; tablets and unfolded foldables (shorter side of the display ≥ 600 dp) rotate freely.
 * The lock is set at runtime, not with `orientation` in app.json: a manifest lock is what Google Play flags for
 * large screens, and Android 16 ignores it there anyway.
 */
function applyOrientationPolicy() {
  const { width, height } = Dimensions.get('screen');
  const lock = Math.min(width, height) < 600 ? ScreenOrientation.OrientationLock.PORTRAIT_UP : ScreenOrientation.OrientationLock.DEFAULT;
  ScreenOrientation.lockAsync(lock).catch(() => {});
}

/**
 * Android builds the whole screen again when the size of the text or of the display is changed. With a shared connection the
 * old screen closes the diary while the new one is opening it, and the app crashes.
 */
const OWN_CONNECTION = { useNewConnection: true };

export default function RootLayout() {
  useEffect(() => {
    applyOrientationPolicy();
    // Folding / unfolding changes the display size.
    const sub = Dimensions.addEventListener('change', applyOrientationPolicy);
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="azqm.db" options={OWN_CONNECTION} onInit={migrateDbIfNeeded}>
        <SettingsProvider>
          <LanguageGate>
            {/* Pro sits above the theme: Pro themes need it. */}
            <ProProvider>
              <ThemeProvider>
                <DataRefreshProvider>
                  <ProfileProvider>
                    <MovementProvider>
                      <SelectedDateProvider>
                        <ToastProvider>
                          <TourProvider>
                            <RootNavigator />
                          </TourProvider>
                        </ToastProvider>
                      </SelectedDateProvider>
                    </MovementProvider>
                  </ProfileProvider>
                </DataRefreshProvider>
              </ThemeProvider>
            </ProProvider>
          </LanguageGate>
        </SettingsProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

function LanguageGate({ children }: { children: React.ReactNode }) {
  const { language } = useSettings();
  return <I18nProvider lang={language}>{children}</I18nProvider>;
}

function RootNavigator() {
  const t = useTheme();
  const settings = useSettings();
  const { loaded, profile } = useProfile();
  const pro = usePro();
  // Render nothing until stored state is read, so onboarding doesn't flash for existing users and a Pro theme
  // doesn't start in the free one (the saved Pro state is read from the phone, not from Google Play).
  if (!loaded || !settings.loaded || !pro.loaded) return null;
  const hasProfile = profile !== null;

  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {hasProfile && <ReminderSync />}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.c.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Protected guard={hasProfile}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="diet" />
          <Stack.Screen name="profile" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="support" />
          <Stack.Screen name="help" />
          <Stack.Screen name="activity" />
          <Stack.Screen name="activity-run" />
          <Stack.Screen name="movement" />
          <Stack.Screen name="measurements" />
          <Stack.Screen name="recipes" />
          <Stack.Screen name="recipe" />
          <Stack.Screen name="reminders" />
          <Stack.Screen name="themes" />
          <Stack.Screen name="progress-photos" />
          <Stack.Screen name="progress-compare" />
          <Stack.Screen name="progress-camera" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: '#000' } }} />
        </Stack.Protected>
        <Stack.Protected guard={!hasProfile}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
