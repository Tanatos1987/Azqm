/**
 * The timer of an activity. It is a list of stretches with their start and end, so nothing has to keep running: time and
 * calories are right after the app was closed, the phone restarted or the tempo changed half way.
 */
import { getActivity } from '@/data/activities';
import { activityKcal, type Tempo } from './movement';

export interface Stretch {
  tempo: Tempo;
  from: number;
  /** null while it runs */
  to: number | null;
}

export interface ActivityRun {
  activityId: string;
  targetMin: number;
  /** at least one; only the last can be open */
  stretches: Stretch[];
}

const HOUR = 3600000;
const last = (r: ActivityRun) => r.stretches[r.stretches.length - 1];
/** Never negative: the phone's clock may have been moved back. */
const lengthOf = (s: Stretch, now: number) => Math.max(0, (s.to ?? now) - s.from);

export function startRun(activityId: string, tempo: Tempo, targetMin: number, now: number): ActivityRun {
  return { activityId, targetMin, stretches: [{ tempo, from: now, to: null }] };
}

export const isPaused = (r: ActivityRun) => last(r).to != null;
export const currentTempo = (r: ActivityRun) => last(r).tempo;

export function pauseRun(r: ActivityRun, now: number): ActivityRun {
  if (isPaused(r)) return r;
  return { ...r, stretches: [...r.stretches.slice(0, -1), { ...last(r), to: Math.max(now, last(r).from) }] };
}

export function resumeRun(r: ActivityRun, now: number): ActivityRun {
  if (!isPaused(r)) return r;
  return { ...r, stretches: [...r.stretches, { tempo: currentTempo(r), from: now, to: null }] };
}

export function setTempo(r: ActivityRun, tempo: Tempo, now: number): ActivityRun {
  if (tempo === currentTempo(r)) return r;
  // During a pause an empty stretch remembers the tempo to go on with.
  const stopped = pauseRun(r, now);
  return { ...stopped, stretches: [...stopped.stretches, { tempo, from: now, to: isPaused(r) ? now : null }] };
}

export function elapsedMs(r: ActivityRun, now: number): number {
  return r.stretches.reduce((sum, s) => sum + lengthOf(s, now), 0);
}

export function runKcal(r: ActivityRun, weightKg: number, now: number): number {
  const met = getActivity(r.activityId)?.met;
  return met ? r.stretches.reduce((sum, s) => sum + activityKcal(met[s.tempo], weightKg, lengthOf(s, now) / 60000), 0) : 0;
}

/** The tempo that took the longest; it is saved with the activity. */
export function mainTempo(r: ActivityRun, now: number): Tempo {
  const time: Record<Tempo, number> = { easy: 0, medium: 0, hard: 0 };
  for (const s of r.stretches) time[s.tempo] += lengthOf(s, now);
  return (Object.keys(time) as Tempo[]).reduce((best, t) => (time[t] > time[best] ? t : best), currentTempo(r));
}

/** Probably forgotten: ask for the minutes before saving hundreds of calories. */
export function needsCheck(r: ActivityRun, now: number): boolean {
  const ms = elapsedMs(r, now);
  return ms > 3 * HOUR && ms > 2 * r.targetMin * 60000;
}

const TEMPO: readonly unknown[] = ['easy', 'medium', 'hard'];
const isTime = (v: unknown) => typeof v === 'number' && Number.isFinite(v);

export function parseRun(json: string | null): ActivityRun | null {
  try {
    const r = JSON.parse(json ?? 'null') as ActivityRun | null;
    if (!r || !getActivity(r.activityId) || !isTime(r.targetMin) || !Array.isArray(r.stretches) || r.stretches.length === 0) return null;
    const good = r.stretches.every((s) => TEMPO.includes(s.tempo) && isTime(s.from) && (s.to === null || isTime(s.to)));
    return good ? r : null;
  } catch {
    return null;
  }
}
