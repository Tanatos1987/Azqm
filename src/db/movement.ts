import type { SQLiteDatabase } from 'expo-sqlite';
import type { ActivityEntry, Tempo } from '@/utils/movement';

/** Steps by day and the activities (1.7.0). The running timer is not here: src/utils/activityRun.ts. */

interface ActivityRow {
  id: number;
  date: string;
  start_iso: string;
  activity_id: string;
  tempo: string;
  minutes: number;
  kcal: number;
  steps: number;
}

const toEntry = (r: ActivityRow): ActivityEntry => ({
  id: r.id,
  date: r.date,
  startIso: r.start_iso,
  activityId: r.activity_id,
  tempo: r.tempo as Tempo,
  minutes: r.minutes,
  kcal: r.kcal,
  steps: r.steps,
});

/** Activities of the days `from`…`to`, by the time they started. */
export async function getActivities(db: SQLiteDatabase, from: string, to: string): Promise<ActivityEntry[]> {
  const rows = await db.getAllAsync<ActivityRow>('SELECT * FROM activities WHERE date >= ? AND date <= ? ORDER BY start_iso, id', from, to);
  return rows.map(toEntry);
}

export async function insertActivity(db: SQLiteDatabase, e: Omit<ActivityEntry, 'id'>): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO activities (date, start_iso, activity_id, tempo, minutes, kcal, steps) VALUES (?, ?, ?, ?, ?, ?, ?)',
    e.date,
    e.startIso,
    e.activityId,
    e.tempo,
    e.minutes,
    e.kcal,
    e.steps
  );
  return r.lastInsertRowId;
}

export async function updateActivity(db: SQLiteDatabase, id: number, p: Pick<ActivityEntry, 'tempo' | 'minutes' | 'kcal' | 'steps'>): Promise<void> {
  await db.runAsync('UPDATE activities SET tempo = ?, minutes = ?, kcal = ?, steps = ? WHERE id = ?', p.tempo, p.minutes, p.kcal, p.steps, id);
}

export async function deleteActivity(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM activities WHERE id = ?', id);
}

export async function getSteps(db: SQLiteDatabase, from: string, to: string): Promise<Map<string, number>> {
  const rows = await db.getAllAsync<{ date: string; steps: number }>('SELECT date, steps FROM daily_steps WHERE date >= ? AND date <= ? ORDER BY date', from, to);
  return new Map(rows.map((r) => [r.date, r.steps]));
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Keeps the larger number of a day (the phone forgets old days, we don't); true when something changed. */
export async function saveSteps(db: SQLiteDatabase, days: Record<string, number>): Promise<boolean> {
  let changed = false;
  for (const [date, n] of Object.entries(days)) {
    if (!DAY.test(date) || !(n > 0) || !Number.isFinite(n)) continue;
    const r = await db.runAsync(
      `INSERT INTO daily_steps (date, steps, updated_iso) VALUES (?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET steps = excluded.steps, updated_iso = excluded.updated_iso WHERE excluded.steps > daily_steps.steps`,
      date,
      Math.round(n),
      new Date().toISOString()
    );
    if (r.changes > 0) changed = true;
  }
  return changed;
}
