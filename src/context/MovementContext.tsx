/**
 * Movement (1.7.0): the steps counted by the phone, the activity timer and what the widgets show.
 *
 * Steps are read when the app opens, when it comes back to the front and every minute while it is open; in the background
 * the native part does it. Nothing is asked or read before the person turns the steps on.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSQLiteContext } from 'expo-sqlite';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { usePro } from '@/context/ProContext';
import { useProfile } from '@/context/ProfileContext';
import { useSettings } from '@/context/SettingsContext';
import { getActivity } from '@/data/activities';
import { getDiet } from '@/data/diets';
import { getActivities, getSteps, insertActivity, saveSteps, updateActivity } from '@/db/movement';
import { getDaySummaries } from '@/db/queries';
import { useI18n } from '@/i18n';
import * as Run from '@/utils/activityRun';
import { todayKey } from '@/utils/date';
import { activityKcal, dayMovement, type ActivityEntry, type DayMovement, type Tempo } from '@/utils/movement';
import { widgetState } from '@/utils/widgetState';
import { AzqmSteps, type StepPermission } from '../../modules/azqm-steps';

const RUN_KEY = 'azqm.activity-run';
/** the last finished activity, until its steps have been measured a second time */
const RECHECK_KEY = 'azqm.activity-recheck';
const MINUTE = 60000;
const SYNC_EVERY = MINUTE;
/** The phone may report the last steps some minutes late. */
const RECHECK_AFTER = 15 * MINUTE;

type Span = [from: number, to: number];
interface Recheck {
  id: number;
  spans: Span[];
  at: number;
}

interface MovementValue {
  /** 'none': this phone can't count steps; activities work everywhere */
  support: 'none' | 'ready';
  /** null until it is known */
  permission: StepPermission | null;
  /** turned on and allowed */
  counting: boolean;
  enableSteps: () => Promise<StepPermission>;
  disableSteps: () => Promise<void>;
  refresh: () => Promise<void>;
  run: Run.ActivityRun | null;
  start: (activityId: string, tempo: Tempo, targetMin: number) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  setTempo: (tempo: Tempo) => Promise<void>;
  setTarget: (minutes: number) => Promise<void>;
  /** Saves the running activity; `minutes` and `tempo` instead of the measured ones. Null when there was nothing to save. */
  finish: (minutes?: number, tempo?: Tempo) => Promise<ActivityEntry | null>;
  cancel: () => Promise<void>;
  /** Saves an activity without the timer. */
  add: (activityId: string, tempo: Tempo, minutes: number, startMs?: number, steps?: number) => Promise<ActivityEntry | null>;
  /** "Delete everything": the phone's own count and the timer. */
  forget: () => Promise<void>;
}

const MovementContext = createContext<MovementValue | null>(null);

function supported(): boolean {
  try {
    return AzqmSteps?.isSupported() ?? false;
  } catch {
    return false;
  }
}

/** Steps in the spans, or null when the phone does not answer. */
async function measure(spans: Span[]): Promise<number | null> {
  try {
    const parts = await Promise.all(spans.filter(([a, b]) => b > a).map(([a, b]) => AzqmSteps!.between(a, b)));
    return parts.reduce((sum, n) => sum + n, 0);
  } catch {
    return null;
  }
}

export function MovementProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const { stepsOn, stepGoal, movementInGoal, goals, dietId, update } = useSettings();
  const { profile } = useProfile();
  const { isPro } = usePro();
  const { version, bump } = useDataRefresh();
  const { lang } = useI18n();
  const [support] = useState<MovementValue['support']>(() => (supported() ? 'ready' : 'none'));
  const [permission, setPermission] = useState<StepPermission | null>(null);
  const [run, setRunState] = useState<Run.ActivityRun | null>(null);
  // The latest run for two taps in the same moment.
  const latest = useRef<Run.ActivityRun | null>(null);
  const reading = useRef(false);
  const subscribed = useRef(false);
  const counting = support === 'ready' && stepsOn && permission === 'granted';

  const setRun = useCallback(async (next: Run.ActivityRun | null) => {
    latest.current = next;
    setRunState(next);
    await (next ? AsyncStorage.setItem(RUN_KEY, JSON.stringify(next)) : AsyncStorage.removeItem(RUN_KEY));
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(RUN_KEY)
      .then((json) => {
        const saved = Run.parseRun(json);
        if (!saved || latest.current) return;
        latest.current = saved;
        setRunState(saved);
      })
      .catch(() => {});
  }, []);

  /** The steps of the last activity once more, when the phone has had time to report all of them. */
  const recheck = useCallback(async () => {
    const saved = JSON.parse((await AsyncStorage.getItem(RECHECK_KEY)) ?? 'null') as Recheck | null;
    if (!saved || Date.now() < saved.at) return false;
    const steps = await measure(saved.spans);
    if (steps === null) return false;
    await AsyncStorage.removeItem(RECHECK_KEY);
    const day = todayKey(new Date(saved.spans[0][0]));
    const entry = (await getActivities(db, day, day)).find((a) => a.id === saved.id);
    if (!entry || steps <= entry.steps) return false;
    await updateActivity(db, entry.id, { ...entry, steps });
    return true;
  }, [db]);

  const refresh = useCallback(async () => {
    if (!AzqmSteps || support === 'none' || !stepsOn || reading.current) return;
    reading.current = true;
    try {
      const allowed = await AzqmSteps.permission();
      setPermission(allowed);
      if (allowed !== 'granted') return;
      if (!subscribed.current) {
        // Repeated on every start: after a restored backup or an update of Play services the phone may have stopped.
        await AzqmSteps.start();
        subscribed.current = true;
      }
      const news = await saveSteps(db, await AzqmSteps.days());
      const corrected = await recheck();
      if (news || corrected) bump();
    } catch {
      // Play services are busy or being updated: the next minute tries again.
    } finally {
      reading.current = false;
    }
  }, [support, stepsOn, db, bump, recheck]);

  useEffect(() => {
    if (support === 'none' || !stepsOn) return;
    // Reads the phone; state is set after the answer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const timer = setInterval(() => AppState.currentState !== 'background' && refresh(), SYNC_EVERY);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [support, stepsOn, refresh]);

  const enableSteps = useCallback(async () => {
    if (!AzqmSteps || support === 'none') return 'blocked';
    const answer = await AzqmSteps.requestPermission();
    setPermission(answer);
    if (answer !== 'granted') return answer;
    await AzqmSteps.start();
    subscribed.current = true;
    await update({ stepsOn: true });
    return answer;
  }, [support, update]);

  const disableSteps = useCallback(async () => {
    subscribed.current = false;
    await update({ stepsOn: false });
    await AzqmSteps?.stop().catch(() => {});
  }, [update]);

  const add = useCallback(
    async (activityId: string, tempo: Tempo, minutes: number, startMs = Date.now() - minutes * MINUTE, steps = 0, kcal?: number) => {
      const met = getActivity(activityId)?.met[tempo];
      if (!met || !profile || !(minutes >= 1)) return null;
      const start = new Date(startMs);
      const entry = { date: todayKey(start), startIso: start.toISOString(), activityId, tempo, minutes, kcal: kcal ?? activityKcal(met, profile.weightKg, minutes), steps: Math.round(steps) };
      const id = await insertActivity(db, entry);
      bump();
      return { ...entry, id };
    },
    [db, profile, bump]
  );

  const finish = useCallback(
    async (minutes?: number, tempo?: Tempo) => {
      const r = latest.current;
      if (!r) return null;
      // Cleared before anything else, so a second tap finds nothing.
      const cleared = setRun(null);
      const now = Date.now();
      const first = r.stretches[0].from;
      const spans: Span[] = minutes ? [[first, Math.min(now, first + minutes * MINUTE)]] : r.stretches.map((s) => [s.from, s.to ?? now]);
      const steps = counting ? await measure(spans) : null;
      await cleared;
      const entry = await add(
        r.activityId,
        tempo ?? Run.mainTempo(r, now),
        minutes ?? Math.round(Run.elapsedMs(r, now) / 6000) / 10,
        first,
        steps ?? 0,
        minutes || !profile ? undefined : Run.runKcal(r, profile.weightKg, now)
      );
      if (entry && steps !== null) await AsyncStorage.setItem(RECHECK_KEY, JSON.stringify({ id: entry.id, spans, at: now + RECHECK_AFTER } satisfies Recheck));
      return entry;
    },
    [setRun, counting, add, profile]
  );

  const change = useCallback(
    async (next: (r: Run.ActivityRun, now: number) => Run.ActivityRun) => {
      if (latest.current) await setRun(next(latest.current, Date.now()));
    },
    [setRun]
  );

  const forget = useCallback(async () => {
    await setRun(null);
    await AsyncStorage.removeItem(RECHECK_KEY);
    await AzqmSteps?.reset().catch(() => {});
  }, [setRun]);

  // The widgets follow every change in the diary, the goals, the language and Pro.
  useEffect(() => {
    if (!AzqmSteps || !profile) return;
    let stale = false;
    const date = todayKey();
    Promise.all([getSteps(db, date, date), getActivities(db, date, date), getDaySummaries(db, date, date)])
      .then(([steps, activities, food]) => {
        if (stale) return;
        const state = widgetState({
          date,
          pro: isPro,
          goal: goals.calories,
          stepGoal,
          profile,
          steps: steps.get(date) ?? 0,
          activities,
          eaten: food[0]?.n.kcal ?? 0,
          addPlus: movementInGoal,
          noCalories: getDiet(dietId).noCalories === true,
          stepsOn: counting,
        });
        AzqmSteps?.setWidgets(JSON.stringify(state));
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [db, version, profile, isPro, goals.calories, stepGoal, movementInGoal, dietId, counting, lang]);

  const value = useMemo<MovementValue>(
    () => ({
      support,
      permission,
      counting,
      enableSteps,
      disableSteps,
      refresh,
      run,
      start: (activityId, tempo, targetMin) => setRun(Run.startRun(activityId, tempo, targetMin, Date.now())),
      pause: () => change(Run.pauseRun),
      resume: () => change(Run.resumeRun),
      setTempo: (tempo) => change((r, now) => Run.setTempo(r, tempo, now)),
      setTarget: (targetMin) => change((r) => ({ ...r, targetMin })),
      finish,
      cancel: () => setRun(null),
      add,
      forget,
    }),
    [support, permission, counting, enableSteps, disableSteps, refresh, run, setRun, change, finish, add, forget]
  );

  return <MovementContext.Provider value={value}>{children}</MovementContext.Provider>;
}

export function useMovement(): MovementValue {
  const ctx = useContext(MovementContext);
  if (!ctx) throw new Error('useMovement must be used inside <MovementProvider>.');
  return ctx;
}

const NO_ACTIVITIES: ActivityEntry[] = [];

/** Movement of one day; `plus` is what goes on top of the calorie goal, 0 when that is switched off or the diet has none. */
export function useDayMovement(date: string): { movement: DayMovement; activities: ActivityEntry[]; plus: number } {
  const db = useSQLiteContext();
  const { version } = useDataRefresh();
  const { profile } = useProfile();
  const { movementInGoal, dietId } = useSettings();
  const [data, setData] = useState<{ date: string; steps: number; activities: ActivityEntry[] } | null>(null);

  useEffect(() => {
    let stale = false;
    Promise.all([getSteps(db, date, date), getActivities(db, date, date)]).then(([steps, activities]) => {
      if (!stale) setData({ date, steps: steps.get(date) ?? 0, activities });
    });
    return () => {
      stale = true;
    };
  }, [db, date, version]);

  // The numbers of the day before must not show under the new date.
  const now = data?.date === date ? data : null;
  const activities = now?.activities ?? NO_ACTIVITIES;
  const movement = useMemo(() => dayMovement(now?.steps ?? 0, activities, profile), [now?.steps, activities, profile]);
  return { movement, activities, plus: movementInGoal && !getDiet(dietId).noCalories ? movement.plus : 0 };
}
