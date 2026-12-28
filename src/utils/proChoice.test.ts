import { describe, expect, test } from '@jest/globals';
import { effectiveChoice, oneOf } from './proChoice';

type Body = 'person' | 'mannequin' | 'scan';
const PRO: readonly Body[] = ['mannequin', 'scan'];

// Same rule as the Pro themes: try before you buy, and a saved Pro choice comes back with Pro.
describe('Pro choices', () => {
  test('without Pro a Pro choice can be tried', () => {
    expect(effectiveChoice<Body>('person', 'person', PRO, false, 'scan')).toBe('scan');
  });

  test('without Pro a saved Pro choice shows the free one', () => {
    expect(effectiveChoice<Body>('scan', 'person', PRO, false, null)).toBe('person');
  });

  test('with Pro the saved choice is used', () => {
    expect(effectiveChoice<Body>('scan', 'person', PRO, true, null)).toBe('scan');
  });
});

describe('saved values', () => {
  test('settings from 1.5.2 or a damaged backup fall back', () => {
    expect(oneOf(undefined, ['plate', 'clock'], 'plate')).toBe('plate');
    expect(oneOf('ring', ['plate', 'clock'], 'plate')).toBe('plate');
  });

  test('a known value stays', () => {
    expect(oneOf('clock', ['plate', 'clock'], 'plate')).toBe('clock');
  });
});
