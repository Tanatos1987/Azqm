import { expect, test } from '@jest/globals';
import { DatabaseSync } from 'node:sqlite';
import { getFastsBetween } from './queries';
import { migrate } from './testDb';

const T = (s: string) => `2026-01-${s}:00:00.000Z`;

test('fasts that touch the span, the running one included', async () => {
  const db = await migrate(new DatabaseSync(':memory:'));
  const add = (start: string, end: string | null) => db.runAsync('INSERT INTO fasts (start_iso, end_iso, goal_hours) VALUES (?, ?, 16)', T(start), end && T(end));
  await add('03T18', '04T10'); // ended before
  await add('04T18', '05T10'); // over midnight into the span
  await add('05T20', '06T12'); // out of the span
  await add('07T01', '07T05'); // after
  await add('05T19', null); // running
  const found = await getFastsBetween(db, T('05T00'), T('06T00'));
  expect(found.map((f) => f.startIso)).toEqual([T('04T18'), T('05T19'), T('05T20')]);
});
