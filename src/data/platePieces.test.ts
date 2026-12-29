import { expect, test } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { FOOD_CATEGORIES } from './foods';
import { FOOD_PHOTOS } from './foodPhotos';
import { PLATE_PIECES } from './platePieces';

test('every food group has a piece and a photo', () => {
  const missing = FOOD_CATEGORIES.map((c) => c.key).filter((k) => !PLATE_PIECES[k] || !FOOD_PHOTOS[k]);
  expect(missing).toEqual([]);
});

test('assets/plate holds the plate and one picture per food group, nothing else', () => {
  const files = fs.readdirSync(path.join(__dirname, '../../assets/plate')).sort();
  expect(files).toEqual(['plate', ...FOOD_CATEGORIES.map((c) => c.key)].map((k) => `${k}.webp`).sort());
});
