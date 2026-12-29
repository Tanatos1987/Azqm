// Makes src/data/activityIcons.ts from Material Symbols Rounded (Google, Apache-2.0):
//   node scripts/activity-icons.mjs <folder with <name>.svg files>
// The files come from github.com/google/material-design-icons, symbols/web/<name>/materialsymbolsrounded/<name>_24px.svg
import fs from 'node:fs';
import path from 'node:path';

const NAMES = [
  'directions_walk', 'directions_run', 'directions_bike', 'fitness_center', 'pool', 'self_improvement', 'hiking', 'music_note', 'sports_soccer', 'sports_tennis',
  'stairs', 'cleaning_services', 'nordic_walking', 'pedal_bike', 'cardio_load', 'rowing', 'cycle', 'exercise', 'sports_gymnastics', 'laps', 'sports_mma',
  'sports_martial_arts', 'sports_basketball', 'sports_volleyball', 'mountain_flag', 'downhill_skiing', 'ice_skating', 'roller_skating', 'pets', 'kayaking', 'yard',
  'weather_snowy', 'handyman', 'child_care', 'steps', 'local_fire_department', 'timer', 'pause', 'play_arrow', 'stop', 'add',
];
const dir = process.argv[2];
const lines = NAMES.map((n) => {
  const svg = fs.readFileSync(path.join(dir, `${n}.svg`), 'utf8');
  if (!svg.includes('viewBox="0 -960 960 960"')) throw new Error(`${n}: another viewBox`);
  const d = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
  if (d.length !== 1) throw new Error(`${n}: ${d.length} paths`);
  return `  ${n}: '${d[0]}',`;
});
const out = `/**
 * Icons of the activities: Material Symbols Rounded by Google, Apache License 2.0. Made by scripts/activity-icons.mjs.
 * Each is one path in the box "0 -960 960 960".
 */
export const ACTIVITY_ICONS = {
${lines.join('\n')}
} as const;

export type ActivityIconKey = keyof typeof ACTIVITY_ICONS;
`;
fs.writeFileSync(path.resolve(import.meta.dirname, '../src/data/activityIcons.ts'), out);
