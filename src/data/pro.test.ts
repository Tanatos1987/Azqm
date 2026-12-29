import { expect, jest, test } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { PRO_FEATURES } from './pro';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// Azqm accepts ages from 14, but under 18 only the drawn figure is shown: whoever pays has to know it beforehand.
test('the extra figures say from what age they are, in every language', () => {
  expect(PRO_FEATURES.body().text).toMatch(/18/);
  const folder = path.join(__dirname, '../i18n/locales');
  for (const file of fs.readdirSync(folder)) {
    const catalog: Record<string, string> = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    const key = Object.keys(catalog).find((k) => k.startsWith('A 3D mannequin you turn'));
    expect([file, key && /18/.test(catalog[key])]).toEqual([file, true]);
  }
});
