import { describe, expect, test } from '@jest/globals';
import { LOOK_DEFAULTS, lookChoices } from './lookChoices';

describe('figure and Today view in the settings', () => {
  test('settings saved by 1.5.2 (none of the keys) get the free defaults', () => {
    expect(lookChoices({ dietId: 'keto' })).toEqual({ bodyStyle: 'person', bodyPerson: 'auto', todayView: 'plate' });
    expect(LOOK_DEFAULTS).toEqual({ bodyStyle: 'person', bodyPerson: 'auto', todayView: 'plate' });
  });

  test('a restored backup with unknown values falls back, known ones stay', () => {
    expect(lookChoices({ bodyStyle: 'robot', bodyPerson: 7, todayView: 'clock' })).toEqual({ bodyStyle: 'person', bodyPerson: 'auto', todayView: 'clock' });
  });
});
