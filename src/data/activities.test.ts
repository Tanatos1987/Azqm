import { expect, test } from '@jest/globals';
import { activityKcal, type Tempo } from '@/utils/movement';
import { ACTIVITIES, estimatedSteps, findActivities, getActivity } from './activities';
import { ACTIVITY_ICONS } from './activityIcons';

const COMMON = ['walk', 'run', 'bike', 'gym', 'swim', 'yoga', 'hike', 'dance', 'football', 'tennis', 'stairs', 'housework'];
const ids = (query: string, group: Parameters<typeof findActivities>[1] = 'common') => findActivities(query, group).map((a) => a.id);

test('36 different activities, each harder tempo burns more', () => {
  expect(ACTIVITIES).toHaveLength(36);
  expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(36);
  for (const a of ACTIVITIES) {
    expect(a.met.easy).toBeGreaterThan(1);
    expect(a.met.medium).toBeGreaterThan(a.met.easy);
    expect(a.met.hard).toBeGreaterThan(a.met.medium);
    expect(a.groups.length).toBeGreaterThan(0);
    expect(ACTIVITY_ICONS[a.icon]).toMatch(/^m/i);
  }
});

test('the common ones and their calories for 30 minutes, as on the approved picture (71 kg)', () => {
  expect(ids('')).toEqual(COMMON);
  expect(findActivities('', 'common').map((a) => Math.round(activityKcal(a.met[a.usual], 71, 30)))).toEqual([99, 295, 170, 89, 170, 46, 153, 142, 213, 206, 206, 82]);
});

test('every activity is in one of the groups a person can open', () => {
  const shown = new Set([...ids('', 'sport'), ...ids('', 'outdoor'), ...ids('', 'home')]);
  expect(shown.size).toBe(36);
});

test('search looks through all groups, in Bulgarian and in English', () => {
  expect(ids('баскет')).toEqual(['basketball']);
  expect(ids(' Ски ')[0]).toBe('ski');
  expect(ids('градина')).toEqual(['garden']);
  expect(ids('kayak')).toEqual(['boat']);
  expect(ids('зумба')).toEqual(['aerobics']);
  expect(ids('разходка')).toContain('walk');
  expect(ids('xyz')).toEqual([]);
});

test('steps for minutes entered by hand', () => {
  const steps = (id: string, tempo: Tempo, minutes: number) => estimatedSteps(getActivity(id)!, tempo, minutes);
  expect(steps('walk', 'medium', 30)).toBe(3300);
  expect(steps('bike', 'hard', 60)).toBe(0);
});
