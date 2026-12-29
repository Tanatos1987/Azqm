import { describe, expect, test } from '@jest/globals';
import { currentTempo, elapsedMs, isPaused, mainTempo, needsCheck, parseRun, pauseRun, resumeRun, runKcal, setTempo, startRun } from './activityRun';

const T0 = Date.UTC(2026, 11, 29, 18, 10);
const at = (min: number, sec = 0) => T0 + (min * 60 + sec) * 1000;
const bike = startRun('bike', 'easy', 35, T0);

test('24:36 of easy cycling at 71 kg is 140 kcal, as on the approved picture', () => {
  expect(elapsedMs(bike, at(24, 36))).toBe((24 * 60 + 36) * 1000);
  expect(Math.round(runKcal(bike, 71, at(24, 36)))).toBe(140);
});

test('a pause stops the time and the calories', () => {
  const paused = pauseRun(bike, at(10));
  expect(isPaused(paused)).toBe(true);
  expect(elapsedMs(paused, at(60))).toBe(10 * 60000);
  const on = resumeRun(paused, at(60));
  expect(isPaused(on)).toBe(false);
  expect(elapsedMs(on, at(65))).toBe(15 * 60000);
  expect(runKcal(on, 71, at(65))).toBeCloseTo(runKcal(bike, 71, at(15)), 6);
});

test('pausing twice or resuming twice changes nothing', () => {
  const paused = pauseRun(bike, at(10));
  expect(pauseRun(paused, at(20))).toEqual(paused);
  expect(resumeRun(bike, at(20))).toEqual(bike);
});

describe('changing the tempo', () => {
  test('counts each part with its own tempo; the longer one is the main one', () => {
    const r = setTempo(bike, 'hard', at(20));
    expect(currentTempo(r)).toBe('hard');
    expect(elapsedMs(r, at(30))).toBe(30 * 60000);
    expect(runKcal(r, 71, at(30))).toBeCloseTo((4.8 * 71 * 20) / 60 + (9 * 71 * 10) / 60, 6);
    expect(mainTempo(r, at(30))).toBe('easy');
    expect(mainTempo(r, at(50))).toBe('hard');
  });
  test('during a pause does not start the clock', () => {
    const r = setTempo(pauseRun(bike, at(10)), 'medium', at(12));
    expect(isPaused(r)).toBe(true);
    expect(currentTempo(r)).toBe('medium');
    expect(elapsedMs(r, at(30))).toBe(10 * 60000);
    const on = resumeRun(r, at(30));
    expect(currentTempo(on)).toBe('medium');
    expect(elapsedMs(on, at(31))).toBe(11 * 60000);
  });
  test('to the same one changes nothing', () => expect(setTempo(bike, 'easy', at(5))).toEqual(bike));
});

test('a phone clock moved back never gives negative time', () => {
  expect(elapsedMs(bike, at(-90))).toBe(0);
  expect(elapsedMs(pauseRun(bike, at(-90)), at(5))).toBe(0);
  expect(runKcal(bike, 71, at(-90))).toBe(0);
});

test('a forgotten timer is checked: over 3 hours and over twice the target', () => {
  expect(needsCheck(bike, at(179))).toBe(false);
  expect(needsCheck(bike, at(9 * 60))).toBe(true);
  expect(needsCheck({ ...bike, targetMin: 180 }, at(5 * 60))).toBe(false);
});

test('reading it back', () => {
  const r = setTempo(bike, 'hard', at(20));
  expect(parseRun(JSON.stringify(r))).toEqual(r);
  const broken = [null, '', '{', '{}', 'null', '[]', JSON.stringify({ ...bike, activityId: 'x' }), JSON.stringify({ ...bike, stretches: [] }), JSON.stringify({ ...bike, stretches: [{ tempo: 'fast', from: 1, to: null }] }), JSON.stringify({ ...bike, targetMin: 'a' })];
  for (const b of broken) expect(parseRun(b)).toBeNull();
});
