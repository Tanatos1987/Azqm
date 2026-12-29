import type { Tempo } from '@/utils/movement';
import type { ActivityIconKey } from './activityIcons';
import { tr } from '@/i18n';

export type ActivityGroup = 'sport' | 'outdoor' | 'home';

export interface Activity {
  id: string;
  readonly label: string;
  /** more words to find it by, Bulgarian and English */
  words: string;
  icon: ActivityIconKey;
  groups: ActivityGroup[];
  /** one of the first twelve */
  common: boolean;
  /**
   * Energy cost as a multiple of resting, from the 2024 Adult Compendium of Physical Activities (pacompendium.com).
   * The comment beside each row names the entries. Where the Compendium has two levels, the middle one lies half way.
   */
  met: Record<Tempo, number>;
  /** the tempo most people mean; the tile shows its calories */
  usual: Tempo;
  /** steps a minute: only for minutes entered by hand, the timer uses the measured steps */
  cadence?: Record<Tempo, number>;
}

type Row = [
  id: string,
  names: readonly [string, string],
  icon: ActivityIconKey,
  groups: string,
  met: [number, number, number],
  usual: Tempo,
  words: string,
  cadence?: [number, number, number],
];

const COMMON_COUNT = 12;

const ROWS: Row[] = [
  // 17170 2.5 mph · 17190 2.8–3.4 mph · 17200 3.5–3.9 mph
  ['walk', ['Ходене', 'Walking'], 'directions_walk', 'o', [3, 3.8, 4.8], 'medium', 'разходка вървене куче пеша walk stroll dog', [95, 110, 125]],
  // 12020 jogging · 12050 6 mph · 12070 7 mph
  ['run', ['Тичане', 'Running'], 'directions_run', 'so', [7.5, 9.3, 11], 'medium', 'бягане джогинг пътека run jogging treadmill', [155, 165, 175]],
  // 01019 leisure, 9.4 mph · 01030 12–13.9 mph · 01040 14–15.9 mph
  ['bike', ['Велосипед', 'Cycling'], 'directions_bike', 'so', [5.8, 8, 10], 'easy', 'колело каране bike bicycle'],
  // resistance training: many exercises, 8–15 repetitions · squats, deadlift · bodybuilding, vigorous
  ['gym', ['Фитнес', 'Gym'], 'fitness_center', 's', [3.5, 5, 6], 'easy', 'тежести сила щанга зала weights strength'],
  // 18240 laps, slow · 18290 crawl, medium · 18230 laps, fast
  ['swim', ['Плуване', 'Swimming'], 'pool', 's', [5.8, 8, 9.8], 'easy', 'басейн море кроул swim pool'],
  // Hatha · hot · power yoga
  ['yoga', ['Йога', 'Yoga'], 'self_improvement', 'sh', [2.3, 3, 4], 'easy', 'пилатес стречинг разтягане pilates stretching'],
  // 17081 slowly, no load · 17082 normal pace · 17080 cross country
  ['hike', ['Планина', 'Hiking'], 'hiking', 'o', [3.8, 5.3, 6], 'medium', 'поход туризъм преход гора hike trekking', [90, 100, 105]],
  // 03025 ethnic dancing · 03033 folk, moderate · 03031 nightclub or folk, vigorous
  ['dance', ['Танци', 'Dancing'], 'music_note', 'sh', [4.5, 5, 9.8], 'medium', 'хора народни салса дискотека dance salsa'],
  // 15610 casual · half way · 15605 competitive
  ['football', ['Футбол', 'Football'], 'sports_soccer', 'so', [7, 8.3, 9.5], 'easy', 'мач топка soccer'],
  // 15685 doubles · 15675 general · 15690 singles
  ['tennis', ['Тенис', 'Tennis'], 'sports_tennis', 'so', [4.5, 6.8, 8], 'medium', 'падел ракета padel'],
  // 17133 slow · 17131 general · 17134 fast
  ['stairs', ['Стълби', 'Stairs'], 'stairs', 'h', [4.5, 6.8, 9.3], 'medium', 'изкачване степер climb stepper'],
  // 05040 light · 05030 moderate · sweeping, fast
  ['housework', ['Домакинство', 'Housework'], 'cleaning_services', 'h', [2.5, 3.3, 3.8], 'medium', 'чистене прахосмукачка готвене миене cleaning cooking vacuuming'],

  // 17302 · 17304 · 17305
  ['nordic', ['Скандинавско ходене', 'Nordic walking'], 'nordic_walking', 'o', [4.3, 5.3, 8.5], 'easy', 'щеки poles', [100, 115, 130]],
  // stationary: 50 W · 90–100 W · 126–150 W
  ['spin', ['Велоергометър', 'Exercise bike'], 'pedal_bike', 'sh', [4, 6, 8], 'medium', 'спининг колело в залата spinning stationary'],
  // moderate · half way · vigorous
  ['elliptical', ['Кростренажор', 'Elliptical trainer'], 'cardio_load', 's', [5, 7, 9], 'easy', 'елиптичен кардио cross trainer cardio'],
  // under 100 W · 100–149 W · 150–199 W
  ['rower', ['Гребен тренажор', 'Rowing machine'], 'rowing', 's', [5, 7.5, 11], 'easy', 'гребане rowing'],
  // 02035 light · 02045 moderate · 02049 vigorous
  ['circuit', ['Кръгова тренировка', 'Circuit training'], 'cycle', 'sh', [3.5, 5, 7.5], 'medium', 'кросфит интервална табата hiit crossfit tabata interval'],
  // calisthenics: 02024 light · 02022 moderate · 02020 vigorous
  ['homegym', ['Домашна тренировка', 'Home workout'], 'exercise', 'sh', [2.8, 3.8, 7.5], 'medium', 'лицеви коремни клекове гимнастика push-ups squats abs'],
  // 02005 low impact · 02000 general · 02003 high step
  ['aerobics', ['Аеробика', 'Aerobics'], 'sports_gymnastics', 's', [4.8, 7.3, 9], 'easy', 'зумба степ zumba step'],
  // 15552 · 15551 · 15550
  ['rope', ['Скачане на въже', 'Jump rope'], 'laps', 'sh', [8.3, 11.8, 12.3], 'easy', 'скокове skipping'],
  // punching bag: 15110 · 15113 60 a minute · 15115 120 a minute
  ['boxing', ['Бокс', 'Boxing'], 'sports_mma', 's', [5.8, 7, 8.5], 'easy', 'круша ръкавици punching bag'],
  // 15425 slower pace · 15120 sparring · 15430 moderate pace
  ['martial', ['Бойни спортове', 'Martial arts'], 'sports_martial_arts', 's', [5.3, 7.8, 10.3], 'easy', 'карате джудо борба кикбокс karate judo wrestling kickboxing'],
  // 15070 shooting baskets · 15055 general · 15040 game
  ['basketball', ['Баскетбол', 'Basketball'], 'sports_basketball', 'so', [5, 7.5, 8], 'medium', 'кош топка'],
  // 15720 · 15710 · 15711
  ['volleyball', ['Волейбол', 'Volleyball'], 'sports_volleyball', 'so', [3, 4, 6], 'medium', 'плажен топка beach'],
  // 15030 · 15020 · 15025
  ['badminton', ['Бадминтон', 'Badminton'], 'sports_tennis', 'so', [5.5, 7, 9], 'easy', 'федербал ракета shuttlecock'],
  // 15537 low to moderate difficulty · 15535 high difficulty · 15534 free boulder
  ['climbing', ['Катерене', 'Climbing'], 'mountain_flag', 'so', [5.8, 7.3, 8.8], 'easy', 'скали стена алпинизъм rock boulder'],
  // 19150 · 19160 · 19170, active time only
  ['ski', ['Ски и сноуборд', 'Skiing and snowboarding'], 'downhill_skiing', 'so', [4.3, 6.3, 8], 'medium', 'писта сняг ski snowboard'],
  // 19080 · 19090 · 19100
  ['xcski', ['Ски бягане', 'Cross-country skiing'], 'nordic_walking', 'so', [6.8, 8.5, 11.3], 'easy', 'сняг ски ski nordic'],
  // 19020 · 19030 · 19040
  ['iceskate', ['Кънки', 'Ice skating'], 'ice_skating', 'so', [5.5, 7, 9], 'easy', 'лед пързалка skates ice'],
  // 15591 · 15592 · 15593
  ['rollerskate', ['Ролери', 'Inline skating'], 'roller_skating', 'so', [7.5, 9.8, 12.3], 'easy', 'ролкови кънки rollerblades roller'],
  // 15400 walking · 15390 trotting · 15395 canter or gallop
  ['riding', ['Езда', 'Horse riding'], 'pets', 'so', [3.8, 5.8, 7.3], 'easy', 'кон horse'],
  // 18040 rowing, light · 18100 kayaking, moderate · 18106 kayaking, slalom
  ['boat', ['Лодка и каяк', 'Boating and kayaking'], 'kayaking', 'so', [2.8, 5, 9], 'easy', 'гребане кану kayak canoe rowing'],
  // digging, composting: 08045 · 08050 · 08052
  ['garden', ['Градина', 'Gardening'], 'yard', 'oh', [3.5, 5, 7.3], 'easy', 'копане двор косене плевене garden digging mowing'],
  // 08195 · 08200 · 08202
  ['snow', ['Ринене на сняг', 'Shovelling snow'], 'weather_snowy', 'oh', [5.3, 6, 7.5], 'easy', 'лопата зима snow shovel'],
  // 06144 · 06160 · 06167
  ['repairs', ['Ремонт у дома', 'Home repairs'], 'handyman', 'h', [2.5, 4.5, 6], 'medium', 'боядисване майсторене diy painting'],
  // 05185 standing · 05186 walking and running · 05189 vigorous
  ['kids', ['Игра с деца', 'Playing with kids'], 'child_care', 'ho', [2.8, 3.5, 5.8], 'medium', 'дете площадка children playground'],
];

const GROUP: Record<string, ActivityGroup> = { s: 'sport', o: 'outdoor', h: 'home' };
const byTempo = ([easy, medium, hard]: [number, number, number]) => ({ easy, medium, hard });

export const ACTIVITIES: Activity[] = ROWS.map(([id, [bg, en], icon, groups, met, usual, words, cadence], i) => ({
  id,
  // A getter, so it follows the current language.
  get label() {
    return tr(bg, en);
  },
  words: `${bg} ${en} ${words}`.toLowerCase(),
  icon,
  groups: [...groups].map((g) => GROUP[g]),
  common: i < COMMON_COUNT,
  met: byTempo(met),
  usual,
  cadence: cadence && byTempo(cadence),
}));

const BY_ID = new Map(ACTIVITIES.map((a) => [a.id, a]));

export function getActivity(id: string): Activity | undefined {
  return BY_ID.get(id);
}

export const TEMPOS: Tempo[] = ['easy', 'medium', 'hard'];

export function tempoLabel(t: Tempo): string {
  return t === 'easy' ? tr('Спокойно', 'Easy') : t === 'medium' ? tr('Средно', 'Medium') : tr('Силно', 'Hard');
}

/** Without a query: the group. With one: every activity whose name (in the app's language) or words begin with it, whatever the group. */
export function findActivities(query: string, group: ActivityGroup | 'common'): Activity[] {
  const q = query.trim().toLowerCase();
  if (!q) return ACTIVITIES.filter((a) => (group === 'common' ? a.common : a.groups.includes(group)));
  const starts = (text: string) => text.startsWith(q) || text.includes(` ${q}`);
  // Hits in the name come first.
  const name = ACTIVITIES.filter((a) => starts(a.label.toLowerCase()));
  return [...name, ...ACTIVITIES.filter((a) => !name.includes(a) && starts(a.words))];
}

export function estimatedSteps(a: Activity, tempo: Tempo, minutes: number): number {
  return a.cadence ? Math.round(a.cadence[tempo] * minutes) : 0;
}
