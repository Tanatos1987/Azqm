import { expect, test } from '@jest/globals';
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteActivity, getActivities, getSteps, insertActivity, saveSteps, updateActivity } from './movement';
import { exportDatabase, importDatabase, wipeDatabase } from './queries';
import { migrate } from './testDb';

const fresh = () => migrate(new DatabaseSync(':memory:'));
const add = (db: SQLiteDatabase, date: string, time: string, activityId = 'bike') =>
  insertActivity(db, { date, startIso: `${date}T${time}:00.000Z`, activityId, tempo: 'easy', minutes: 35, kcal: 198.8, steps: 0 });

test('activities of a span, by the time they started', async () => {
  const db = await fresh();
  await add(db, '2026-12-29', '18:10');
  await add(db, '2026-12-29', '07:00', 'walk');
  await add(db, '2026-12-27', '10:00');
  await add(db, '2026-12-30', '10:00');
  const found = await getActivities(db, '2026-12-28', '2026-12-29');
  expect(found.map((a) => a.activityId)).toEqual(['walk', 'bike']);
  expect(found[1]).toEqual({ id: 1, date: '2026-12-29', startIso: '2026-12-29T18:10:00.000Z', activityId: 'bike', tempo: 'easy', minutes: 35, kcal: 198.8, steps: 0 });
});

test('an activity can be changed and deleted', async () => {
  const db = await fresh();
  const id = await add(db, '2026-12-29', '18:10');
  await updateActivity(db, id, { tempo: 'hard', minutes: 20, kcal: 213, steps: 12 });
  expect((await getActivities(db, '2026-12-29', '2026-12-29'))[0]).toMatchObject({ tempo: 'hard', minutes: 20, kcal: 213, steps: 12 });
  await deleteActivity(db, id);
  expect(await getActivities(db, '2026-12-29', '2026-12-29')).toEqual([]);
});

test('steps only grow, and it says whether anything changed', async () => {
  const db = await fresh();
  expect(await saveSteps(db, { '2026-12-28': 9000, '2026-12-29': 100 })).toBe(true);
  expect(await saveSteps(db, { '2026-12-28': 0, '2026-12-29': 250 })).toBe(true);
  expect(await saveSteps(db, { '2026-12-28': 9000, '2026-12-29': 250 })).toBe(false);
  expect(await saveSteps(db, { '2026-12-27': -5, '2026-12-26': NaN, bad: 10 })).toBe(false);
  expect(await getSteps(db, '2026-12-01', '2026-12-31')).toEqual(new Map([['2026-12-28', 9000], ['2026-12-29', 250]]));
});

test('a diary from 1.6.0 (version 3) gets the tables and keeps its food', async () => {
  const raw = new DatabaseSync(':memory:');
  const old = await migrate(raw);
  raw.exec("DROP TABLE daily_steps; DROP TABLE activities; PRAGMA user_version = 3; INSERT INTO food_entries (date, time_iso, name, source) VALUES ('2026-12-01', '2026-12-01T10:00:00Z', 'Мусака', 'database')");
  expect(old).toBeTruthy();
  const db = await migrate(raw);
  await add(db, '2026-12-29', '18:10');
  expect(await saveSteps(db, { '2026-12-29': 10 })).toBe(true);
  expect(await db.getFirstAsync('SELECT name FROM food_entries')).toMatchObject({ name: 'Мусака' });
});

test('backup, delete everything, restore', async () => {
  const db = await fresh();
  await add(db, '2026-12-29', '18:10');
  await saveSteps(db, { '2026-12-29': 8420 });
  const backup = JSON.parse(JSON.stringify(await exportDatabase(db)));
  await wipeDatabase(db);
  expect(await getActivities(db, '0000', '9999')).toEqual([]);
  expect((await getSteps(db, '0000', '9999')).size).toBe(0);
  await importDatabase(db, backup);
  expect(await getActivities(db, '0000', '9999')).toHaveLength(1);
  expect((await getSteps(db, '0000', '9999')).get('2026-12-29')).toBe(8420);

  delete backup.tables.activities;
  delete backup.tables.daily_steps;
  await importDatabase(db, backup);
  expect(await getActivities(db, '0000', '9999')).toEqual([]);
});
